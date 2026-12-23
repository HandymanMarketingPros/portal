// Tests for the portal's Your services page. Usage: node services.js /path/to/portal-repo
const fs = require('fs');
const { JSDOM } = require('jsdom');
const repo = process.argv[2];
const shared = fs.readFileSync(repo + '/assets/portal.js', 'utf8');
const code = 'a3'.repeat(32);
const res = (o, status = 200) => Promise.resolve({ status, ok: status >= 200 && status < 300, json: () => Promise.resolve(o) });
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };

async function open(respond, search) {
  open.went = null;
  const html = fs.readFileSync(repo + '/services/index.html', 'utf8');
  const inline = /<script>([\s\S]*)<\/script>/.exec(html)[1];
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://portal.handymanmarketingpros.com/services/' + (search === undefined ? '?k=' + code : search), pretendToBeVisual: true });
  const w = dom.window, calls = [];
  w.fetch = (u, o) => { calls.push(u); return respond(u, o); };
  let err = null;
  try { w.eval(shared); w.HMP.go = (u) => { open.went = u; }; w.eval(inline); } catch (e) { err = e; }
  await tick();
  const d = w.document;
  return { w, d, calls, err, text: () => d.getElementById('app').textContent.replace(/\s+/g, ' ') };
}

(async () => {
  const sample = () => JSON.parse(fs.readFileSync(repo + '/tests/data/services.json', 'utf8'));
  const sam = { first_name: 'Sam', business_name: 'Dynamic <b>Co</b>', business: { state: 'none' }, links: {} };
  const both = (home, services, status) => (u) => u.includes('view=home') ? res(home) : res(services, status || 200);
  const subject = (s) => 'mailto:support@handymanmarketingpros.com?subject=' + encodeURIComponent(s + ' from Dynamic <b>Co</b>');

  // A Core SEO client with no add-ons
  let p = await open(both(sam, sample()));
  ok(!p.err && p.calls.length === 2 && p.calls.every(u => u.endsWith('k=' + code)) && ['home', 'services'].every(v => p.calls.filter(u => u.includes('view=' + v + '&')).length === 1), 'asks for the page and the plans, each once' + (p.err ? ' ' + p.err.stack : ''));
  ok(p.d.querySelectorAll('h1').length === 1 && p.d.querySelector('h1').textContent === 'Sam, here’s what’s in your plan.' && p.d.querySelector('nav [aria-current="page"]').textContent === 'Your services' && p.d.querySelector('.brand').textContent === 'Dynamic <b>Co</b>' && !p.d.querySelector('.brand b'), 'their page: first name in the heading, Your services lit in the menu, their business name as text');
  { const card = p.d.getElementById('plan-core'), items = Array.from(card.querySelectorAll('.feats li'));
    ok(card.querySelector('.pill.yours').textContent === 'Your plan' && card.querySelector('h2').textContent === 'Core SEO' && items.length === 8 && items[4].querySelector('strong').textContent === 'Monthly project posts' && items[4].querySelector('span').textContent.startsWith('Send us photos of finished jobs') && !card.querySelector('h3') && !/\$\d/.test(card.textContent), 'your plan: its name, every feature with what it does for them, and no price on their own plan'); }
  { const front = Array.from(p.d.querySelectorAll('#more > ul.plans > li'));
    ok(p.d.querySelector('#more h2').textContent === 'If you’re curious: what else we offer' && front.map(li => li.querySelector('h3').textContent).join('|') === 'Pro plan|AI Receptionist' && !p.d.querySelector('#more details') && !p.text().includes('See our other plans'), 'other plans: the plan above theirs and the add-on they don’t have, nothing folded away');
    ok(front[0].querySelector('.price').textContent === '$499 a month' && front[0].querySelector('.plus').textContent === 'Everything in Core SEO, plus:' && front[0].querySelectorAll('.feats li').length === 6 && front[0].querySelector('.feats li strong').textContent === 'Advanced SEO and AI optimization' && front[0].querySelector('.feats li span').textContent.startsWith('More of the work that helps you rank') && front[0].textContent.includes('Best for: Growing businesses') && front[0].querySelector('a.more').textContent === 'Ask about this plan' && front[0].querySelector('a.more').getAttribute('href') === subject('Question about the Pro plan'), 'a higher plan: today’s price, what it adds, who it suits and one link to ask about it');
    ok(front[1].querySelector('.price').textContent === '$199 a month, added to any plan' && front[1].querySelector('a.more').textContent === 'Ask about adding it' && front[1].querySelector('a.more').getAttribute('href') === subject('Question about adding the AI Receptionist') && !front[1].textContent.includes('Best for:'), 'an add-on they don’t have: its price and one link to ask about adding it');
    ok(p.text().includes('What you pay today may be different.') && p.text().includes('billed to you by Google, separate from your plan') && !p.d.querySelector('#more button') && p.d.getElementById('help') && p.text().includes('Rooting for you, the HMP team'), 'the fine print says prices are today’s rates and ad costs are separate; nothing can be bought from the page; help and footer are there'); }

  // A Pro client with the receptionist: what Pro adds, then everything in Core SEO, then the add-on; nothing more to show
  { const s = sample(), core = s.plan, pro = s.more[0], rec = s.more[1];
    const mine = { state: 'ok', plan: { key: 'pro', name: pro.name, tagline: pro.tagline, features: pro.features, base: { name: core.name, features: core.features } },
      addons: [{ key: 'receptionist', name: rec.name, tagline: rec.tagline, features: rec.features }],
      more: [] };
    p = await open(both(sam, mine));
    const card = p.d.getElementById('plan-pro');
    ok(!p.err && Array.from(card.querySelectorAll('h3')).map(h => h.textContent).join('|') === 'What the Pro plan adds|Plus everything in Core SEO' && card.querySelectorAll('.feats').length === 2 && card.querySelectorAll('.feats li').length === 14, 'Pro: what it adds comes first, then everything in Core SEO');
    ok(p.d.getElementById('plan-receptionist').querySelector('.pill.yours').textContent === 'Your add-on' && p.d.getElementById('plan-receptionist').querySelectorAll('.feats li').length === 4, 'an add-on they have is shown the same way as their plan');
    ok(!p.d.getElementById('more') && !p.text().includes('If you’re curious') && p.d.getElementById('help'), 'a client on the top plan with every add-on is offered nothing more'); }

  // A client on an earlier plan: no feature list we can't stand behind, one way to ask, and every current plan up front
  { const s = sample(); s.plan = null;
    s.more.unshift({ key: 'website', kind: 'plan', name: 'Website', price: 189, tagline: 'A professional website that we host and keep up to date for you.', best_for: 'A solid starting point.', features: [{ title: 'Edits any time', benefit: 'Tell us and we update your site.' }], base_name: null },
                   { key: 'core', kind: 'plan', name: 'Core SEO', price: 299, tagline: 'x', best_for: 'y', features: [], base_name: null });
    p = await open(both(sam, s));
    ok(!p.err && p.d.getElementById('plan-earlier').querySelector('h2').textContent === 'You’re on one of our earlier plans' && p.d.querySelector('#plan-earlier a.btn').getAttribute('href') === subject('What’s included in my plan?') && !p.d.querySelector('#plan-earlier .feats'), 'an earlier plan: a short note and one way to ask what is in it');
    ok(p.d.querySelector('#more h2').textContent === 'The plans we offer today' && Array.from(p.d.querySelectorAll('#more > ul.plans > li h3')).map(h => h.textContent).join('|') === 'Website|Core SEO|Pro plan|AI Receptionist' && !p.d.querySelector('#more details'), 'an earlier plan: every current plan is shown'); }

  // Text from the server is text, odd data is ignored
  { const s = sample(); s.plan.name = '<img src=x onerror=1>'; s.plan.features = [{ title: '<b>x</b>', benefit: 5 }, null, 'nope', { benefit: 'no title' }]; s.more[0].price = '499'; s.more[0].features = 'x';
    p = await open(both(sam, s));
    ok(!p.err && !p.d.querySelector('main img') && !p.d.querySelector('.feats b') && p.d.querySelectorAll('.card .feats li').length === 1 && !p.d.querySelector('#more > ul.plans > li .price') === false && p.d.querySelectorAll('#more > ul.plans > li')[0].querySelector('.price') === null, 'server text is shown as text, and a price or feature list that is not what we expect is left out'); }

  // Locked, broken link, no code, server trouble
  // A new client still in onboarding: this page is open to them, the rest of the menu is not
  p = await open(both(Object.assign({}, sam, { locked: true }), sample()));
  { const nav = p.d.querySelector('nav');
    ok(!p.err && open.went === null && p.d.querySelector('h1').textContent === 'Sam, here’s what’s in your plan.' && p.d.querySelector('.card .feats') && p.d.querySelector('#more'), 'during onboarding: the page opens and shows their plan' + (p.err ? ' ' + p.err.stack : ''));
    ok(Array.from(nav.querySelectorAll('a')).map(a => a.textContent).join('|') === 'Your business|Your services|Get help' && nav.querySelector('[aria-current="page"]').textContent === 'Your services' && Array.from(nav.querySelectorAll('.locked[aria-disabled="true"]')).map(x => x.firstChild.textContent).join('|') === 'Home|Project posts|Results' && nav.querySelector('.locked .sr').textContent.includes('locked until you submit'), 'during onboarding: the menu opens their setup and this page; the rest show as locked');
    ok(p.d.querySelector('a.brand').getAttribute('href') === '/business/?k=' + code && p.d.querySelector('#back-to-setup a').getAttribute('href') === '/business/?k=' + code && p.d.querySelector('#back-to-setup').textContent.includes('Your other pages open once you submit your business details.'), 'during onboarding: their name and a note both lead back to the setup'); }
  p = await open(both(sam, sample()));
  ok(!p.d.querySelector('#back-to-setup') && !p.d.querySelector('nav .locked') && p.d.querySelector('a.brand').getAttribute('href') === '/?k=' + code, 'everyone else: the full menu and no note');
  p = await open(both(Object.assign({}, sam, { locked: true }), { state: 'locked' }));
  ok(!p.err && p.text().includes('Complete your business setup') && open.went === '/business/?k=' + code && !p.d.querySelector('.feats'), 'if the plans call itself says locked, they are sent to their setup and no plan shows');
  p = await open(both(sam, { state: 'locked' }));
  ok(!p.err && open.went === '/business/?k=' + code, 'locked according to the plans call: same');
  p = await open(() => res({ error: 'not_found' }, 404));
  ok(!p.err && p.text().includes('This link isn’t working') && !p.d.querySelector('nav'), 'unknown code: the link is not working, no menu');
  p = await open(() => res({}), '');
  ok(p.calls.length === 0 && p.text().includes('This link isn’t working'), 'no code: no request');
  p = await open(both(sam, { error: 'unavailable' }, 500));
  ok(!p.err && p.text().includes('We couldn’t load your page') && p.d.querySelector('button.btn').textContent === 'Try again', 'plans call fails: says so, with a way to try again');

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
