/* HMP client portal: tells us a client opened their portal, so their ClickUp card can show "Portal last opened".
   On every page, and on its own: if anything here fails, the page is not affected.
   Our own browsers are left out: open  https://portal.handymanmarketingpros.com/?team=1  once in each browser you use.
   ?team=0 turns that off again. Nothing is stored in a client's browser. */
(function () {
  'use strict';
  var KEY = 'hmp-team', q = window.location.search || '';
  var set = /[?&]team=([01])(?:&|$)/.exec(q), code = /[?&]k=([a-f0-9]{64})(?:&|$)/.exec(q), team = false;
  try {
    if (set && set[1] === '1') { window.localStorage.setItem(KEY, '1'); }
    if (set && set[1] === '0') { window.localStorage.removeItem(KEY); }
    team = window.localStorage.getItem(KEY) === '1';
  } catch (e) { team = !!set && set[1] === '1'; }

  if (set) {
    var on = set[1] === '1';
    var note = document.createElement('p');
    note.setAttribute('role', 'status');
    note.setAttribute('style', 'margin:0;padding:14px 24px;background:#F7C71E;color:#012939;font:500 16px/1.4 Roboto,Arial,sans-serif');
    note.textContent = !on ? 'This browser counts as a client again.'
      : team ? 'Done. This browser is marked as HMP team, so portals you open here won’t count as client visits.'
      : 'This browser won’t save the setting, so visits from it will count. Try a normal window instead of a private one.';
    // Opened without a client's link: this message is the whole page.
    if (!code) { Array.prototype.forEach.call(document.body.children, function (n) { n.style.display = 'none'; }); }
    document.body.insertBefore(note, document.body.firstChild);
  }
  if (!code || team) { return; }
  try {
    // Plain text, so the browser sends it in one go; keepalive, so it arrives even if they move on.
    fetch('https://ofrfuxsjaijetceldrmv.supabase.co/functions/v1/portal-tracking?k=' + code[1],
      { method: 'POST', body: '{"action":"opened"}', keepalive: true, referrerPolicy: 'no-referrer' }).catch(function () { /* not worth telling them */ });
  } catch (e) { /* same */ }
})();
