/* HMP client portal: shared helpers for the Home and Results pages.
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
      el('span', { class: 'private' }, businessName ? 'Private page for ' + businessName : 'Your private page')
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
      el('p', { class: 'fine' }, 'This page is private to ' + (businessName || 'you') + '. Please don\u2019t share the link.')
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
    message(active, 'Finish your setup first', [
      'The rest of your portal opens as soon as you sign off your business details. It takes about 10 minutes, in one sitting.'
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

  window.HMP = {
    code: code, el: el, href: href, mail: mail, show: show, message: message, notFound: notFound,
    soon: soon, footer: footer, projectFormUrl: projectFormUrl, locked: locked, go: go, timed: timed,
    day: day, weekday: weekday, monthsSince: monthsSince, SUPPORT: SUPPORT
  };
})();
