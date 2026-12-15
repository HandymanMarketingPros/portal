const fs = require('fs');
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2], 'utf8');

const base = {
  links: { send_project: 'https://handymanmarketingpros.com/upload' },
  client: { website: 'samplehandyman.com', email: 'sam+test@example.com', first_name: 'Sam', business_name: 'Sample Handyman Solutions', posts_per_month: 4 },
  counts: { sent: 30, writing: 0, published: 23, scheduled: 7 },
  upcoming: ['2026-12-05','2026-12-12','2026-12-19','2026-12-26','2027-01-05','2027-01-12','2027-01-19'].map((d,i)=>({date:d,state:'scheduled',title:'Post '+(i+1)+' <b>x</b>',sent_on:'2026-11-23'})),
  published: Array.from({length:23},(_,i)=>({url: i<19 ? 'https://samplehandyman.com/p'+i+'/' : null, date:'2026-11-'+String(23-i).padStart(2,'0'), title:'Published '+i})),
  last_scheduled: '2027-01-19', generated_at: '2026-12-01T14:37:31Z'
};
const code = 'de'.repeat(32);

async function run(name, { search, respond }) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://handymanmarketingpros.com/portal/' + search, pretendToBeVisual: true });
  const w = dom.window;
  let calls = [];
  w.fetch = (u, o) => { calls.push(u); return respond(u, o); };
  const script = /<script[^>]*>([\s\S]*)<\/script>/.exec(html)[1];
  let err = null;
  try { w.eval(script); } catch (e) { err = e; }
  await new Promise(r => setTimeout(r, 30));
  const root = w.document.getElementById('hmp-portal').shadowRoot;
  const text = root ? root.textContent.replace(/\s+/g, ' ') : '';
  return { name, err, calls, root, text, w };
}
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; } else { fail++; } console.log((c ? 'PASS ' : 'FAIL ') + m); };
const json = (o, status=200) => Promise.resolve({ status, ok: status>=200&&status<300, json: () => Promise.resolve(o) });

(async () => {
  let r = await run('sam', { search: '?k=' + code, respond: () => json(base) });
  ok(!r.err, 'no script error' + (r.err ? ': ' + r.err : ''));
  ok(r.calls.length === 1 && r.calls[0].endsWith('?k=' + code), 'one request with the code');
  ok(r.text.includes('Sam, here are your project posts'), 'greeting');
  ok(r.text.includes('Your private portal, by Handyman Marketing Pros') && r.text.includes('Sample Handyman Solutions'), 'private page line, under their own business name');
  ok(r.root.querySelectorAll('.tile').length === 3, '3 tiles when nothing is being written');
  ok(r.root.querySelectorAll('.card .rows')[0].children.length === 7, '7 upcoming rows');
  ok(r.text.includes('Sat, Dec 5') && r.text.includes('Tue, Jan 19'), 'upcoming dates read as the promised day');
  ok(r.text.includes('You have project posts lined up through Jan 19'), 'covered-through note');
  { const note = r.root.querySelector('.note.top'), main = r.root.querySelector('main');
    ok(note && note.parentNode === main && note.previousElementSibling.classList.contains('intro') && note.nextElementSibling.classList.contains('tiles') && !r.root.querySelector('.card .note'), 'where they stand comes first: the lined-up note sits at the top, above the counts'); }
  ok(r.root.querySelector('.rows .when').textContent === 'Publishes Sat, Dec 5' && r.root.querySelector('.rows small').textContent === 'You sent this Nov 23' && r.root.querySelectorAll('.card .rows')[1].querySelector('.when').textContent === 'Published Nov 23, 2026', 'each date says what it is: when it publishes, when they sent it, when it was published');
  ok(r.root.querySelector('a.btn').textContent === 'Send a project post' && !/Share a finished job|project form\b/.test(r.text), 'one name for it: project posts');
  ok(r.text.includes('Most clients send a month’s worth in one sitting, from their computer. It takes about 10 to 15 minutes a month.') && !r.text.includes('From your phone, right after the job'), 'how it works: batching once a month, the way clients actually do it');
  ok(r.root.querySelector('#hmp-more').textContent === 'Get more of the work you want' && r.text.includes('Want more of one kind of job? Send more of those projects.') && r.text.includes('Want more work in one town? Send more projects from that town, even the small ones.') && r.text.includes('Pro tip: When the photos don’t show where a job was, like an interior door repair, you can list it under a town you serve and want more work in.'), 'coaching: what you send is what you get more of, by kind of job and by town');
  ok(r.text.includes('We write and optimize your project post') && r.text.includes('Every project goes through our optimization process'), 'how it works: says the post is optimized, not just written up');
  { const help = r.root.getElementById('help'), nav = r.root.querySelector('.menu .menu-help');
    ok(help && help.querySelector('a.btn').getAttribute('href') === 'mailto:support@handymanmarketingpros.com?subject=' + encodeURIComponent('Question from Sample Handyman Solutions') && nav && nav.textContent === 'Get help' && r.root.querySelector('.brand').textContent === 'Sample Handyman Solutions', 'a clear way to reach the team, from the menu, under their own business name'); }
  ok(!r.text.includes('queue is empty'), 'no empty-queue warning');
  ok(r.root.querySelectorAll('.card .rows')[1].children.length === 8, 'published preview of 8');
  ok(r.text.includes('Show all 23'), 'show-all button');
  r.root.querySelector('.btn-quiet').dispatchEvent(new r.w.Event('click'));
  ok(r.root.querySelectorAll('.card .rows')[1].children.length === 23, 'expands to 23');
  ok(r.root.querySelectorAll('a.view').length === 19, 'links only where a live URL exists');
  ok(r.root.querySelector('b') && !r.root.querySelector('.what b'), 'titles are text, not HTML');
  ok(r.root.querySelector('a.btn').getAttribute('href') === 'https://handymanmarketingpros.com/upload?email=sam%2Btest%40example.com&website=https%3A%2F%2Fsamplehandyman.com%2F', 'send button link fills in email and website: ' + r.root.querySelector('a.btn').getAttribute('href'));
  { const u = new URL(r.root.querySelector('a.btn').getAttribute('href')); ok(u.searchParams.get('email') === 'sam+test@example.com' && u.searchParams.get('website') === 'https://samplehandyman.com/', 'the form receives the exact email and website'); }
  ok(!!r.w.document.querySelector('meta[name=robots][content*=noindex]') && !!r.w.document.querySelector('meta[name=referrer]'), 'noindex and no-referrer set');

  r = await run('two left', { search: '?k=' + code, respond: () => json({ ...base, upcoming: base.upcoming.slice(0,2), last_scheduled: '2026-12-12', counts: {sent:25,writing:0,published:23,scheduled:2} }) });
  ok(r.text.includes('These are your last 2 upcoming project posts') && r.text.includes('Send your next projects by Dec 19'), 'two-left warning with send-by date');

  r = await run('empty', { search: '?k=' + code, respond: () => json({ ...base, upcoming: [], last_scheduled: null, published: [], counts: {sent:0,writing:0,published:0,scheduled:0} }) });
  ok(r.text.includes('No upcoming project posts') && r.text.includes('Nothing published yet'), 'empty client');

  r = await run('writing', { search: '?k=' + code, respond: () => json({ ...base, upcoming: [{date:null,state:'writing',title:null,sent_on:'2026-11-30'}], last_scheduled: null, counts: {sent:24,writing:1,published:23,scheduled:0}, client: {...base.client, posts_per_month: 8} }) });
  ok(r.text.includes('The project you sent on Nov 30') && r.text.includes('Being written') && r.text.includes('Publish date pending'), 'writing row');
  ok(r.root.querySelectorAll('.tile').length === 4, '4 tiles when one is being written');
  ok(r.text.includes('We publish 8 project posts a month') && r.text.includes('Send your next projects soon'), 'custom cadence wording');

  r = await run('no email', { search: '?k=' + code, respond: () => json({ ...base, client: { ...base.client, email: null } }) });
  ok(r.root.querySelector('a.btn').getAttribute('href') === 'https://handymanmarketingpros.com/upload?website=https%3A%2F%2Fsamplehandyman.com%2F', 'no email on file: website only');
  r = await run('no code', { search: '', respond: () => json(base) });
  ok(r.calls.length === 0 && r.text.includes('This link isn’t working'), 'no code: no request, clear message');
  r = await run('bad code', { search: '?k=abc', respond: () => json(base) });
  ok(r.calls.length === 0 && r.text.includes('This link isn’t working'), 'malformed code: no request');
  r = await run('revoked', { search: '?k=' + code, respond: () => json({error:'not_found'}, 404) });
  ok(r.text.includes('This link isn’t working') && !r.text.includes('Sam'), 'revoked link: message, no data');
  r = await run('down', { search: '?k=' + code, respond: () => Promise.reject(new Error('net')) });
  ok(r.text.includes('We couldn’t load your page') && !!r.root.querySelector('button.btn'), 'outage: message with Try again');
  r = await run('500', { search: '?k=' + code, respond: () => json({error:'unavailable'}, 500) });
  ok(r.text.includes('We couldn’t load your page'), 'server error: message');
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
