/* HMP client portal: shared helpers for the Home and Results pages (menu, links, dates, and reading the monthly numbers).
   A client's link carries their 64-character code as ?k=...; every menu link keeps it. */
(function () {
  'use strict';

  var SUPPORT = 'support@handymanmarketingpros.com';
  var PAGES = [
    { id: 'home', label: 'Home', path: '/' },
    { id: 'business', label: 'Your business', path: '/business/' },
    { id: 'posts', label: 'Project posts', path: '/posts/' },
    { id: 'results', label: 'Results', path: '/results/' }
  ];

  var code = (function () {
    var m = /[?&]k=([a-f0-9]{64})(?:&|$)/.exec(window.location.search || '');
    return m ? m[1] : '';
  })();

  // el('a', {class: 'x', href: '...'}, 'text' | node | [nodes]) -> element. Text is always set as text.
  function el(tag, attrs, kids) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) { node.setAttribute(k, attrs[k]); }
      });
    }
    if (kids !== undefined && kids !== null) {
      (Array.isArray(kids) ? kids : [kids]).forEach(function (kid) {
        if (kid === null || kid === undefined || kid === false) { return; }
        node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
      });
    }
    return node;
  }
  function href(path) { return path + (code ? '?k=' + code : ''); }
  function mail() { return el('a', { href: 'mailto:' + SUPPORT }, SUPPORT); }

  function header(active, withMenu, businessName) {
    var bar = el('header', { class: 'bar' + (withMenu ? '' : ' plain') }, el('div', { class: 'bar-in' }, [
      el('a', { class: 'brand', href: href('/') }, 'Handyman Marketing Pros'),
      el('span', { class: 'private' }, businessName ? 'Private portal for ' + businessName : 'Your private portal')
    ]));
    if (withMenu) {
      bar.appendChild(el('nav', { class: 'nav', 'aria-label': 'Your pages' }, PAGES.map(function (p) {
        return el('a', { href: href(p.path), 'aria-current': p.id === active ? 'page' : null }, p.label);
      })));
    }
    return bar;
  }

  // Replaces the page with the top bar (and menu) plus the given content (one node or several).
  function show(active, content, withMenu, businessName) {
    var app = document.getElementById('app');
    while (app.firstChild) { app.removeChild(app.firstChild); }
    // Keyboard and screen-reader users can jump past the menu to the page itself.
    app.appendChild(el('a', { class: 'skip', href: '#main' }, 'Skip to content'));
    app.appendChild(header(active, withMenu !== false, businessName));
    (Array.isArray(content) ? content : [content]).forEach(function (node) { if (node) { app.appendChild(node); } });
    var main = app.querySelector('main');
    if (main) { main.id = 'main'; main.setAttribute('tabindex', '-1'); }
  }

  // fetch that gives up after 20 seconds, so a stalled connection ends in "Try again" instead of loading forever.
  function timed(url, opts, ms) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? window.setTimeout(function () { ctl.abort(); }, ms || 20000) : null;
    var o = {};
    Object.keys(opts || {}).forEach(function (k) { o[k] = opts[k]; });
    if (ctl) { o.signal = ctl.signal; }
    var done = function () { if (timer) { window.clearTimeout(timer); } };
    return fetch(url, o).then(function (res) { done(); return res; }, function (e) { done(); throw e; });
  }
  function soon(text) { return el('span', { class: 'pill soon' }, text || 'Coming soon'); }
  function footer(businessName) {
    return el('footer', { class: 'foot' }, [
      el('p', { class: 'lead' }, ['Questions? Reply to any email from us, or write to ', mail(), '.']),
      el('p', null, 'Rooting for you, the HMP team'),
      el('p', { class: 'fine' }, 'This link is intended for ' + (businessName || 'you') + '. Please don\u2019t share it.')
    ]);
  }
  // The project form, pre-filled with this client's email and website.
  function projectFormUrl(posts) {
    var base = posts && posts.links && posts.links.send_project;
    if (!/^https:\/\//i.test(base || '')) { return null; }
    var client = posts.client || {}, parts = [];
    if (client.email) { parts.push('email=' + encodeURIComponent(client.email)); }
    if (client.website) {
      var site = String(client.website).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
      if (site) { parts.push('website=' + encodeURIComponent('https://' + site + '/')); }
    }
    return parts.length ? base + (base.indexOf('?') === -1 ? '?' : '&') + parts.join('&') : base;
  }
  function message(active, title, lines, action, withMenu) {
    var kids = [el('h1', null, title)];
    lines.forEach(function (l) { kids.push(el('p', { class: 'lede' }, l)); });
    if (action) { kids.push(action); }
    show(active, el('main', { class: 'wrap state' }, kids), withMenu);
  }
  function notFound(active) {
    message(active, 'This link isn’t working', [
      'Check that you opened the full link from our email.',
      ['If it still doesn’t work, email ', mail(), ' and we’ll send you a new one.']
    ], null, false);
  }

  // Until a new client has sent in their setup, every other page is locked (the server sends no data for it).
  function locked(active) {
    message(active, 'Complete your business setup', [
      'Your full portal opens once you review and submit your business details. It takes about 10 minutes.'
    ], el('a', { class: 'btn', href: href('/business/') }, 'Go to my setup'), false);
    window.HMP.go(href('/business/'));
  }
  function go(url) { try { window.location.replace(url); } catch (e) { /* the button above still works */ } }

  function parseDay(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(iso) { // 'Dec 5'
    var d = parseDay(iso);
    return d ? MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate() : '';
  }
  function weekday(iso) { // 'Sat, Dec 5'
    var d = parseDay(iso);
    return d ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] + ', ' + day(iso) : '';
  }
  function monthsSince(iso) {
    var d = parseDay(iso);
    return d ? (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24 * 30.44) : null;
  }

  // A link is only ever shown or opened when it is a plain https address.
  function https(v) { v = typeof v === 'string' ? v.trim() : ''; return /^https:\/\/[^\s"'<>]+$/i.test(v) ? v : ''; }
  // A "Copy link" button (the client's review link, on Home and Results).
  function copyButton(value) {
    var btn = el('button', { class: 'btn btn-quiet', type: 'button' }, 'Copy link');
    btn.addEventListener('click', function () {
      var done = function () { btn.textContent = 'Copied'; window.setTimeout(function () { btn.textContent = 'Copy link'; }, 2500); };
      var byHand = function () {
        // Older browsers: select the text in a throwaway box and copy that.
        var t = el('textarea', { readonly: 'readonly', style: 'position:fixed;top:0;left:0;opacity:0' });
        t.value = value; document.body.appendChild(t); t.select();
        try { if (document.execCommand('copy')) { done(); } } catch (e) { /* the link is on the page to copy by hand */ }
        document.body.removeChild(t);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(value).then(done, byHand); } else { byHand(); }
    });
    return btn;
  }

  /* ---------- monthly numbers (Results, and the results card on Home) ---------- */
  var LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  // Only a plain number of zero or more counts; anything else from the server is "no number".
  function num(v) { return typeof v === 'number' && isFinite(v) && v >= 0 ? v : null; }
  // One source's months as rows, oldest first, at most the last 15 months (or the last `max`).
  function rowsOf(src, keys, max) {
    var out = [];
    ((src && Array.isArray(src.months)) ? src.months : []).forEach(function (mo) {
      var m = /^(\d{4})-(\d{2})$/.exec(mo && mo.month || '');
      if (!m || +m[2] < 1 || +m[2] > 12) { return; }
      var row = { y: +m[1], m: +m[2] - 1 };
      row.label = MONTHS[row.m]; row.name = LONG[row.m]; row.full = MONTHS[row.m] + ' ' + row.y;
      keys.forEach(function (k) { row[k] = num(mo[k]); });
      out.push(row);
    });
    return out.slice(-(max || 15));
  }
  function lastWith(rows, key) {
    for (var i = rows.length - 1; i >= 0; i--) { if (rows[i][key] !== null) { return i; } }
    return -1;
  }
  // A source ("website" or "google_profile") from the numbers call, as rows. Null unless the server says it is
  // connected and the last 12 months hold at least one number for the given key.
  function source(nums, name, keys, key) {
    var src = nums && nums.state === 'ok' ? nums[name] : null;
    if (!src || src.available !== true) { return null; }
    var rows = rowsOf(src, keys);
    return lastWith(rows.slice(-12), key) >= 0 ? rows : null;
  }
  // The latest 3 months against the same 3 months a year earlier. Null unless all six months have a number.
  function compare(rows, key) {
    var last = lastWith(rows, key), cur = 0, prev = 0, i;
    if (last < 14) { return null; }
    for (i = 0; i < 3; i++) {
      if (rows[last - i][key] === null || rows[last - 12 - i][key] === null) { return null; }
      cur += rows[last - i][key]; prev += rows[last - 12 - i][key];
    }
    return { cur: cur, prev: prev, from: rows[last - 2], to: rows[last] };
  }
  // Plain English, good news or bad.
  // `unit` is the plural ("calls"); `one` is the singular, for when the count is exactly 1.
  function compareText(c, unit, one) {
    if (!c) { return 'We’ll compare your results with last year when we have enough data.'; }
    var lead = c.from.label + ' to ' + c.to.label + ': ' + fmt(c.cur) + ' ' + (c.cur === 1 && one ? one : unit) + '. ';
    var then = 'the same period last year (' + fmt(c.prev) + ')';
    if (c.prev === 0 && c.cur === 0) { return lead.trim(); }
    // From almost nothing (a profile or site that was new a year ago), a percentage or "42 times" is noise: just say from what.
    if (c.prev < 20 || c.cur >= c.prev * 5) {
      return lead + (c.cur > c.prev ? 'Up from ' + fmt(c.prev) + ' during the same period last year.' : c.cur < c.prev ? 'Down from ' + fmt(c.prev) + ' during the same period last year.' : 'Unchanged from the same period last year.');
    }
    var pct = Math.round((c.cur - c.prev) / c.prev * 100);
    if (c.cur >= c.prev * 2) { return lead + 'That’s ' + String(Math.round(c.cur / c.prev * 10) / 10).replace(/\.0$/, '') + ' times the total for ' + then + '.'; }
    if (Math.abs(pct) < 5) { return lead + 'About the same as last year’s total for this period (' + fmt(c.prev) + ').'; }
    return lead + (pct > 0 ? 'Up ' + pct : 'Down ' + Math.abs(pct)) + '% from ' + then + '.';
  }

  // The same comparison in two parts, for a graph on the Results page: a short verdict to sit above the graph
  // ("Up 64% from last year") and the two numbers behind it to sit below ("Sep to Nov: 659 views. Same months
  // last year: 402."). The rules match compareText: no percentage from almost nothing, under 5% is "about the same".
  // verdict is null when there is nothing to compare yet; dir is 'up', 'down' or 'same'.
  function verdict(c) {
    if (!c || (c.prev === 0 && c.cur === 0)) { return null; }
    var dir = c.cur > c.prev ? 'up' : c.cur < c.prev ? 'down' : 'same';
    if (c.prev < 20 || c.cur >= c.prev * 5) {
      return { dir: dir, text: dir === 'same' ? 'Unchanged year over year' : (dir === 'up' ? 'Up' : 'Down') + ' from ' + fmt(c.prev) + ' to ' + fmt(c.cur) };
    }
    var pct = Math.round((c.cur - c.prev) / c.prev * 100);
    if (c.cur >= c.prev * 2) { return { dir: 'up', text: String(Math.round(c.cur / c.prev * 10) / 10).replace(/\.0$/, '') + 'x the same period last year' }; }
    if (Math.abs(pct) < 5) { return { dir: 'same', text: 'About the same as last year' }; }
    return { dir: dir, text: (pct > 0 ? 'Up ' + pct : 'Down ' + Math.abs(pct)) + '% year over year' };
  }
  function compareLine(c, unit, one) {
    if (!c) { return 'We\u2019ll compare your results with last year when we have enough data.'; }
    var lead = c.from.label + ' to ' + c.to.label + ': ' + fmt(c.cur) + ' ' + (c.cur === 1 && one ? one : unit) + '.';
    return c.prev === 0 && c.cur === 0 ? lead : lead + ' Same period last year: ' + fmt(c.prev) + '.';
  }

  window.HMP = {
    code: code, el: el, href: href, mail: mail, show: show, message: message, notFound: notFound,
    soon: soon, footer: footer, projectFormUrl: projectFormUrl, locked: locked, go: go, timed: timed,
    day: day, weekday: weekday, monthsSince: monthsSince, SUPPORT: SUPPORT,
    fmt: fmt, lastWith: lastWith, source: source, compare: compare, compareText: compareText,
    verdict: verdict, compareLine: compareLine,
    https: https, copyButton: copyButton, rowsOf: rowsOf
  };
})();
