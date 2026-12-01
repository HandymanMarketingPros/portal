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

  function header(active, withMenu) {
    var bar = el('header', { class: 'bar' }, el('div', { class: 'bar-in' }, [
      el('a', { class: 'brand', href: href('/') }, 'Handyman Marketing Pros'),
      el('span', { class: 'private' }, 'Your private page')
    ]));
    if (withMenu) {
      bar.appendChild(el('nav', { class: 'nav', 'aria-label': 'Your portal' }, PAGES.map(function (p) {
        return el('a', { href: href(p.path), 'aria-current': p.id === active ? 'page' : null }, p.label);
      })));
    }
    return bar;
  }

  // Replaces the page with the top bar (and menu) plus the given content.
  function show(active, content, withMenu) {
    var app = document.getElementById('app');
    while (app.firstChild) { app.removeChild(app.firstChild); }
    app.appendChild(header(active, withMenu !== false));
    app.appendChild(content);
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

  function parseDay(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  }
  function day(iso) {
    var d = parseDay(iso);
    if (!d) { return ''; }
    return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + ' ' + d.getUTCDate();
  }

  window.HMP = { code: code, el: el, href: href, mail: mail, show: show, message: message, notFound: notFound, day: day, SUPPORT: SUPPORT };
})();
