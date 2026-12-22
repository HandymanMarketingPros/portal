// Tests for assets/portal-visit.js. Usage: node visit.js /path/to/portal-repo
const fs = require('fs');
const { JSDOM } = require('jsdom');
const repo = process.argv[2], script = fs.readFileSync(repo + '/assets/portal-visit.js', 'utf8'), code = 'a3'.repeat(32);
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
function visit(search, saved, blocked) {
  const dom = new JSDOM('<body><p>page</p></body>', { runScripts: 'outside-only', url: 'https://portal.handymanmarketingpros.com/' + search });
  const w = dom.window, sent = [];
  if (saved) { w.localStorage.setItem('hmp-team', '1'); }
  if (blocked) { Object.defineProperty(w, 'localStorage', { get() { throw new Error('blocked'); } }); }
  w.fetch = (u, o) => { sent.push({ u, o }); return Promise.reject(new Error('offline')); };
  w.eval(script);
  return { sent, note: w.document.querySelector('[role=status]'), saved: blocked ? null : w.localStorage.getItem('hmp-team') };
}
let v = visit('?k=' + code);
ok(v.sent.length === 1 && v.sent[0].u.endsWith('/portal-tracking?k=' + code) && v.sent[0].o.body === '{"action":"opened"}' && !v.note && v.saved === null, 'a client’s visit is reported once, with nothing shown or stored');
ok(visit('?k=' + code, true).sent.length === 0, 'a team browser is not counted');
v = visit('?team=1'); ok(v.saved === '1' && v.sent.length === 0 && v.note.textContent.startsWith('Done.'), '?team=1 marks the browser and says so');
ok(visit('?k=' + code + '&team=1').sent.length === 0, '?team=1 on a client’s link is not counted either');
v = visit('?team=0', true); ok(v.saved === null && v.note.textContent.includes('counts as a client again'), '?team=0 undoes it');
ok(visit('?k=' + code, false, true).sent.length === 1, 'blocked storage does not stop a client’s visit from being reported');
ok(visit('?k=short').sent.length === 0 && visit('').sent.length === 0, 'no valid code, nothing sent');
ok(['index', 'business/index', 'posts/index', 'results/index', 'services/index'].every(p => /portal-visit\.js\?v=[0-9a-f]+" defer/.test(fs.readFileSync(repo + '/' + p + '.html', 'utf8'))), 'every page loads it');
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
