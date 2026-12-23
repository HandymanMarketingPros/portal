// Tests for the portal Home and Results pages. Usage: node home.js /path/to/portal-repo
const fs = require('fs');
const { JSDOM } = require('jsdom');
const repo = process.argv[2];
const shared = fs.readFileSync(repo + '/assets/portal.js', 'utf8') + fs.readFileSync(repo + '/assets/portal-photos.js', 'utf8');
const code = 'a3'.repeat(32);
const res = (o, status = 200) => Promise.resolve({ status, ok: status >= 200 && status < 300, json: () => Promise.resolve(o) });
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };

async function open(file, path, search, respond) {
  open.went = null;
  const html = fs.readFileSync(repo + file, 'utf8');
  const inline = /<script>([\s\S]*)<\/script>/.exec(html)[1];
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://portal.handymanmarketingpros.com' + path + search, pretendToBeVisual: true });
  const w = dom.window, calls = [];
  w.fetch = (u, o) => { calls.push(u); return respond(u, o); };
  let err = null;
  try { w.eval(shared); w.HMP.go = (u) => { open.went = u; }; w.eval(inline); } catch (e) { err = e; }
  await tick();
  const d = w.document;
  return { w, d, calls, err, text: () => d.getElementById('app').textContent.replace(/\s+/g, ' ') };
}
const joe = (business) => ({ first_name: 'Joe', business_name: 'Sample Home <b>Services</b>', business,
  posts: { available: true, counts: { sent: 0, writing: 0, published: 0, scheduled: 0 }, last_scheduled: null,
           client: { email: 'joe+x@example.com', website: 'samplehomeservices.net' }, links: { send_project: 'https://handymanmarketingpros.com/upload' } },
  links: { billing: 'https://billing.handymanmarketingpros.com/portal/handymanmarketingpros' } });

(async () => {
  const postsData = { client: { email: 'joe+x@example.com', website: 'samplehomeservices.net', posts_per_month: 4 }, counts: { sent: 5, writing: 1, published: 1, scheduled: 3 },
    upcoming: [{ title: 'Bathroom <i>Vanity</i> Install', date: '2026-12-05', state: 'scheduled' }, { title: 'B', date: '2026-12-12', state: 'scheduled' }, { title: 'C', date: '2026-12-19', state: 'scheduled' },
               { title: null, date: null, state: 'writing', sent_on: '2026-11-21' }, { title: 'E', date: '2026-12-26', state: 'scheduled' }],
    published: [{ title: 'Fence Gate Repair', date: '2026-11-19', url: 'https://samplehomeservices.net/fence/' }, { title: 'No link', date: '2026-11-12', url: 'javascript:alert(1)' }],
    links: { send_project: 'https://handymanmarketingpros.com/upload' }, last_scheduled: '2026-12-26' };
  const two = (home, posts) => (u) => u.includes('view=home') ? res(home) : res(posts);

  let p = await open('/index.html', '/', '?k=' + code, two(joe({ state: 'todo' }), postsData));
  ok(!p.err, 'home: no script error' + (p.err ? ': ' + p.err.stack : ''));
  ok(p.calls.length === 4 && p.calls.every(u => u.endsWith('k=' + code)) && p.calls.filter(u => u.includes('view=home')).length === 1 && p.calls.filter(u => u.includes('view=resources')).length === 1 && p.calls.filter(u => u.includes('view=results')).length === 1, 'home: asks for the summary, the posts, the resources and the numbers');
  ok(p.d.querySelector('.hero h1').textContent === 'Hi Joe, here’s your marketing in one place.' && p.d.querySelector('.brand').textContent === 'Sample Home <b>Services</b>' && p.d.querySelector('.private').textContent === 'Your private portal, by Handyman Marketing Pros', 'home: hero, and a top bar that leads with their business name, shown as text');
  const nav = Array.from(p.d.querySelectorAll('nav a'));
  ok(nav.map(a => a.textContent).join('|') === 'Home|Your business|Project posts|Results|Your services|Get help' && nav.slice(0, 5).every(a => a.getAttribute('href').endsWith('?k=' + code)) && p.d.querySelector('nav [aria-current="page"]').textContent === 'Home', 'home: menu with the code on every link');
  ok(nav[5].getAttribute('href') === '#help' && p.d.getElementById('help') && p.d.querySelector('#help a.btn').textContent === 'Email your marketing team' && p.d.querySelector('#help a.btn').getAttribute('href') === 'mailto:support@handymanmarketingpros.com?subject=' + encodeURIComponent('Question from Sample Home <b>Services</b>'), 'home: one clear way to reach the team, a tap away from the menu');
  ok(p.d.querySelector('.hero .progress').textContent.includes('Coming soon') && p.d.querySelector('.hero .fill').getAttribute('style') === 'width:0', 'home: checklist bar keeps its place with no made-up numbers');
  const first = p.d.querySelector('main > section');
  ok(first.textContent.includes('Start here') && first.textContent.includes('Review your business details') && first.querySelector('a.btn').getAttribute('href') === '/business/?k=' + code && first.textContent.includes('Why it matters'), 'home: needed first sends a new client to sign off');
  ok(p.text().includes('3 scheduled, 1 being written, 1 published') && p.text().includes('We publish one project post a week'), 'home: project posts summary');
  const rows = Array.from(p.d.querySelectorAll('.rows')[0].children).map(li => li.textContent);
  ok(rows.length === 4 && rows[0] === 'Sat, Dec 5Bathroom <i>Vanity</i> InstallScheduled to publish' && rows[3] === 'Date pendingThe project you sent on Nov 21Being written' && !p.d.querySelector('.rows i'), 'home: next four posts, titles as text: ' + rows[3]);
  const pub = p.d.querySelectorAll('.rows')[1];
  ok(pub.children.length === 2 && pub.querySelectorAll('a.view').length === 1 && pub.querySelector('a.view').getAttribute('href') === 'https://samplehomeservices.net/fence/', 'home: published posts, unsafe links dropped');
  const forms = Array.from(p.d.querySelectorAll('a')).filter(a => (a.getAttribute('href') || '').startsWith('https://handymanmarketingpros.com/upload'));
  ok(forms.length === 2 && forms.every(a => a.getAttribute('href') === 'https://handymanmarketingpros.com/upload?email=joe%2Bx%40example.com&website=https%3A%2F%2Fsamplehomeservices.net%2F'), 'home: project form pre-filled in both places');
  ok(p.text().includes('Your next steps') && p.d.querySelectorAll('.need li').length === 2 && p.d.querySelectorAll('.tiles li').length === 3, 'home: still-need list and three link tiles');
  ok(Array.from(p.d.querySelectorAll('a')).some(a => a.getAttribute('href') === 'https://billing.handymanmarketingpros.com/portal/handymanmarketingpros' && a.getAttribute('rel') === 'noopener noreferrer'), 'home: billing link');
  ok(['Your results', 'Already done', 'Resource hub', 'Rooting for you, the HMP team', 'This link is intended for Sample Home <b>Services</b>'].every(t => p.text().includes(t)), 'home: every mockup section is present');
  ok((p.text().match(/[Cc]oming soon/g) || []).length === 4 && p.text().includes('Included in a higher plan. See the plans') && p.d.querySelector('#hub .note').textContent.includes('couldn’t load the resources'), 'home: unbuilt parts say coming soon (' + (p.text().match(/[Cc]oming soon/g) || []).length + ')');

  // A client with a checklist: one check-marked list on Home, each item with its context and a resource, and no form.
  const sam = { done: ['Hero photo', 'Google Business Profile access', 'Facebook page link'],
    need: [
      { key: 'faqs', title: 'Your most-asked questions (FAQs)', why: 'They help Google and AI tools recommend you.', how: 'Reply to any email from us with your questions and answers.', time: 'About 10 minutes',
        resource: { type: 'guide', title: 'How to Quickly Create <b>FAQs</b>', url: 'https://handymanmarketingpros.com/create-faqs-for-website-and-ai/' } },
      { key: 'pricing', title: 'A “Starting at” price for each service', why: 'Homeowners look for pricing before they call.', how: 'Reply with one number per service.', time: 'About 10 minutes',
        resource: { type: 'tool', title: 'Handyman Pricing Calculator', url: 'javascript:alert(1)' } },
      { key: 'service_photos', title: 'Photos of your own work for each service', why: 'Real photos beat stock photos.', how: 'Email your photos to support@handymanmarketingpros.com and tell us which service each one is for.',
        resource: { type: 'article', title: '3 Tips For Taking Better Project Photos', url: 'https://handymanmarketingpros.com/3-tips/' },
        photos_have: ['Doors', 'TV <b>Mounting</b>'], photos_need: ['Caulking', 'Drywall Repair', 'Painting'] }
    ] };
  const withList = (list, extra) => Object.assign(joe({ state: 'none' }), { checklist: list }, extra || {});

  // Not sending project posts: the server puts one high-priority step on the list. It is a habit, not a one-time
  // item, so it has its own heading, its own way to act, and none of the "I've done this" buttons.
  {
    const postsStep = { key: 'project_posts', priority: 'high', title: 'Send project posts, and make it a monthly routine', time: '10 to 15 minutes a month',
      why: 'Your last project post went out on October 3, and nothing is lined up.\nEvery finished job you send becomes a project post on your website. A steady flow, month after month, is what adds up.',
      how: 'Take a few photos on every job. Then pick one day a month and send that month’s jobs in one sitting.' };
    const cardOf = (q) => q.d.querySelector('main > section.card'), groupsOf = (q) => Array.from(cardOf(q).querySelectorAll('.group h3')).map(h => h.textContent).join('|');
    const titlesOf = (q) => Array.from(cardOf(q).querySelectorAll('ul.checks')).map(ul => Array.from(ul.querySelectorAll(':scope > li h3')).map(h => h.textContent.replace('To do: ', '')).join('+')).join('|');

    // the only step on their list
    let q = await open('/index.html', '/', '?k=' + code, two(withList({ need: [postsStep], waiting: [], done: [] }, { posts: { available: true } }), postsData));
    ok(!q.err && q.d.querySelector('.hero h1').textContent === 'Hi Joe, you have 1 step left to get the most out of your marketing.' && q.d.querySelector('.hero .lede').textContent === 'One habit worth building. It helps everything else we do for you.', 'project posts step: the top of Home talks about a habit, not one-time basics' + (q.err ? ' ' + q.err.stack : ''));
    ok(groupsOf(q) === 'High priority' && cardOf(q).querySelector('.group p').textContent === 'The one to keep doing. A little each month adds up.' && titlesOf(q) === 'Send project posts, and make it a monthly routine' && !cardOf(q).querySelector('.why.wide') && !cardOf(q).querySelector('.tag'), 'project posts step: it sits under High priority, with no "one-time basics" block when it is the only step');
    { const li = cardOf(q).querySelector('ul.checks > li'), body = li.querySelector('.step-body'), links = Array.from(body.querySelectorAll('a'));
      ok(li.querySelector('details.step').hasAttribute('open') && li.querySelector('.top .small-text').textContent === '10 to 15 minutes a month' && body.querySelectorAll('p')[0].textContent === 'Your last project post went out on October 3, and nothing is lined up.' && body.querySelectorAll('p')[0].className === 'now' && body.querySelectorAll('p.now').length === 1 && body.querySelector('p.how').textContent.startsWith('How to do it: Take a few photos on every job.'), 'project posts step: it is open, opens with where they stand today, and says how to make it a routine');
      ok(links.map(a => a.textContent).join('|') === 'Send a project post|How project posts work' && links[0].classList.contains('btn') && links[0].getAttribute('href') === 'https://handymanmarketingpros.com/upload?email=joe%2Bx%40example.com&website=https%3A%2F%2Fsamplehomeservices.net%2F' && links[0].getAttribute('target') === '_blank' && links[1].getAttribute('href') === '/posts/?k=' + code && !body.querySelector('button'), 'project posts step: one button opens their project post form, one link explains the page, and there is nothing to tick by hand'); }

    // with launch essentials and one-time recommendations around it
    const must = { key: 'gbp_access', priority: 'must', title: 'Add our team as a Manager of your Google Business Profile', why: 'So we can keep it up to date.', how: 'Follow the guide.', time: 'About 3 minutes' };
    q = await open('/index.html', '/', '?k=' + code, two(withList({ need: [must, postsStep].concat(sam.need.slice(0, 2)), waiting: [], done: ['Domain access'] }, { posts: { available: true } }), postsData));
    ok(!q.err && groupsOf(q) === 'First, the essentials|High priority|Recommended next steps' && titlesOf(q) === 'Add our team as a Manager of your Google Business Profile|Send project posts, and make it a monthly routine|Your most-asked questions (FAQs)+A “Starting at” price for each service', 'project posts step: essentials first, then High priority, then the one-time recommendations');
    // The same list is shown to a client in onboarding and to one who launched years ago, so no heading line mentions launch.
    { const lines = Array.from(cardOf(q).querySelectorAll('.group p')).map(x => x.textContent);
      ok(lines.length === 3 && lines.every(t => !/launch/i.test(t)) && lines[2] === 'Do them once and they keep working for you.', 'step headings: nothing under them says "launch", so they fit a client who launched long ago'); }
    { const kids = Array.from(cardOf(q).children), at = (sel) => kids.findIndex(k => k.matches(sel)), heads = kids.filter(k => k.matches('.group'));
      ok(at('.why.wide') > kids.indexOf(heads[2]) && at('.why.wide') < kids.indexOf(cardOf(q).querySelectorAll('ul.checks')[2]) && q.d.querySelector('.hero .lede').textContent === 'Things only you can give us. Each one helps everything else we do for you.' && cardOf(q).querySelectorAll('details.step[open]').length === 1 && cardOf(q).querySelector('ul.checks details.step[open] h3').textContent.includes('Google Business Profile'), 'project posts step: the "one-time basics" block sits with the recommendations it describes, and only the first step starts open'); }

    // no essentials: it leads the list
    q = await open('/index.html', '/', '?k=' + code, two(withList({ need: [postsStep].concat(sam.need), waiting: [], done: [] }, { posts: { available: true } }), postsData));
    ok(!q.err && groupsOf(q) === 'High priority|Recommended next steps' && cardOf(q).querySelector('ul.checks > li .tag').textContent === 'Start here' && cardOf(q).querySelector('ul.checks > li h3').textContent === 'To do: Send project posts, and make it a monthly routine' && q.d.querySelector('.hero h1').textContent.includes('you have 4 steps left'), 'project posts step: with no essentials it is the place to start');

    // replying to Google reviews: the same kind of step, second in line, linking to their reviews
    const replyStep = { key: 'reply_reviews', priority: 'high', title: 'Reply to your Google reviews', time: 'About a minute each',
      why: '10 reviews from the last 12 months are waiting for your reply.\nA reply shows the customer you appreciate them.', how: 'Open your reviews with the link below.',
      guide: { url: 'https://business.google.com/reviews', label: 'Reply to your reviews on Google' } };
    q = await open('/index.html', '/', '?k=' + code, two(withList({ need: [replyStep].concat(sam.need), waiting: [], done: [] }), postsData));
    { const li = cardOf(q).querySelector('ul.checks > li'), link = li.querySelector('a.more');
      ok(!q.err && groupsOf(q) === 'High priority|Recommended next steps' && li.querySelector('p.now').textContent === '10 reviews from the last 12 months are waiting for your reply.' && link.getAttribute('href') === 'https://business.google.com/reviews' && !li.querySelector('button'), 'reply to reviews step: opens with how many are waiting, links to Google, nothing to tick by hand'); }
    q = await open('/index.html', '/', '?k=' + code, two(withList({ need: [postsStep, replyStep], waiting: [], done: [] }, { posts: { available: true } }), postsData));
    ok(!q.err && cardOf(q).querySelector('.group p').textContent === 'The ones to keep doing. A little each month adds up.' && q.d.querySelector('.hero .lede').textContent === 'Habits worth building. They help everything else we do for you.', 'two habits on the list: the wording is plural');

    // photos for each service: add, a refused file, remove, send, and what was left from last time
    {
      const store = 'https://ofrfuxsjaijetceldrmv.supabase.co/storage/v1/object/', sent = [];
      const photoStep = { key: 'service_photos', title: 'Show your own work for every service', why: 'Real photos help.', how: 'Add a photo.', photos_have: ['Doors'], photos_need: ['Flooring', 'Painting'] };
      const homeData = withList({ need: [photoStep], waiting: [], done: [] });
      q = await open('/index.html', '/', '?k=' + code, (u, o) => {
        if (u.includes('/portal-photos')) {
          const b = o && o.body ? JSON.parse(o.body) : null;
          if (!b) { return res({ photos: [{ id: 'old', service: 'Painting', name: 'wall.jpg', url: store + 'sign/x' }, { id: 'odd', service: 'Painting', name: 'bad.jpg', url: 'https://evil.example/x' }, { id: 'no', service: 'Roofing', name: 'r.jpg', url: '' }] }); }
          sent.push(b);
          if (b.action === 'upload_url') { return b.name.endsWith('.txt') ? res({ error: 'file_type' }, 400) : res({ ok: true, id: 'new1', upload_url: store + 'upload/sign/y' }); }
          return res({ ok: true, photos: 3 });
        }
        if (u.startsWith(store)) { sent.push({ put: u, method: o.method }); return res({}); }
        return two(homeData, postsData)(u);
      });
      const rowsOf = () => Array.from(q.d.querySelectorAll('.uploads > .svc > li')), sendBtn = () => q.d.querySelector('.uploads > .btn');
      ok(!q.err && rowsOf()[1].querySelectorAll('.thumbs li').length === 2 && rowsOf()[1].querySelectorAll('.thumbs img').length === 1 && !sendBtn().hidden && !q.text().includes('r.jpg'), 'photos: ones uploaded earlier come back, and only our own storage is shown');
      const pickFiles = async (i, list) => { const inp = rowsOf()[i].querySelector('input[type=file]'); Object.defineProperty(inp, 'files', { configurable: true, value: list }); inp.dispatchEvent(new q.w.Event('change')); };
      const file = (name, type, size) => ({ name, type, size });
      await pickFiles(0, [file('floor.heic', '', 5000), file('notes.txt', 'text/plain', 10), file('huge.jpg', 'image/jpeg', 30 * 1024 * 1024)]);
      ok(sendBtn().disabled, 'photos: nothing can be sent while one is uploading');
      await tick();
      ok(sent.some(x => x.put && x.method === 'PUT') && sent.filter(x => x.action === 'upload_url').length === 2 && rowsOf()[0].querySelectorAll('.bad').length === 2 && rowsOf()[0].textContent.includes('isn’t a photo') && rowsOf()[0].textContent.includes('over 25 MB') && q.d.querySelector('.uploads [role=status]').textContent === '3 photos ready to send.', 'photos: a good one uploads; a wrong type and one too large say why');
      rowsOf()[1].querySelectorAll('.thumb-x')[1].dispatchEvent(new q.w.Event('click'));
      ok(sent.some(x => x.action === 'remove' && x.id === 'odd') && rowsOf()[1].querySelectorAll('.thumbs li').length === 1, 'photos: one can be removed before sending');
      sendBtn().dispatchEvent(new q.w.Event('click')); await tick(80);
      ok(sent[sent.length - 1].action === 'send' && q.d.querySelector('.thanks').textContent === 'Thank you! We got your 3 photos. Our team will add them to your website.', 'photos: sending says thank you and redraws the list');
    }

    // the form is not open for them yet: the step still explains itself
    q = await open('/index.html', '/', '?k=' + code, two(withList({ need: [postsStep], waiting: [], done: [] }), { state: 'not_yet' }));
    ok(!q.err && Array.from(cardOf(q).querySelectorAll('ul.checks .step-body a')).map(a => a.textContent).join('|') === 'How project posts work', 'project posts step: without a form link there is no send button, only the link that explains project posts');
  }
  p = await open('/index.html', '/', '?k=' + code, two(withList(sam), postsData));
  ok(p.d.querySelector('.hero h1').textContent === 'Hi Joe, you have 3 steps left to get the most out of your marketing.' && p.d.querySelector('.hero .lede').textContent === 'One-time basics that only you can give us. Each one helps everything else we do for you.' && !/need from you|waiting on|get it to us/i.test(p.text()), 'home: with steps open, the page talks about what the client gets, not what we need: ' + p.d.querySelector('.hero h1').textContent);
  ok(p.d.querySelector('.why.wide h3').textContent === 'Why these are worth a few minutes' && p.d.querySelector('.why.wide').textContent.includes('None of these is a quick fix on its own.') && p.d.querySelector('.why.wide').textContent.includes('one-time basics') && p.d.querySelector('.why.wide').textContent.includes('Others let us in, like access to an account or your customer email list') && p.d.querySelector('.done li svg').getAttribute('stroke') === '#0A5C45', 'home: the steps say once why they matter, without promising a quick win, and what is done is ticked in green');
  ok(!p.err && p.d.querySelector('.hero .progress').textContent === '3 of 6 steps done3 to go' && p.d.querySelector('.hero .fill').getAttribute('style') === 'width:50%', 'home: a client with a checklist gets real progress' + (p.err ? ' ' + p.err.stack : ''));
  const card = p.d.querySelector('main > section');
  ok(card.querySelector('h2').textContent === 'Your next steps' && !card.querySelector('a.btn') && !Array.from(p.d.querySelectorAll('main a')).some(a => (a.getAttribute('href') || '').startsWith('/business/')), 'home: the checklist is the first card, with no form to open');
  const lis = Array.from(card.querySelectorAll('.checks > li'));
  ok(lis.map(li => li.querySelector('h3').textContent).join('|') === 'To do: Your most-asked questions (FAQs)|To do: A “Starting at” price for each service|To do: Photos of your own work for each service' && lis.every(li => li.querySelector(':scope > .box') && !li.querySelector(':scope > .box.on')), 'home: an empty box for each thing we need');
  ok(lis[0].querySelector('.tag').textContent === 'Start here' && !lis[1].querySelector('.tag') && lis[0].querySelector('.top .small-text').textContent === 'About 10 minutes' && lis[0].querySelector('p').textContent === 'They help Google and AI tools recommend you.' && lis[0].querySelector('p.how').textContent === 'How to do it: Reply to any email from us with your questions and answers.', 'home: each needed item says why it matters, how to send it and how long it takes');
  const guide = lis[0].querySelector('a.more');
  ok(guide && guide.textContent === 'Guide: How to Quickly Create <b>FAQs</b>' && guide.getAttribute('href') === 'https://handymanmarketingpros.com/create-faqs-for-website-and-ai/' && guide.getAttribute('target') === '_blank' && guide.getAttribute('rel') === 'noopener noreferrer' && !lis[0].querySelector('a.more b') && !lis[1].querySelector('a.more') && lis[2].querySelector('a.more').textContent.startsWith('Article: '), 'home: each item links one of our resources, as text, and unsafe links are dropped');
  const svc = Array.from(card.querySelectorAll('.svc li')).map(li => (li.querySelector('.box.on') ? '[x] ' : '[ ] ') + li.textContent);
  ok(svc.join('|') === '[ ] To do: CaulkingAdd photos|[ ] To do: Drywall RepairAdd photos|[ ] To do: PaintingAdd photos|[x] Done: Doors|[x] Done: TV <b>Mounting</b>' && !card.querySelector('.svc b') && lis[2].querySelector('.top .small-text').textContent === 'Photos added for 2 of 5 services', 'home: photos listed service by service, names as text: ' + svc.join('|'));
  { const steps = Array.from(card.querySelectorAll('details.step')), cov = card.querySelector('details.covered');
    ok(steps.length === 3 && steps[0].hasAttribute('open') && !steps[1].hasAttribute('open') && !steps[2].hasAttribute('open') && steps.every(d => d.querySelector('summary h3') && d.querySelector('.step-body')) && !steps[1].querySelector('summary p'), 'home: only the first step is open; the others show their title and time until tapped');
    ok(cov && !cov.hasAttribute('open') && cov.querySelector('summary').textContent === 'Show the 2 services with photos' && cov.querySelectorAll('.svc li.on').length === 2 && card.querySelectorAll('details.step > .step-body > .uploads > .svc > li').length === 3, 'home: services still missing a photo are listed; the covered ones are tucked away: ' + (cov && cov.querySelector('summary').textContent)); }
  ok(lis[2].querySelector('p.how a').getAttribute('href') === 'mailto:support@handymanmarketingpros.com' && lis[2].querySelector('p.how').textContent.includes('support@handymanmarketingpros.com and tell us which service'), 'home: our support address is a link');
  ok(Array.from(card.querySelectorAll('.done li')).map(li => li.textContent).join('|') === 'Done: Hero photo|Done: Google Business Profile access|Done: Facebook page link' && card.querySelectorAll('.done li svg').length === 3 && p.d.querySelectorAll('h2.out').length === 0 && !p.text().includes('Your next best step'), 'home: what we have is ticked in the same card, and the general sections are gone');
  ok(p.text().includes('3 scheduled, 1 being written, 1 published') && p.d.querySelectorAll('.tiles li').length === 3, 'home: the rest of the page is unchanged for a checklist client');
  p = await open('/index.html', '/', '?k=' + code, two(withList({ done: ['Hero photo', 'FAQs', 'Pricing', 'Photos for each service'], need: [] }), postsData));
  ok(p.d.querySelector('.hero h1').textContent === 'Hi Joe, you’re all caught up!' && p.d.querySelector('.hero .lede').textContent.startsWith('Nice work! Your checklist is complete.'), 'home: with every step done, the greeting says so: ' + p.d.querySelector('.hero h1').textContent);
  ok(!p.err && p.d.querySelector('.hero .progress').textContent === '4 of 4 steps doneAll done' && p.d.querySelector('main > section h2').textContent === 'Your checklist is complete' && p.d.querySelectorAll('main > section .done li').length === 4 && !p.d.querySelector('.checks'), 'home: once everything is in, every item is ticked');
  p = await open('/index.html', '/', '?k=' + code, two(withList({ done: 'x', need: [null, 7, '  ', { why: 'no title' }] }), postsData));
  ok(!p.err && !p.d.querySelector('.checks') && p.d.querySelector('.hero .progress').textContent.includes('Coming soon') && p.text().includes('Your next steps'), 'home: an empty or broken checklist falls back to the normal page');

  // When we have drafted something for them, the checklist item opens it instead of asking them to write.
  p = await open('/index.html', '/', '?k=' + code, two(Object.assign(joe({ state: 'setup', setup: { services: ['x'], parts: ['faqs'] } }), { checklist: sam }), postsData));
  { const rows = Array.from(p.d.querySelectorAll('main > section .checks > li'));
    const btn = rows[0].querySelector('a.btn');
    ok(!p.err && btn && btn.textContent === 'Review your drafted FAQs' && btn.getAttribute('href') === '/business/?k=' + code + '#review' && rows[0].querySelector('p.how').textContent.startsWith('We’ve drafted your FAQs to save you time. Edit the answers or approve them as they are.') && !rows[0].textContent.includes('How to do it') && !rows[1].querySelector('a.btn') && rows[1].textContent.includes('How to do it'), 'home: an item with drafts waiting opens them; the others still say how to send'); }
  p = await open('/index.html', '/', '?k=' + code, two(Object.assign(joe({ state: 'setup', setup: { services: ['x'], parts: ['faqs'], service_faqs: false } }), { checklist: sam }), postsData));
  { const row = p.d.querySelector('main > section .checks > li');
    ok(!p.err && row.querySelector('a.btn').textContent === 'Answer your FAQs' && !row.textContent.includes('drafted'), 'home: a client asked the general questions only is asked to answer them'); }

  // Your links: the client's own review link, and the page request form for Pro plan clients only.
  const tile = (pg, i) => pg.d.querySelectorAll('.tiles li')[i];
  p = await open('/index.html', '/', '?k=' + code, two(Object.assign(joe({ state: 'none' }), { pro: true, links: { review: 'https://g.page/r/TESTREVIEWLINK/review', page_request: 'https://handymanmarketingpros.com/page-request/' } }), postsData));
  let copied = null; p.w.navigator.clipboard = { writeText: (t) => { copied = t; return Promise.resolve(); } };
  const rv = tile(p, 1), copyBtn = rv.querySelector('button');
  copyBtn.click(); await tick();
  ok(!p.err && !rv.querySelector('a.link-text') && !rv.textContent.includes('g.page') && copyBtn.querySelector('svg[aria-hidden="true"]') && copied === 'https://g.page/r/TESTREVIEWLINK/review' && copyBtn.textContent === 'Copied', 'home: one button with a copy icon copies the review link; the raw link is not printed beside it' + (p.err ? ' ' + p.err.stack : ''));
  ok(tile(p, 2).querySelector('a.btn').getAttribute('href') === 'https://handymanmarketingpros.com/page-request/' && tile(p, 2).querySelector('a.btn').textContent === 'Request a page' && !tile(p, 2).classList.contains('locked'), 'home: Pro plan clients can open the page request form');
  p = await open('/index.html', '/', '?k=' + code, two(Object.assign(joe({ state: 'none' }), { pro: false, links: { review: 'javascript:alert(1)', page_request: 'https://handymanmarketingpros.com/page-request/' } }), postsData));
  ok(!p.err && tile(p, 2).classList.contains('locked') && tile(p, 2).querySelectorAll('a').length === 1 && tile(p, 2).querySelector('a').textContent === 'Included in a higher plan. See the plans' && tile(p, 2).querySelector('a').getAttribute('href') === '/services/?k=' + code + '#more' && !tile(p, 1).querySelector('a, button') && tile(p, 1).textContent.includes('Coming soon'), 'home: page requests are not open on other plans, the tile leads to Your services, and a bad review link is not shown');
  { const notes = Array.from(p.d.querySelectorAll('p.note')).map(n => n.textContent);
    ok(notes.some(n => n === 'Your plan: see everything it includes on Your services.') && p.d.querySelector('p.note a[href="/services/?k=' + code + '"]').textContent === 'Your services', 'home: one line under the links leads to what is in their plan'); }
  p = await open('/index.html', '/', '?k=' + code, two(joe({ state: 'done', submitted_on: '2026-12-01' }), postsData));
  ok(p.d.querySelector('main > section').textContent.includes('Your next best step') && !p.text().includes('Start here') && p.text().includes('Business details approved Dec 1') && p.d.querySelectorAll('.need li').length === 1, 'home: after sign-off');
  p = await open('/index.html', '/', '?k=' + code, (u) => u.includes('view=home') ? res({ first_name: 'Ann', business_name: 'Ann Co', business: { state: 'preparing' }, posts: { available: false }, links: {} }) : res({ state: 'not_yet' }));
  ok(!p.err && p.text().includes('gathering information about Ann Co') && p.text().includes('Once your site is underway') && p.text().includes('Opens once your site is underway'), 'home: brand-new client before the site build');
  p = await open('/index.html', '/', '?k=' + code, (u) => u.includes('view=home') ? res(joe({ state: 'none' })) : res({}, 500));
  ok(!p.err && p.text().includes('here’s your marketing in one place') && p.text().includes('Once your site is underway'), 'home: still loads if the posts list fails');
  p = await open('/index.html', '/', '?k=' + code, (u) => u.includes('view=home') ? res({ locked: true, first_name: 'Joe', business_name: 'Sample Home Services', business: { state: 'todo' } }) : res({ state: 'locked' }));
  ok(!p.err && open.went === '/business/?k=' + code && p.text().includes('Complete your business setup') && !p.d.querySelector('nav') && !p.text().includes('project posts') && p.d.querySelector('a.btn').getAttribute('href') === '/business/?k=' + code, 'home: locked until onboarding is sent, and sends them there');
  // Resource hub: picks for this client first, topics to browse, and a search across everything.
  { const lib = { groups: [{ key: 'google', label: 'Google and reviews' }, { key: 'pricing', label: 'Pricing and estimates' }, { key: 'empty', label: 'Nothing in here' }],
      for_you: [{ id: 3, note: 'Helps with: FAQs' }, { id: 1, note: 'The best thing you can do after launch' }, { id: 999, note: 'gone' }],
      searches: [{ label: 'Getting more <i>reviews</i>', q: 'reviews' }, { label: 'Pricing your jobs', q: 'pricing' }, { label: 'Your newsletter', q: 'newsletter' }, { label: 'Same again', q: ' Reviews ' }, { label: '', q: 'faq' }, null,
                 { label: 'Hourly rate', q: 'hourly' }, { label: 'Calculators', q: 'calculator' }, { label: 'FAQs', q: 'faq' }, { label: 'Episodes', q: 'episode' }, { label: 'Asking customers', q: 'ask' }, { label: 'Prices', q: 'prices' }, { label: 'Fast', q: 'fast' }, { label: 'Building', q: 'build' }],
      items: [{ id: 1, title: 'How To Build Google <b>Reviews</b>', url: 'https://handymanmarketingpros.com/get-reviews/', type: 'article', about: 'Ask every happy customer.', find: 'ask every happy customer. then follow up. reviews google business profile reputation', groups: ['google'] },
              { id: 2, title: 'Handyman Pricing Calculator', url: 'https://handymanmarketingpros.com/resources/pricing-calculator/', type: 'tool', about: 'Work out your hourly rate.', groups: ['pricing'] },
              { id: 3, title: 'How to Quickly Create FAQs', url: 'https://handymanmarketingpros.com/create-faqs-for-website-and-ai/', type: 'guide', about: 'A fast way to write FAQs.', groups: [] },
              { id: 4, title: 'Bad link', url: 'javascript:alert(1)', type: 'article', about: '', groups: ['google'] },
              { id: 5, title: 'handyman pricing calculator', url: 'https://handymanmarketingpros.com/dupe/', type: 'tool', about: 'Same piece listed twice.', groups: ['pricing'] }]
        .concat(Array.from({ length: 9 }, (_, i) => ({ id: 100 + i, title: 'Episode ' + (i + 1) + ': pricing your jobs', url: 'https://www.youtube.com/watch?v=x' + i, type: 'podcast', about: 'A handyman on how he prices.', groups: ['pricing'] }))) };
    const three = (u) => u.includes('view=home') ? res(joe({ state: 'none' })) : u.includes('view=resources') ? res(lib) : res(postsData);
    p = await open('/index.html', '/', '?k=' + code, three);
    const hub = p.d.getElementById('hub'), cards = () => Array.from(hub.querySelectorAll('.tiles.res li')), chip = (label) => Array.from(hub.querySelectorAll('.hub-chip')).find(b => b.textContent === label);
    const type = (v) => { const box = p.d.getElementById('hub-q'); box.value = v; box.dispatchEvent(new p.w.Event('input', { bubbles: true })); };
    ok(!p.err && Array.from(hub.querySelectorAll('.hub-chip')).map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join('|') === 'Recommended for you*|Google and reviews|Pricing and estimates|All resources', 'hub: topics to browse, starting on the picks for this client; an empty topic is left out' + (p.err ? ' ' + p.err.stack : ''));
    ok(cards().length === 2 && cards()[0].textContent === 'GuideHow to Quickly Create FAQsHelps with: FAQs' && cards()[1].querySelector('a').getAttribute('href') === 'https://handymanmarketingpros.com/get-reviews/' && cards()[1].querySelector('a').getAttribute('rel') === 'noopener noreferrer' && !hub.querySelector('.res b'), 'hub: the picks say why they were picked, titles as text, missing ones skipped: ' + cards().map(c => c.textContent).join(' / '));
    { const chipsRow = hub.querySelector('.hub-chips'), browse = hub.querySelector('.hub-browse'), picked = hub.querySelector('.hub-mode .label');
      ok(chipsRow.hidden && !picked.hidden && picked.textContent === 'Picked for you' && browse.textContent === 'Browse by topic' && browse.getAttribute('aria-expanded') === 'false', 'hub: the picks come first; the topic buttons wait behind Browse by topic');
      browse.click();
      ok(!chipsRow.hidden && picked.hidden && browse.textContent === 'Hide topics' && browse.getAttribute('aria-expanded') === 'true' && cards().length === 2, 'hub: Browse by topic shows the topic buttons');
      browse.click();
      ok(chipsRow.hidden && !picked.hidden && cards().length === 2, 'hub: Hide topics goes back to the picks');
      browse.click(); }
    chip('Pricing and estimates').click();
    ok(cards().length === 6 && cards()[0].textContent.startsWith('ToolHandyman Pricing Calculator') && hub.querySelector('.hub-foot').textContent.startsWith('Showing 6 of 10') && chip('Pricing and estimates').getAttribute('aria-pressed') === 'true', 'hub: a topic shows its first six, with the duplicate listed once: ' + hub.querySelector('.hub-foot').textContent);
    hub.querySelector('.hub-foot button').click();
    ok(cards().length === 10 && !hub.querySelector('.hub-foot button') && hub.querySelector('.hub-foot').textContent === 'Showing 10 of 10', 'hub: Show more reveals the rest');
    chip('All resources').click();
    ok(hub.querySelector('.hub-foot').textContent.startsWith('Showing 6 of 12') && !cards().some(c => c.textContent.includes('Bad link')), 'hub: everything is browsable, unsafe links never listed');
    type('google reviews');
    ok(cards().length === 1 && cards()[0].querySelector('a').textContent === 'How To Build Google <b>Reviews</b>' && !hub.querySelector('.hub-chip[aria-pressed="true"]'), 'hub: search looks across everything, whatever topic was open');
    type('zzzz');
    ok(cards().length === 0 && hub.querySelector('.hub-foot .note').textContent.includes('Nothing matches “zzzz”') && hub.querySelector('.hub-foot a').getAttribute('href') === 'mailto:support@handymanmarketingpros.com', 'hub: no match says so and offers help');
    chip('Recommended for you').click();
    ok(cards().length === 2 && p.d.getElementById('hub-q').value === '', 'hub: picking a topic clears the search');
    // Suggested searches: what clients ask us most, offered under the search box.
    const asks = () => Array.from(hub.querySelectorAll('.hub-ask')), ask = (label) => asks().find(b => b.textContent === label);
    ok(asks().map(b => b.textContent).join('|') === 'Getting more <i>reviews</i>|Pricing your jobs|Hourly rate|Calculators|FAQs|Episodes|Asking customers|Prices|More ideas' && !hub.querySelector('.hub-ask i') && hub.querySelector('.hub-asks p').textContent === 'Common questions from handyman business owners', 'hub: suggested searches as text, eight at first; one that finds nothing, a repeat and a blank are left out: ' + asks().map(b => b.textContent).join('|'));
    ok(hub.querySelector('.hub-asks').compareDocumentPosition(hub.querySelector('.hub-chips')) & 4, 'hub: suggestions sit above the topics');
    ask('Pricing your jobs').click();
    ok(p.d.getElementById('hub-q').value === 'pricing' && cards().length === 6 && cards()[0].textContent.startsWith('ToolHandyman Pricing Calculator') && hub.querySelector('.hub-foot').textContent.startsWith('Showing 6 of 10') && ask('Pricing your jobs').getAttribute('aria-pressed') === 'true' && ask('Calculators').getAttribute('aria-pressed') === 'false' && !hub.querySelector('.hub-chip[aria-pressed="true"]') && !hub.querySelector('.hub-for').hidden && hub.querySelector('.hub-for').textContent === '10 results for “pricing”', 'hub: tapping a suggestion fills the search box and shows what it finds: ' + hub.querySelector('.hub-for').textContent);
    ask('More ideas').click();
    ok(asks().map(b => b.textContent).slice(8).join('|') === 'Fast|Building' && !ask('More ideas') && ask('Pricing your jobs').getAttribute('aria-pressed') === 'true', 'hub: More ideas shows the rest: ' + asks().map(b => b.textContent).slice(8).join('|'));
    type('follow up');
    ok(cards().length === 1 && cards()[0].querySelector('a').getAttribute('href') === 'https://handymanmarketingpros.com/get-reviews/' && !hub.querySelector('.hub-ask[aria-pressed="true"]'), 'hub: search also reads the full summary and topic words the card does not show');
    type('eview');
    ok(cards().length === 0 && hub.querySelector('.hub-for').hidden && hub.querySelector('.hub-foot .note').textContent.includes('or one of the topics above'), 'hub: a word is matched from its start, not its middle, and no match points at the ideas');
    type('pric');
    ok(cards().length === 6 && cards()[0].textContent.startsWith('ToolHandyman Pricing Calculator') && hub.querySelector('.hub-foot').textContent.startsWith('Showing 6 of 10'), 'hub: results appear while a word is still being typed');
    type('prices');
    ok(cards().length === 6 && cards()[0].textContent.startsWith('PodcastEpisode') && ask('Prices').getAttribute('aria-pressed') === 'true', 'hub: a typed search that equals a suggestion marks it: ' + (cards()[0] && cards()[0].textContent));
    type('Reviews!');
    ok(cards().length === 1 && ask('Getting more <i>reviews</i>').getAttribute('aria-pressed') === 'true', 'hub: capitals and punctuation do not matter');
    chip('All resources').click();
    ok(!hub.querySelector('.hub-ask[aria-pressed="true"]') && p.d.getElementById('hub-q').value === '' && hub.querySelector('.hub-for').hidden, 'hub: picking a topic un-marks the suggestion and drops the results line');
    { const noAsk = Object.assign({}, lib); delete noAsk.searches;
      const q = await open('/index.html', '/', '?k=' + code, (u) => u.includes('view=home') ? res(joe({ state: 'none' })) : u.includes('view=resources') ? res(noAsk) : res(postsData));
      ok(!q.err && !q.d.querySelector('.hub-asks') && q.d.querySelectorAll('#hub .tiles.res li').length === 2, 'hub: with no suggestions the hub looks as before'); }
    { const noPicks = Object.assign({}, lib, { for_you: [] });
      const q = await open('/index.html', '/', '?k=' + code, (u) => u.includes('view=home') ? res(joe({ state: 'none' })) : u.includes('view=resources') ? res(noPicks) : res(postsData));
      ok(!q.err && !q.d.querySelector('.hub-chips').hidden && q.d.querySelector('.hub-browse').hidden && q.d.querySelector('.hub-mode .label').hidden && q.d.querySelector('.hub-chip[aria-pressed="true"]').textContent === 'Google and reviews', 'hub: with no picks, the topics are the way in and show straight away'); }
    p = await open('/index.html', '/', '?k=' + code, (u) => u.includes('view=home') ? res(joe({ state: 'none' })) : u.includes('view=resources') ? res({}, 500) : res(postsData));
    ok(!p.err && p.text().includes('3 scheduled, 1 being written, 1 published') && p.d.querySelector('#hub .note').textContent.includes('couldn’t load the resources') && p.d.querySelector('.hub-search').style.display === 'none', 'hub: if the resources fail to load, the rest of Home is unaffected'); }

  // Clients with email marketing set up get their newsletter hub and a "send a review request" page.
  p = await open('/index.html', '/', '?k=' + code, two(Object.assign(joe({ state: 'none' }), { pro: true, links: { review: 'https://g.page/r/abc/review', page_request: 'https://handymanmarketingpros.com/page-request/', newsletter_hub: 'https://marketing.samplehandyman.com/', review_request: 'https://marketing.samplehandyman.com/review-request' } }), postsData));
  { const tiles = Array.from(p.d.querySelectorAll('.tiles li')), names = tiles.map(li => li.querySelector('h3').textContent).join('|');
    const send = tiles[1].querySelector('a.btn'), hub = tiles[2].querySelector('a.btn');
    ok(!p.err && names === 'Send a project post|Ask for a review|Your monthly newsletter|Add a service or city page', 'home: a client with a marketing hub gets a newsletter tile: ' + names + (p.err ? ' ' + p.err.stack : ''));
    ok(send && send.textContent === 'Send a review request' && !/automation/i.test(tiles[1].textContent) && send.getAttribute('href') === 'https://marketing.samplehandyman.com/review-request' && send.getAttribute('rel') === 'noopener noreferrer' && tiles[1].querySelector('button').textContent === 'Copy review link' && tiles[1].textContent.includes('we’ll send them a review request for you'), 'home: the review tile can send the request for them, and still has the link to copy');
    ok(hub && hub.textContent === 'Open newsletter hub' && hub.getAttribute('href') === 'https://marketing.samplehandyman.com/' && hub.getAttribute('target') === '_blank', 'home: the newsletter tile opens their hub'); }
  p = await open('/index.html', '/', '?k=' + code, two(Object.assign(joe({ state: 'none' }), { pro: true, links: { newsletter_hub: 'javascript:alert(1)', review_request: 'http://marketing.example.com/review-request' } }), postsData));
  ok(!p.err && p.d.querySelectorAll('.tiles li').length === 3 && !Array.from(p.d.querySelectorAll('.tiles a')).some(a => /\/\/marketing\.|javascript/.test(a.getAttribute('href'))), 'home: hub links that are not plain https are never shown');

  p = await open('/results/index.html', '/results/', '?k=' + code, () => res({ locked: true, first_name: 'Joe', business: { state: 'todo' } }));
  ok(!p.err && open.went === '/business/?k=' + code && p.text().includes('Complete your business setup') && !p.d.querySelector('nav'), 'results: locked until onboarding is sent');
  p = await open('/index.html', '/', '', () => res({}));
  ok(p.calls.length === 0 && p.text().includes('This link isn’t working') && !p.d.querySelector('nav'), 'home: no code, no request, no menu');
  p = await open('/index.html', '/', '?k=' + code, () => res({ error: 'not_found' }, 404));
  ok(p.text().includes('This link isn’t working'), 'home: unknown code');
  p = await open('/index.html', '/', '?k=' + code, () => res({}, 500));
  ok(p.text().includes('We couldn’t load your page') && p.d.querySelector('button.btn'), 'home: server error offers a retry');

  const today = new Date(), iso = d => d.toISOString().slice(0, 10);
  const recent = iso(new Date(today.getTime() - 20 * 864e5)), longAgo = iso(new Date(today.getTime() - 700 * 864e5));
  p = await open('/results/index.html', '/results/', '?k=' + code, () => res(Object.assign(joe({ state: 'done', submitted_on: recent }), { client_since: recent })));
  ok(!p.err && p.text().includes('We’re building your marketing foundation.') && p.text().includes('SEO takes time') && p.d.querySelector('nav [aria-current="page"]').textContent === 'Results', 'results: new client sees what to expect' + (p.err ? ' ' + p.err.stack : ''));
  ok(p.d.querySelectorAll('.tiles li').length === 5 && p.d.querySelectorAll('.what-rows li').length === 3 && p.text().includes('Getting more spam calls?') && p.text().includes('Need leads right away?'), 'results: the mockup sections are present');
  ok(Array.from(p.d.querySelectorAll('.tiles a')).map(a => a.textContent).join('|') === 'Send a project post|See what it includes|See the plans' && Array.from(p.d.querySelectorAll('.tiles.cards')[1].querySelectorAll('a')).every(a => a.getAttribute('href') === '/services/?k=' + code + '#more') && p.text().includes('See what each one includes, and what it costs, on the Your services page.'), 'results: working links where we have them, and the services they do not have lead to Your services');
  p = await open('/results/index.html', '/results/', '?k=' + code, () => res({ first_name: 'Sam', business_name: 'Dynamic', client_since: longAgo, business: { state: 'none' },
    posts: { available: true, counts: { sent: 30, published: 23, scheduled: 7 }, client: {}, links: { send_project: 'https://handymanmarketingpros.com/upload' } }, links: {} }));
  ok(p.text().includes('Your results will appear here.') && !p.text().includes('building your marketing foundation') && !p.text().includes('SEO typically takes several months') && p.text().includes('You’ve submitted 30 so far.'), 'results: a long-standing client is not told their site is new');
  ok(!p.text().includes('monthly report we email you'), 'results: no mention of the monthly report for a client who does not get one');
  p = await open('/results/index.html', '/results/', '?k=' + code, () => res({ first_name: 'Sam', business_name: 'Dynamic', client_since: longAgo, monthly_report: true, business: { state: 'none' }, posts: { available: false }, links: {} }));
  ok(!p.err && p.text().includes('Until then, your numbers are in the monthly report we email you.'), 'results: clients who get the monthly report are pointed to it');
  p = await open('/results/index.html', '/results/', '', () => res({}));
  ok(p.text().includes('This link isn’t working'), 'results: needs a code');

  // ---- Results with numbers: 12-month graphs, never one month's number on its own. Visits from search lead,
  //      all visits sit beside them, then a graph for each Google profile measure.
  { const nums = JSON.parse(fs.readFileSync(repo + '/tests/data/results.json', 'utf8'));
    const copy = () => JSON.parse(JSON.stringify(nums));
    const sam = { first_name: 'Sam', business_name: 'Dynamic <b>Co</b>', client_since: longAgo, monthly_report: true, business: { state: 'none' }, posts: { available: false }, links: {} };
    const both = (home, results, status) => (u) => u.includes('view=home') ? res(home) : res(results, status || 200);
    const charts = (pg) => Array.from(pg.d.querySelectorAll('.chart'));
    const titles = (pg) => charts(pg).map(c => c.getAttribute('aria-label').split(',')[0]).join('|');
    const main = (pg) => pg.d.querySelector('.chart');
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, copy()));
    ok(!p.err && p.calls.length === 3 && p.calls.every(u => u.endsWith('k=' + code)) && ['home', 'results', 'reviews'].every(v => p.calls.filter(u => u.includes('view=' + v + '&')).length === 1), 'results: asks for the page, the numbers and the reviews, each once' + (p.err ? ' ' + p.err.stack : ''));
    ok(p.d.querySelectorAll('h1').length === 1 && p.d.querySelector('h1').textContent === 'Your numbers, month by month.' && !p.text().includes('We’re building this page now') && !p.text().includes('monthly report we email you'), 'results: with numbers, the page leads with them');
    ok(titles(p) === 'Website visits from search|All visits to your website|Times your profile was seen|Calls started from your profile|Clicks to your website|New reviews each month|Total reviews over time', 'results: a graph for visits from search, all visits, each Google profile measure and their reviews: ' + titles(p));
    ok(charts(p).every(c => c.getAttribute('tabindex') === '0' && c.getAttribute('role') === 'group' && c.querySelector('svg[aria-hidden="true"] path[fill="none"], svg[aria-hidden="true"] path.bar')) && main(p).querySelector('path[stroke="#007CC2"]') && charts(p)[1].querySelector('path[stroke="#0E9F7E"]') && !p.d.querySelector('.chart path[stroke="#8A959E"]') && charts(p)[2].querySelector('path[stroke="#007CC2"]'), 'results: every graph is described for screen readers; all visits has its own graph in colour, and nothing is drawn in grey');
    // No month is singled out as a big number: not in a headline, not in a tile, not on the line.
    const visible = () => p.text().replace(/See the numbers.*?(?=We add each new month|Three things)/g, '');
    ok(!p.d.querySelector('.fig-num, .stat-num, .stat') && !/\bin November\b/.test(p.text()) && !Array.from(p.d.querySelectorAll('.chart svg text')).some(x => ['148', '910', '690', '22', '41'].includes(x.textContent)) && !/\b(148|910|690)\b/.test(visible()), 'results: no single month is shown as a number on its own');
    ok(main(p).previousElementSibling.matches('p.verdict.up') && main(p).previousElementSibling.textContent === '2.2x the same period last year' && main(p).nextElementSibling.textContent === 'Sep to Nov: 440 visits from search. Same period last year: 200.' && !p.text().includes('(200)'), 'results: the verdict on the latest 3 months sits above the graph as a badge, and the two numbers behind it sit under the graph');
    const labels = Array.from(main(p).querySelectorAll('svg text')).map(x => x.textContent);
    ok(['0', '50', '100', '150', '200', 'Dec', '2025', 'Jan', '2026', 'Sep', 'Nov'].every(x => labels.includes(x)) && labels.filter(x => x === '2026').length === 1, 'results: round axis steps, every month we have, the year under the first month of each year');
    const small = Array.from(charts(p)[3].querySelectorAll('svg text')).map(x => x.textContent);
    ok(['0', '20', '40', 'Nov', '2026'].every(x => small.includes(x)) && !small.includes('10') && small.filter(x => /^[A-Z][a-z]{2}$/.test(x)).length < 8, 'results: a small graph has fewer axis steps and month names: ' + small.join(' '));
    const tables = Array.from(p.d.querySelectorAll('details.nums table'));
    ok(tables.length === 3 && tables[0].querySelectorAll('tbody tr').length === 15 && tables[0].querySelector('thead').textContent === 'MonthFrom searchAll visits' && tables[0].querySelector('tbody tr:last-child').textContent === 'Nov 2026148910' && tables[0].querySelector('tbody tr').textContent === 'Sep 202560210' && p.d.getElementById('website').textContent.includes('Showing September 2025 to November 2026.'), 'results: every number in the graphs is also in a table: ' + tables[0].querySelector('tbody tr:last-child').textContent);
    ok(p.d.querySelectorAll('#website .chart').length === 2 && !p.d.querySelector('.col-2 .chart') && p.text().includes('which is why visits from search are how we judge SEO progress.') && p.d.querySelector('#website h2 + p').textContent.startsWith('People who searched on Google or another search engine'), 'results: all visits sit in the same section, with what "from search" means and why it is the headline');
    ok(p.d.querySelector('#website .do').textContent.startsWith('Want more website traffic?What you can do: Send us project posts regularly') && p.d.querySelector('#website .do .ask').textContent === 'Want more website traffic?' && p.d.querySelector('#google-profile .do').textContent.startsWith('Want more calls from your Google profile?What you can do: ') && p.d.querySelector('#google-profile h2 + p').textContent.includes('where most calls start'), 'results: each section says what the client can do about its numbers, and the Google profile says why it matters');
    const tiles = Array.from(p.d.querySelectorAll('#google-profile .tiles.stats li'));
    ok(tiles.map(li => li.querySelector('h3').textContent).join('|') === 'Times your profile was seen|Calls started from your profile|Clicks to your website' && tiles.every(li => li.querySelector('.chart svg')) && !p.d.querySelector('#google-profile .tiles.stats.two') && !/directions/i.test(p.text()), 'results: a graph for each Google profile measure, and nothing about requests for directions');
    ok(tiles.every(li => li.querySelector('h3 + p.verdict.up + .chart')) && tiles[0].querySelector('.verdict').textContent === 'Up 70% year over year' && tiles[0].lastElementChild.textContent === 'Sep to Nov: 2,110 views. Same period last year: 1,240.' && tables[1].querySelector('thead').textContent === 'MonthTimes seenCalls startedWebsite clicks' && tables[1].querySelector('tbody tr:last-child').textContent === 'Nov 20266902241', 'results: profile numbers compared and tabled');
    ok(!p.d.querySelector('.what-rows') && !p.text().includes('Still to come') && !/[Cc]oming soon/.test(p.d.querySelector('main').textContent.replace('Adding photos here is coming soon', '').replace('Your review link is coming soon', '')) && p.d.querySelectorAll('.tips .card').length === 2 && p.d.querySelectorAll('.tiles.cards li').length === 5, 'results: with everything connected nothing says coming soon, and the two tips stay');
    ok(p.d.querySelector('.brand').textContent === 'Dynamic <b>Co</b>' && !p.d.querySelector('#app b'), 'results: names shown as text');
    ok(p.d.querySelector('main > #help') && p.d.querySelector('#help a.btn').getAttribute('href').startsWith('mailto:support@handymanmarketingpros.com?subject=Question%20from%20Dynamic') && p.d.querySelector('nav a.nav-help').getAttribute('href') === '#help' && !p.d.querySelector('.foot .lead'), 'results: the same clear way to reach the team as on every page');

    // Google profile coaching goes by what the client already does.
    { const card = async (habits, recent) => {
        const n = copy(); n.reviews = Object.assign({}, n.reviews, { last_13_weeks: recent });
        const g = await open('/results/index.html', '/results/', '?k=' + code, both(Object.assign({}, sam, { habits: habits }), n));
        return g.d.querySelector('#google-profile .do').textContent; };
      const all = await card({ posts: true, replies: true }, 11);
      ok(all.startsWith('Keep up the good work!') && !all.includes('What you can do'), 'results: a client doing all three is told to keep it up: ' + all);
      const some = await card({ posts: true, replies: false }, 11);
      ok(some.includes('What you can do: Reply to your reviews. ') && !some.includes('project posts') && !some.includes('ask every customer'), 'results: a client doing some is asked only for the rest: ' + some);
      ok((await card(undefined, 0)).includes('New reviews, replies to your reviews and regular project posts'), 'results: with nothing known, all three are listed'); }

    // More we can do for you: only the services they do not have, each with one way to ask, and no prices.
    { const offers = (pg) => Array.from(pg.d.querySelectorAll('.tiles.cards h3')).map(h => h.textContent).slice(3).join('|');
      ok(offers(p) === 'AI Receptionist|A higher plan' && !/\$\d/.test(p.d.querySelectorAll('.tiles.cards')[1].textContent), 'results: a client without the receptionist or a higher plan is told about both, with no prices');
      { const next = Array.from(p.d.querySelectorAll('.do p.next'));
        ok(next.length === 1 && p.d.querySelectorAll('#website .do').length === 1 && next[0].closest('#website') && !p.d.querySelector('#google-profile .do p.next') && next[0].querySelector('.ask').textContent === 'Already sending four project posts a month and getting five-star reviews every week?' && next[0].textContent.includes('That’s the next step, and it’s what a higher plan does') && next[0].querySelector('a').textContent === 'See the plans' && next[0].querySelector('a').getAttribute('href') === '/services/?k=' + code + '#more', 'results: the go-deeper step shows once, under website visits; with no plan name from the server it says a higher plan and leads to Your services');
        // the plan's name comes from the server, so a rename in the plans table reaches this line by itself
        let named = await open('/results/index.html', '/results/', '?k=' + code, both(Object.assign({}, sam, { pro_plan: 'Pro plan' }), copy()));
        ok(named.d.querySelector('.do p.next').textContent.includes('it’s what our Pro plan does') && named.d.querySelector('.do p.next a').textContent === 'See what’s in the Pro plan', 'results: a client who is not on that plan is told the Pro plan is the next step, by the name the server gives');
        named = await open('/results/index.html', '/results/', '?k=' + code, both(Object.assign({}, sam, { pro_plan: ' Growth ' }), copy()));
        ok(named.d.querySelector('.do p.next').textContent.includes('it’s what our Growth plan does') && named.d.querySelector('.do p.next a').textContent === 'See what’s in the Growth plan' && !named.text().includes('Pro plan'), 'results: after a rename the new name is used everywhere on the page, and reads as a plan'); }
      let q = await open('/results/index.html', '/results/', '?k=' + code, both(Object.assign({}, sam, { pro: true }), copy()));
      ok(Array.from(q.d.querySelectorAll('.do p.next a')).every(a => a.textContent === 'Send us your list' && a.getAttribute('href').startsWith('mailto:')), 'results: a Pro client with no page request link from the server can still email their list');
      q = await open('/results/index.html', '/results/', '?k=' + code, both(Object.assign({}, sam, { pro: true, links: { page_request: 'https://handymanmarketingpros.com/page-request/' } }), copy()));
      { const next = Array.from(q.d.querySelectorAll('.do p.next'));
        ok(next.length === 1 && next[0].textContent.includes('Your plan includes city and service pages: request a page for each city and service you want more work in') && next[0].querySelector('a').textContent === 'Request a page' && next[0].querySelector('a').getAttribute('href') === 'https://handymanmarketingpros.com/page-request/' && !/Pro plan|higher plan/.test(next[0].textContent), 'results: a client whose plan includes pages is sent to the page request form, without naming a plan they may not be on'); }
      ok(!q.err && offers(q) === 'AI Receptionist' && q.d.querySelectorAll('.tiles.cards')[1].querySelector('a').getAttribute('href') === '/services/?k=' + code + '#more' && q.d.querySelectorAll('.tiles.cards')[1].querySelector('a').textContent === 'See what it includes', 'results: a client on a higher plan is only told about the receptionist, with one link to what it includes');
      q = await open('/results/index.html', '/results/', '?k=' + code, both(Object.assign({}, sam, { pro: true }), Object.assign(copy(), { receptionist: JSON.parse(fs.readFileSync(repo + '/tests/data/receptionist.json', 'utf8')) })));
      ok(!q.err && offers(q) === '' && !q.text().includes('More we can do for you'), 'results: a client who has everything is not offered more'); }

    // A client of two years or more: the graph starts when they did, and a flat line is explained.
    { const long = copy(); long.website.months = [];
      for (let i = 0; i < 30; i++) { const d = new Date(Date.UTC(2024, 5 + i, 1)); long.website.months.push({ month: d.toISOString().slice(0, 7), organic: 150, total: 600 }); }
      let q = await open('/results/index.html', '/results/', '?k=' + code, both(sam, long));
      const web = q.d.getElementById('website'), texts = Array.from(web.querySelector('.chart').querySelectorAll('svg text')).map(x => x.textContent);
      ok(!q.err && web.querySelectorAll('.nums tbody tr').length === 30 && web.textContent.includes('Showing June 2024 to November 2026.') && ['Jun 2024', '2025', '2026'].every(x => texts.includes(x)) && !texts.includes('Nov'), 'results: a long-standing client sees every month since they started, labelled by year: ' + texts.join(' '));
      ok(web.querySelector('.verdict.same') && web.textContent.includes('A line that has levelled off isn’t a bad sign once you’ve been with us a while.') && web.textContent.includes('new service and city pages'), 'results: a flat line is explained, with where the next gains come from');
      ok(!p.d.getElementById('website').textContent.includes('levelled off'), 'results: a client whose line is climbing is not told about levelling off'); }

    // Google reviews: new ones each month, and the total over the years. Counts only: never a reviewer's name or words.
    { const rv = p.d.getElementById('reviews'), rc = Array.from(rv.querySelectorAll('.chart'));
      ok(rv.querySelector('h2').textContent === 'Your Google reviews' && rv.querySelector('p.strong').textContent === '4.9 stars from 102 Google reviews.' && rc.length === 2 && Array.from(rv.querySelectorAll('h3')).map(h => h.textContent).join('|') === 'New reviews each month|Total reviews over time', 'results: reviews get their own section with two graphs: ' + rv.querySelector('p.strong').textContent);
      ok(rv.querySelector('h3 + p.verdict.up').textContent === 'Up from 4 to 8' && rv.textContent.includes('Sep to Nov: 8 new reviews. Same period last year: 4.') && rv.textContent.includes('Nov 2025: 76 reviews. Nov 2026: 101.'), 'results: reviews are compared with a year ago in plain words');
      const years = Array.from(rc[1].querySelectorAll('svg text')).map(t => t.textContent);
      ok(['2022', '2024', '2026'].every(y => years.includes(y)) && !years.some(t => /^[A-Z][a-z]{2}$/.test(t)) && rc[1].querySelector('path[stroke="#007CC2"]'), 'results: the long-term reviews graph is labelled by year: ' + years.join(' '));
      ok(tables[2].querySelector('thead').textContent === 'MonthNew reviewsTotal reviews' && tables[2].querySelector('tbody tr:last-child').textContent === 'Nov 20261101' && tables[2].querySelectorAll('tbody tr').length === 15, 'results: review numbers are tabled too: ' + tables[2].querySelector('tbody tr:last-child').textContent);
      rc[0].dispatchEvent(new p.w.Event('focus'));
      const one = rc[0].querySelector('.tip').textContent; rc[0].dispatchEvent(new p.w.Event('blur'));
      rc[1].dispatchEvent(new p.w.Event('focus'));
      ok(one === '1 new reviewNovember 2026' && rc[1].querySelector('.tip').textContent === '101 total reviewsNovember 2026', 'results: a single review is "1 new review", and the long graph reads out any month: ' + one);
      rc[1].dispatchEvent(new p.w.Event('blur'));

      let v = copy(); v.reviews.available = false;
      let q = await open('/results/index.html', '/results/', '?k=' + code, both(sam, v));
      ok(!q.err && !q.d.getElementById('reviews') && q.d.querySelector('.what-rows').textContent.startsWith('Your reviews') && titles(q).endsWith('Clicks to your website'), 'results: without their full review list, reviews keep their coming-soon row');
      v = copy(); delete v.reviews;
      q = await open('/results/index.html', '/results/', '?k=' + code, both(sam, v));
      ok(!q.err && !q.d.getElementById('reviews') && q.d.querySelector('.chart'), 'results: an answer with no reviews part still shows the rest');
      v = copy(); v.website.available = false; v.google_profile.available = false;
      q = await open('/results/index.html', '/results/', '?k=' + code, both(sam, v));
      ok(!q.err && q.d.getElementById('reviews') && titles(q) === 'New reviews each month|Total reviews over time' && q.d.querySelector('h1').textContent === 'Your numbers, month by month.' && q.d.querySelectorAll('.what-rows li').length === 2, 'results: reviews alone are enough to show numbers');
      v = copy(); v.reviews.rating = '<b>5</b>'; v.reviews.count = '<img src=x onerror=alert(1)>'; v.reviews.history = [{ month: '2026-11', total: '<i>9</i>' }, null, 'x'];
      q = await open('/results/index.html', '/results/', '?k=' + code, both(sam, v));
      ok(!q.err && !q.d.querySelector('#app img, #app b, #app i:not([style])') && !q.d.querySelector('#reviews p.strong') && q.d.querySelectorAll('#reviews .chart').length === 1 && !q.d.getElementById('reviews').textContent.includes('stars'), 'results: a rating, count or history that is not plain numbers is left out');
      v = copy(); v.reviews.rating = 5; v.reviews.count = 1; v.reviews.history = v.reviews.history.slice(-8);
      q = await open('/results/index.html', '/results/', '?k=' + code, both(sam, v));
      ok(!q.err && q.d.querySelector('#reviews p.strong').textContent === '5.0 stars from 1 Google review.' && q.d.querySelectorAll('#reviews .chart').length === 2 && !/\d{4}: \d+ reviews?\. /.test(q.d.getElementById('reviews').textContent), 'results: under a year of review history, no year-ago line is made up');
    }

    // New reviews are bars, one a month; the running total stays a line. And a word on how the last three months went.
    { let q = await open('/results/index.html', '/results/', '?k=' + code, both(sam, copy()));
      const rc = q.d.querySelectorAll('#reviews .chart'), months = copy().reviews.months;
      ok(!q.err && rc[0].querySelectorAll('svg path.bar').length === months.filter(m => m.new > 0).length && rc[0].querySelectorAll('svg path').length === rc[0].querySelectorAll('svg path.bar').length && !rc[1].querySelector('svg path.bar') && rc[1].querySelectorAll('svg path').length === 2, 'results: new reviews each month are bars, and all reviews over time is still a line: ' + rc[0].querySelectorAll('svg path.bar').length);
      rc[0].dispatchEvent(new q.w.Event('focus'));
      const tipNow = () => rc[0].querySelector('.tip').textContent;
      ok(tipNow() === months[months.length - 1].new + ' new reviews' + 'November 2026' || tipNow() === months[months.length - 1].new + ' new review' + 'November 2026', 'results: the bars read out a month like the lines do: ' + tipNow());
      ok(!q.d.querySelector('#reviews .pace'), 'results: with no count for the last three months, nothing is said about pace');
      const pace = async (n, links) => { const v = copy(); v.reviews.last_13_weeks = n; const who = JSON.parse(JSON.stringify(sam)); if (links !== undefined) { who.links = links; } return open('/results/index.html', '/results/', '?k=' + code, both(who, v)); };
      q = await pace(0, { review: 'https://g.page/r/abc/review' });
      let note = q.d.querySelector('#reviews .note.pace');
      ok(!q.err && note && note.classList.contains('nudge') && note.querySelector('strong').textContent === 'No new reviews in the last three months.' && note.textContent.includes('make it easy with your review link') && note.querySelector('button').textContent === 'Copy review link' && note.previousElementSibling.classList.contains('strong'), 'results: three months with no new review gets a nudge and the review link');
      q = await pace(0, {});
      note = q.d.querySelector('#reviews .note.pace');
      ok(!q.err && note && !note.querySelector('button, a') && note.textContent.endsWith('Ask customers for a review at the end of each job.'), 'results: the nudge without a review link still makes sense');
      q = await pace(13);
      note = q.d.querySelector('#reviews .note.pace');
      ok(!q.err && note && note.classList.contains('good') && note.textContent === 'Keep up the great work! 13 new reviews in the last three months, an average of at least one a week.', 'results: a review a week gets a well done: ' + (note && note.textContent));
      for (const n of [1, 12, -3, '0', null, '<b>0</b>']) {
        q = await pace(n);
        ok(!q.err && !q.d.querySelector('#reviews .pace') && !q.d.querySelector('#app b'), 'results: ' + JSON.stringify(n) + ' in the last three months says nothing about pace');
      }
    }

    // The AI Receptionist: leads a month, every call by kind, the calls outside business hours, what callers ask
    // for, and the recent leads. Only for clients who have a receptionist; their months start with their first call.
    { const recData = JSON.parse(fs.readFileSync(repo + '/tests/data/receptionist.json', 'utf8'));
      const callData = JSON.parse(fs.readFileSync(repo + '/tests/data/calls.json', 'utf8'));
      const ccopy = () => JSON.parse(JSON.stringify(callData));
      const withRec = (change) => { const v = copy(); v.receptionist = JSON.parse(JSON.stringify(recData)); if (change) { change(v.receptionist); } return v; };
      const four = (results, calls, status) => (u) => u.includes('view=home') ? res(sam) : u.includes('view=calls') ? (calls === 'offline' ? Promise.reject(new Error('offline')) : res(calls, status || 200)) : u.includes('view=reviews') ? res({ state: 'none' }) : res(results);
      let q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(), ccopy()));
      const sec = () => q.d.getElementById('receptionist'), cmore = () => q.d.getElementById('calls-more');
      ok(!q.err && q.calls.length === 4 && q.calls.filter(u => u.includes('view=calls&')).length === 1 && sec() && sec().previousElementSibling.id === 'reviews-more' && sec().nextElementSibling === cmore(), 'results: a client with a receptionist gets that section after their reviews, and their leads are asked for once' + (q.err ? ' ' + q.err.stack : ''));
      ok(sec().querySelector('h2').textContent === 'Your AI Receptionist' && sec().querySelector('p.strong').textContent === 'Since July 2026: 82 leads from 265 calls answered.', 'results: the receptionist section opens with leads and calls since their first month: ' + sec().querySelector('p.strong').textContent);
      const rc = () => Array.from(sec().querySelectorAll('.chart'));
      ok(rc().map(c => c.getAttribute('aria-label').split(',')[0]).join('|') === 'Leads captured each month|Calls answered by type|Calls after hours' && rc()[0].querySelectorAll('path.bar').length === 5 && rc()[2].querySelectorAll('path.bar').length === 5 && Array.from(rc()[0].querySelectorAll('svg text')).filter(t => /^[A-Z][a-z]{2}$/.test(t.textContent)).map(t => t.textContent).join(' ') === 'Jul Aug Sep Oct Nov', 'results: leads and after-hours calls are bars, for the months since their first call only');
      const stack = rc()[1];
      ok(stack.querySelectorAll('g.stack').length === 5 && stack.querySelectorAll('rect.band').length === 20 && Array.from(stack.querySelectorAll('g.stack')[4].querySelectorAll('rect.band')).map(b => b.getAttribute('fill')).join(' ') === '#007CC2 #0E9F7E #C97A10 #7D8892', 'results: calls answered is one bar a month split by kind, jobs on the baseline');
      ok(Array.from(sec().querySelectorAll('.legend li')).map(l => l.textContent).join('|') === 'New leads|Existing customers|Other callers|Spam and hang-ups' && sec().querySelectorAll('.legend i[style]').length === 4 && !/About a job/.test(sec().textContent), 'results: a legend names each kind of call, and a call about a job is a new lead');
      ok(Array.from(sec().querySelectorAll('.share li')).map(l => l.textContent).join('|') === 'New leads: 35% (93 calls)|Existing customers: 9% (24 calls)|Other callers: 19% (50 calls)|Spam and hang-ups: 37% (98 calls)', 'results: each kind of call is given as a share of all calls answered: ' + Array.from(sec().querySelectorAll('.share li')).map(l => l.textContent).join('|'));
      stack.dispatchEvent(new q.w.Event('focus'));
      ok(stack.querySelector('.tip').textContent === '66 calls answeredNovember 2026New leads: 24 (36%)Existing customers: 7 (11%)Other callers: 11 (17%)Spam and hang-ups: 24 (36%)' && stack.querySelectorAll('g.stack')[3].getAttribute('opacity') === '0.45' && stack.querySelectorAll('g.stack')[4].getAttribute('opacity') === '1', 'results: the stacked bars read out a month kind by kind: ' + stack.querySelector('.tip').textContent);
      stack.dispatchEvent(new q.w.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      ok(stack.querySelector('.tip').textContent.startsWith('70 calls answeredOctober 2026'), 'results: and the arrow keys move through them');
      stack.dispatchEvent(new q.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      ok(stack.querySelector('.tip').hasAttribute('hidden') && Array.from(stack.querySelectorAll('g.stack')).every(g => g.getAttribute('opacity') === '1'), 'results: Escape puts the stacked bars back');
      ok(Array.from(sec().querySelectorAll('h3')).some(h => h.textContent === 'Calls after hours (spam and hang-ups not counted)') && sec().textContent.includes('Since July 2026: 38 of 167 real callers (23%) reached you outside Monday through Friday, 9 AM to 5 PM. New leads, existing customers and other callers all count. Spam and hang-ups don’t.') && sec().textContent.includes('A person who calls more than once in a month counts once.'), 'results: the after-hours graph says what it counts, and leads say how they are counted');
      const head = Array.from(sec().querySelectorAll('.nums thead th')).map(t => t.textContent).join('|'), body = Array.from(sec().querySelectorAll('.nums tbody tr')).map(t => t.textContent);
      ok(head === 'Month|Leads|Calls answered|New leads|Existing customers|Other callers|Spam and hang-ups|After hours' && body.length === 5 && body[0] === 'Jul 2026520624' + '83' && body[4] === 'Nov 2026216624711248', 'results: every receptionist number is in the table: ' + body[0] + ' / ' + body[4]);

      const ask = () => cmore().querySelector('section.card.said'), rows = () => Array.from(cmore().querySelectorAll('.rev-list > li'));
      ok(ask().querySelector('h2').textContent === 'What callers are asking for' && ask().querySelector('.said-sum').textContent.startsWith('Your callers mostly want doors repaired') && Array.from(ask().querySelectorAll('.ask-list > li')).map(l => l.textContent).join('|') === 'Door repairAbout 9 calls|Drywall patchingAbout 6 calls|Ceiling fan install1 call' && Array.from(ask().querySelectorAll('.meter span')).map(s => s.getAttribute('style')).join('|') === 'width:100%|width:67%|width:11%' && ask().textContent.includes('AI summary of 40 of your calls, generated on Dec 9, 2026. A call about two types of work counts toward both.') && !ask().querySelector('blockquote'), 'results: what callers ask for lists the kinds of job with how often, and no quotes');
      const headOf = li => (li.querySelector('summary') || li.querySelector('.top')).textContent;
      ok(cmore().querySelector('section.card.rev h2').textContent === 'Recent leads' && rows().length === 5 && cmore().querySelector('.hub-foot').textContent === 'Showing 5 of 12Show more leads' && cmore().querySelector('section.card.rev .said-head p').textContent.startsWith('12 calls from new leads since July 2026, newest first.'), 'results: recent leads start with the five newest, and say what time they cover');
      ok(headOf(rows()[0]) === 'Nora FeldmanDec 8, 2026Hot leadAfter hours' && rows()[0].querySelector('.pill.hot') && rows()[0].querySelector('details.fold') && !rows()[0].querySelector('details.fold').hasAttribute('open') && rows()[0].querySelector('details p').textContent.startsWith('The caller asked for a quote') && headOf(rows()[1]) === 'Gus HartleyDec 7, 2026' && headOf(rows()[2]) === 'A callerDec 5, 2026After hours', 'results: a lead is one line (who called, when, hot or after hours); what they asked for opens on a tap');
      ok(!cmore().textContent.match(/\d{3}[-. ]\d{3}[-. ]\d{4}/) && !cmore().querySelector('a'), 'results: no phone numbers and no links in the lead list');
      cmore().querySelector('.hub-foot button').click();
      ok(rows().length === 7 && !rows()[6].querySelector('details') && rows()[6].querySelector('.top') && cmore().querySelector('.hub-foot').textContent === 'Showing 7 of 12', 'results: Show more leads adds the rest we were sent; a call with no summary has nothing to open');
      { const v = ccopy(), essay = 'The caller wants the whole porch rebuilt. ' + 'They described each board, rail and step in turn and asked about timing. '.repeat(7) + 'They would like a visit next week.';
        v.leads[0].summary = essay;
        const z = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(), v));
        const first = z.d.querySelector('#calls-more .rev-list > li'), para = first.querySelector('details p');
        ok(para && para.textContent === essay.slice(0, 600).trim() && !first.querySelector('button'), 'results: a long call summary is all there once the lead is opened'); }
      { const v = ccopy(); v.asking = null; v.leads = [{ name: '<script>alert(1)</script>', summary: '<img src=x onerror=alert(1)>', date: 'yesterday', hot: 'yes', after_hours: 1 }, null, 7, {}];
        q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(), v));
        ok(!q.err && !cmore().querySelector('.said') && rows().length === 1 && headOf(rows()[0]) === '<script>alert(1)</script>' && rows()[0].querySelector('p').textContent === '<img src=x onerror=alert(1)>' && !q.d.querySelector('#app img, #app script') && !rows()[0].querySelector('.pill'), 'results: caller names and summaries are shown as text, and odd values are ignored');
        v.asking = { summary: 'Mostly doors.', themes: [{ label: '<b>Doors</b>', count: 3 }, { label: 'No count' }, { label: 4, count: 2 }, null] };
        q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(), v));
        ok(!q.err && cmore().querySelectorAll('.ask-list > li').length === 1 && cmore().querySelector('.ask-list h3').textContent === '<b>Doors</b>' && q.d.querySelectorAll('#app b').length === q.d.querySelectorAll('.share b').length, 'results: kinds of job are shown as text, and ones without a count are dropped'); }
      q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(), 'offline'));
      ok(!q.err && sec() && cmore().textContent === 'We couldn’t load your recent leads just now. Refresh the page to try again.', 'results: if the leads cannot be loaded the graphs stay and a line says so');
      q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(), {}, 500));
      ok(!q.err && sec() && cmore().textContent.startsWith('We couldn’t load your recent leads'), 'results: the same when the leads call errors');
      q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(), { state: 'none' }));
      ok(!q.err && sec() && cmore().children.length === 0, 'results: with no leads to show, nothing is added under the graphs');
      q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(rc2 => { rc2.available = false; }), ccopy()));
      ok(!q.err && !sec() && !cmore() && !q.calls.some(u => u.includes('view=calls')), 'results: a client without a receptionist has no section, and their leads are not asked for');
      q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(rc2 => { rc2.months.forEach(mo => { Object.keys(mo).forEach(k => { if (k !== 'month') { mo[k] = null; } }); }); }), ccopy()));
      ok(!q.err && !sec(), 'results: a receptionist with no calls on record yet has no section');
      q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(rc2 => { rc2.months.forEach((mo, i) => { if (mo.calls === null) { mo.calls = 10; mo.leads = 2; mo.lead_calls = 2; mo.existing = 1; mo.other = 1; mo.screened = 6; mo.after_hours = 1; } }); }), ccopy()));
      ok(!q.err && sec().querySelector('p.strong').textContent.startsWith('Since September 2025: ') && sec().querySelectorAll('.nums tbody tr').length === 15 && rc()[0].querySelectorAll('path.bar').length === 15, 'results: after a year, the section still covers every month since their first call: ' + sec().querySelector('p.strong').textContent);
      q = await open('/results/index.html', '/results/', '?k=' + code, four(withRec(rc2 => { rc2.months.forEach(mo => { if (mo.month !== '2026-11') { Object.keys(mo).forEach(k => { if (k !== 'month') { mo[k] = null; } }); } else { mo.calls = 1; mo.leads = 1; mo.lead_calls = 1; mo.existing = 0; mo.other = 0; mo.screened = 0; mo.after_hours = 0; } }); }), ccopy()));
      ok(!q.err && sec().querySelector('p.strong').textContent === 'Since November 2026: 1 lead from 1 call answered.' && rc()[0].querySelectorAll('path.bar').length === 1 && rc()[1].querySelectorAll('rect.band').length === 1 && rc()[2].querySelectorAll('path.bar').length === 0, 'results: a first month with one call reads properly: ' + sec().querySelector('p.strong').textContent);
    }

    // Google ads: Local Services Ads (leads, what Google charged, cost of a lead, calls answered) and digital billboard
    // ads (times seen, people, website visits, what Google charged). Only for clients who ran that kind of ad lately.
    { const adsData = JSON.parse(fs.readFileSync(repo + '/tests/data/ads.json', 'utf8'));
      const withAds = (change) => { const v = copy(), a = JSON.parse(JSON.stringify(adsData)); v.lsa = a.lsa; v.retargeting = a.retargeting; if (change) { change(v); } return v; };
      const quiet = (results) => (u) => u.includes('view=home') ? res(sam) : u.includes('view=reviews') ? res({ state: 'none' }) : res(results);
      let q = await open('/results/index.html', '/results/', '?k=' + code, quiet(withAds()));
      const lsa = () => q.d.getElementById('lsa'), bill = () => q.d.getElementById('billboard');
      const names = (sec) => Array.from(sec.querySelectorAll('.chart')).map(c => c.getAttribute('aria-label').split(',')[0]).join('|');
      ok(!q.err && lsa() && bill() && lsa().nextElementSibling === bill() && lsa().previousElementSibling.id === 'reviews-more' && q.calls.length === 3, 'results: a client who runs ads gets both ads sections after their other numbers, with no extra call' + (q.err ? ' ' + q.err.stack : ''));
      ok(lsa().querySelector('h2').textContent === 'Your Local Services Ads' && lsa().querySelector('p.strong').textContent === 'Since June 2026:' && Array.from(lsa().querySelectorAll('.kpis li')).map(l => l.textContent).join('|') === '87leads, 73 charged by Google|$2,250total ad spend|$375average spend a month|$31average cost per charged lead', 'results: Local Services Ads open with boxes for leads, total spend, average spend a month and the cost of a lead: ' + Array.from(lsa().querySelectorAll('.kpis li')).map(l => l.textContent).join('|'));
      ok(names(lsa()) === 'Leads from your Local Services Ads|Monthly ad spend for your Local Services Ads|Average cost per charged lead each month|Calls from your Local Services Ads', 'results: a graph for leads, what Google charged, the cost of a lead and calls: ' + names(lsa()));
      const lc = () => Array.from(lsa().querySelectorAll('.chart'));
      ok(lc()[0].querySelectorAll('g.stack').length === 6 && Array.from(lc()[0].querySelectorAll('g.stack')[5].querySelectorAll('rect.band')).map(b => b.getAttribute('fill')).join(' ') === '#007CC2 #0E9F7E #C97A10 #7D8892' && Array.from(lsa().querySelectorAll('.legend')[0].children).map(l => l.textContent).join('|') === 'Phone calls|Messages|Bookings|Not charged', 'results: leads are one bar a month split by kind, with a legend');
      lc()[0].dispatchEvent(new q.w.Event('focus'));
      ok(lc()[0].querySelector('.tip').textContent === '15 leadsNovember 2026Phone calls: 9Messages: 3Bookings: 1Not charged: 2', 'results: the leads graph reads out a month kind by kind: ' + lc()[0].querySelector('.tip').textContent);
      lc()[1].dispatchEvent(new q.w.Event('focus'));
      ok(lc()[1].querySelectorAll('path.bar').length === 6 && lc()[1].querySelector('.tip').textContent === '$403 charged by GoogleNovember 2026' && Array.from(lc()[1].querySelectorAll('text.tick')).every(t => t.textContent.startsWith('$')), 'results: what Google charged is in dollars, on the graph and when read out: ' + lc()[1].querySelector('.tip').textContent);
      lc()[2].dispatchEvent(new q.w.Event('focus'));
      ok(lc()[2].querySelector('.tip').textContent === '$31 per charged leadNovember 2026' && lc()[2].querySelector('path[fill="none"]'), 'results: the cost of a lead is a line in dollars: ' + lc()[2].querySelector('.tip').textContent);
      lc()[3].dispatchEvent(new q.w.Event('focus'));
      ok(lc()[3].querySelectorAll('g.stack').length === 6 && lc()[3].querySelector('.tip').textContent === '12 callsNovember 202630 seconds or longer: 11Under 30 seconds or missed: 1' && lsa().textContent.includes('Since August 2026: 39 of 47 calls lasted at least 30 seconds.') && !lsa().textContent.includes('often tries the next business') && lsa().querySelector('.do').textContent.startsWith('Want more leads from your ads?What you can do: Answer every call from your ads'), 'results: calls from the ads show answered against missed, and what to do about missed calls is said once, as an action: ' + lc()[3].querySelector('.tip').textContent);
      lc()[0].dispatchEvent(new q.w.Event('focus'));
      ok(lc()[0].querySelector('.tip').textContent.startsWith('15 leads'), 'results: two stacked graphs in one section keep their own totals');
      { const head = Array.from(lsa().querySelectorAll('.nums thead th')).map(t => t.textContent).join('|'), body = Array.from(lsa().querySelectorAll('.nums tbody tr')).map(t => Array.from(t.children).map(c => c.textContent).join('|'));
        ok(head === 'Month|Leads|Phone calls|Messages|Bookings|Not charged|Ad spend|Average cost per charged lead|Calls|Calls lasting 30+ seconds' && body.length === 6 && body[0] === 'Jun 2026|12|7|3|0|2|$300|$30|No data|No data' && body[5] === 'Nov 2026|15|9|3|1|2|$403|$31|12|11', 'results: every Local Services Ads number is in the table: ' + body[0] + ' / ' + body[5]); }
      ok(lsa().textContent.includes('Google charges for leads it considers valid.') && lsa().textContent.includes('For this report, a call lasting 30 seconds or more is counted as answered.') && !q.text().includes('Need leads right away?'), 'results: the section says how leads and calls are counted, and the "need leads" tip is dropped for a client already running these ads');

      ok(bill().querySelector('h2').textContent === 'Your digital billboard ads' && bill().querySelector('p.strong').textContent === 'Since September 2025: your ads were shown 405,000 times and brought 5,550 visits to your website, for $705 in ad spend.' && bill().textContent.includes('Picture a billboard that follows people who’ve already visited your website.') && bill().textContent.includes('most people who see these ads don’t click. That’s expected.') && !/impressions/i.test(bill().textContent), 'results: billboard ads open in plain words (no "impressions"), with what they are for: ' + bill().querySelector('p.strong').textContent);
      ok(names(bill()) === 'Times your billboard ads were shown|People who saw your billboard ads|Visits to your website from your billboard ads|Monthly ad spend for your billboard ads' && bill().querySelector('ul.tiles.stats.two'), 'results: a graph for times seen, people, website visits and what Google charged: ' + names(bill()));
      ok(Array.from(bill().querySelectorAll('.chart')[0].querySelectorAll('text.tick')).some(t => t.textContent === '40,000') && Number(bill().querySelectorAll('.chart')[0].querySelector('text.tick').getAttribute('x')) >= 43, 'results: a graph with five-figure numbers leaves room for its axis labels');
      ok(bill().querySelector('.verdict.up').textContent === 'Up 57% year over year' && bill().textContent.includes('Sep to Nov: 99,000 times shown. Same period last year: 63,000.') && bill().textContent.includes('One person usually sees your ad several times, so this number is smaller than the one before it.'), 'results: billboard ads are compared with the same months last year, and the difference between times shown and people is explained');
      { const bc = Array.from(bill().querySelectorAll('.chart'));
        bc[3].dispatchEvent(new q.w.Event('focus'));
        const body = Array.from(bill().querySelectorAll('.nums tbody tr')).map(t => Array.from(t.children).map(c => c.textContent).join('|'));
        ok(bc[3].querySelector('.tip').textContent === '$54 charged by GoogleNovember 2026' && bc[3].querySelectorAll('path.bar').length === 15 && body.length === 15 && body[14] === 'Nov 2026|34,000|12,200|440|$54', 'results: every billboard number is in the table, with spend in dollars: ' + body[14]); }

      q = await open('/results/index.html', '/results/', '?k=' + code, quiet(withAds(v => { v.retargeting.available = false; v.lsa.currency = 'CAD'; v.lsa.months.forEach(mo => { mo.free = mo.free === null ? null : 0; mo.bookings = mo.bookings === null ? null : 0; mo.calls = null; mo.answered = null; }); })));
      ok(!q.err && lsa() && !bill() && Array.from(lsa().querySelectorAll('.kpis li')).map(l => l.textContent).join('|') === '73leads|CA$2,250total ad spend|CA$375average spend a month|CA$31average cost per lead' && names(lsa()) === 'Leads from your Local Services Ads|Monthly ad spend for your Local Services Ads|Average cost per charged lead each month' && Array.from(lsa().querySelectorAll('.legend li')).map(l => l.textContent).join('|') === 'Phone calls|Messages' && lsa().querySelector('ul.tiles.stats.two') && !lsa().textContent.includes('30 seconds'), 'results: with no billboard ads, no uncharged leads and no call numbers, only what there is shows, in the account’s currency: ' + lsa().querySelector('.kpis').textContent);
      q = await open('/results/index.html', '/results/', '?k=' + code, quiet(withAds(v => { v.lsa.available = false; })));
      ok(!q.err && !lsa() && bill() && q.text().includes('Need leads right away?'), 'results: a client with only billboard ads gets only that section, and still sees the "need leads" tip');
      q = await open('/results/index.html', '/results/', '?k=' + code, quiet(withAds(v => { v.lsa.months.forEach(mo => { Object.keys(mo).forEach(k => { if (k !== 'month') { mo[k] = null; } }); }); v.retargeting = 'soon'; })));
      ok(!q.err && !lsa() && !bill(), 'results: ads with no numbers, or anything that is not numbers, show no section');
      q = await open('/results/index.html', '/results/', '?k=' + code, quiet(withAds(v => { v.lsa.currency = '<b>$</b>'; v.lsa.months[14] = { month: '2026-11', leads: '<img src=x onerror=alert(1)>', phone: -4, messages: 'many', bookings: null, free: {}, cost: '<b>9</b>', calls: 3, answered: 9 }; })));
      ok(!q.err && lsa() && !q.d.querySelector('#app img, #app b b') && q.d.querySelectorAll('#app b').length === q.d.querySelectorAll('.kpis b').length && lsa().querySelector('.kpis').textContent.includes('$') && !lsa().querySelector('.kpis').textContent.includes('<'), 'results: ads numbers are read as numbers only, and an odd currency falls back to a dollar sign');
      q = await open('/results/index.html', '/results/', '?k=' + code, quiet(copy()));
      ok(!q.err && !lsa() && !bill() && q.text().includes('Need leads right away?'), 'results: a client who runs no ads sees neither section');
    }

    // What people are saying, and every review: loaded after the page, shown as text, names and all.
    { const sample = JSON.parse(fs.readFileSync(repo + '/tests/data/reviews.json', 'utf8'));
      const rcopy = () => JSON.parse(JSON.stringify(sample));
      const three = (reviews, status) => (u) => u.includes('view=home') ? res(sam) : u.includes('view=reviews') ? (reviews === 'offline' ? Promise.reject(new Error('offline')) : res(reviews, status || 200)) : res(copy());
      let q = await open('/results/index.html', '/results/', '?k=' + code, three(rcopy()));
      const more = (pg) => pg.d.getElementById('reviews-more');
      const said = more(q).querySelector('section.card.said'), lis = Array.from(said.querySelectorAll('.said-list')[0].children);
      ok(!q.err && more(q).previousElementSibling.id === 'reviews' && said.querySelector('h2').textContent === 'What people are saying about you' && said.querySelector('.said-sum').textContent.startsWith('Your customers say you show up on time') && lis.length === 3, 'results: what people are saying is a card of its own, after the review graphs' + (q.err ? ' ' + q.err.stack : ''));
      ok(lis[0].querySelector('.point-what').textContent === 'Shows up on timeAbout 9 reviews say this' && lis[0].querySelector('h3').textContent === 'Shows up on time' && lis[0].querySelector('blockquote p').textContent === '“Sam showed up right on time and fixed our sticking door in under an hour.”' && lis[0].querySelector('blockquote .who').textContent === 'Dana Whitlock' && lis[2].querySelector('.point-what').textContent === 'Honest advice1 review says this', 'results: each theme says how many reviews, beside a customer’s own words and name: ' + lis[0].querySelector('.point-what').textContent);
      const bars = lis.map(li => li.querySelector('.meter[aria-hidden="true"] span').getAttribute('style'));
      ok(bars.join('|') === 'width:100%|width:67%|width:11%', 'results: a bar shows how often each thing is said, longest for the most-said: ' + bars.join('|'));
      const sub = said.querySelector('.said-sub');
      ok(sub.querySelector('h3').textContent === 'Areas for improvement' && sub.querySelector('.said-list.improve h4').textContent === 'Arriving later than planned' && sub.textContent.includes('2 reviews say this') && said.textContent.includes('AI summary of 14 of your reviews, generated on Dec 8, 2026. Quotes are your customers’ own words.'), 'results: problems customers raised are shown too, and the summary says how it was made');
      const rows = () => Array.from(more(q).querySelectorAll('.rev-list > li'));
      const who = li => li.querySelector('strong').textContent;
      ok(more(q).querySelector('section.card.rev h2').textContent === 'Who’s reviewed you' && rows().length === 5 && more(q).querySelector('.hub-foot').textContent === 'Showing 5 of 17Show more reviews' && more(q).querySelector('section.card.rev .said-head p').textContent.startsWith('1 review is waiting for a reply, shown first.'), 'results: the review list is a card of its own, five to start, and says how many are waiting for a reply');
      ok(rows()[0].classList.contains('wait') && rows()[0].querySelector('.top').textContent === 'Priya Raman★★★★☆4 out of 5 starsNov 26, 2026Not replied yetReply now to Priya Raman on Google (opens in a new tab)' && rows()[0].querySelector('.stars').getAttribute('aria-hidden') === 'true' && rows()[0].querySelector('.pill.todo'), 'results: a review waiting for a reply comes first and is marked: ' + rows()[0].querySelector('.top').textContent);
      ok(rows().slice(1).map(who).join('|') === 'Dana Whitlock|Marcus Oyelaran|Tom Becker|Lena Fischer' && rows()[1].querySelector('.top').textContent === 'Dana Whitlock★★★★★5 out of 5 starsDec 28, 2026You replied' && !rows()[1].classList.contains('wait'), 'results: the rest follow, newest first, with who wrote it, the stars, when and whether they replied');
      ok(!more(q).querySelector('.rev-list p') && !more(q).querySelector('.rev-list').textContent.includes('Sam showed up') && !more(q).querySelector('.rev-list button'), 'results: the reviews\' words are not repeated in the list');
      { const link = rows()[0].querySelector('a.reply-now');
        ok(link && link.getAttribute('href') === 'https://business.google.com/reviews' && link.getAttribute('target') === '_blank' && link.getAttribute('rel') === 'noopener' && link.textContent === 'Reply now to Priya Raman on Google (opens in a new tab)' && link.firstChild.textContent === 'Reply now', 'results: a review with no reply yet links to where they answer it: ' + (link && link.textContent));
        ok(!rows()[1].querySelector('.reply-now') && !rows()[3].querySelector('.reply-now, .pill'), 'results: an answered review has no Reply now, and one we can’t check says nothing either way'); }
      more(q).querySelector('.hub-foot button').click();
      ok(rows().length === 15 && more(q).querySelector('.hub-foot').textContent.startsWith('Showing 15 of 17'), 'results: Show more adds ten');
      more(q).querySelector('.hub-foot button').click();
      ok(rows().length === 17 && !more(q).querySelector('.hub-foot button') && more(q).querySelector('.hub-foot').textContent === 'Showing 17 of 17', 'results: and stops when every review is shown');
      // low ratings in the last three months are flagged at the top; older ones are not
      { const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
        const low = rcopy(); low.reviews.forEach((x, i) => { x.date = day(200 + i); });
        let z = await open('/results/index.html', '/results/', '?k=' + code, three(low));
        ok(!z.err && !z.d.querySelector('#reviews-more .note.flag'), 'results: low ratings from long ago are not flagged');
        low.reviews[0] = { name: 'Gil <b>Marsh</b>', stars: 2, date: day(10), replied: false, text: 'Late twice.' }; low.reviews[1] = { name: 'Ana Ruiz', stars: 3, date: day(40), replied: true, text: 'Fine.' }; low.reviews[2] = { name: 'Old One', stars: 1, date: day(120), replied: true, text: 'x' };
        z = await open('/results/index.html', '/results/', '?k=' + code, three(low));
        const flag = z.d.querySelector('#reviews-more .note.flag');
        ok(flag && z.d.getElementById('reviews-more').firstElementChild === flag && flag.querySelector('strong').textContent === '2 reviews in the last three months gave you 3 stars or fewer (Gil <b>Marsh</b>, Ana Ruiz).' && !flag.querySelector('b') && flag.querySelector('a.btn').getAttribute('href') === 'https://business.google.com/reviews', 'results: low ratings in the last three months are flagged first, by name, with where to reply'); }

      let v = rcopy(); v.said = null;
      q = await open('/results/index.html', '/results/', '?k=' + code, three(v));
      ok(!q.err && !more(q).querySelector('.said') && more(q).querySelectorAll('.rev-list > li').length === 5, 'results: before a summary has been written, the list still shows');
      v = rcopy(); v.said.themes = [{ label: '<b>Bold</b> claims', count: 3, quote: '<img src=x onerror=alert(1)>', reviewer: '<i>Eve</i>' }, { label: 'No count', quote: 'x' }, { label: 7, count: 2 }, null]; v.said.improve = 'x';
      v.reviews = [{ name: '<script>alert(1)</script>', text: '<img src=x onerror=alert(2)> nice', stars: 9, date: 'yesterday' }, { stars: 5 }, { name: 'Nobody' }, null, 'x'];
      q = await open('/results/index.html', '/results/', '?k=' + code, three(v));
      ok(!q.err && !q.d.querySelector('#app img, #app b, #app i:not([style]), #app script') && more(q).querySelectorAll('.said-list > li').length === 1 && more(q).querySelector('.point-what').textContent === '<b>Bold</b> claims3 reviews say this' && more(q).querySelectorAll('.rev-list > li').length === 3 && more(q).querySelector('.rev-list .top').textContent === '<script>alert(1)</script>' && !more(q).querySelector('.said-sub'), 'results: names, words and themes are only ever shown as text, and anything malformed is left out');
      for (const [label, r, status] of [['no reviews for this client', { state: 'none' }], ['an unexpected answer', { state: 'ok' }]]) {
        q = await open('/results/index.html', '/results/', '?k=' + code, three(r, status));
        ok(!q.err && more(q).children.length === 0 && q.d.querySelectorAll('#reviews .chart').length === 2, 'results: ' + label + ' leaves the review graphs on their own');
      }
      for (const [label, r, status] of [['a server error', {}, 500], ['a dropped connection', 'offline']]) {
        q = await open('/results/index.html', '/results/', '?k=' + code, three(r, status));
        ok(!q.err && more(q).textContent === 'We couldn’t load your reviews just now. Refresh the page to try again.' && q.d.querySelectorAll('#reviews .chart').length === 2, 'results: ' + label + ' on the reviews call keeps the graphs and says so');
      }
      v = copy(); v.reviews.available = false; let asked = [];
      q = await open('/results/index.html', '/results/', '?k=' + code, (u) => { asked.push(u); return u.includes('view=home') ? res(sam) : res(v); });
      ok(!asked.some(u => u.includes('view=reviews')), 'results: the reviews are not asked for when the client has no review section');
    }

    // The Reviews tile on Results carries the same review link as Home.
    { const withLinks = (links) => both(Object.assign({}, sam, { links }), copy());
      const tile = (pg) => Array.from(pg.d.querySelectorAll('.tiles.cards li')).find(li => li.querySelector('h3').textContent === 'Reviews');
      let q = await open('/results/index.html', '/results/', '?k=' + code, withLinks({ review: 'https://g.page/r/TESTREVIEWLINK/review' }));
      const link = tile(q).querySelector('a.link-text'), btn = tile(q).querySelector('button');
      ok(!q.err && !link && !tile(q).textContent.includes('g.page') && btn && btn.textContent === 'Copy review link' && btn.querySelector('svg') && !tile(q).textContent.includes('coming soon'), 'results: the Reviews tile has one button that copies their review link' + (q.err ? ' ' + q.err.stack : ''));
      let copied = null; Object.defineProperty(q.w.navigator, 'clipboard', { value: { writeText: (v) => { copied = v; return Promise.resolve(); } }, configurable: true });
      btn.click(); await tick();
      ok(copied === 'https://g.page/r/TESTREVIEWLINK/review' && btn.textContent === 'Copied', 'results: Copy link copies the review link');
      q = await open('/results/index.html', '/results/', '?k=' + code, withLinks({ review: 'https://g.page/r/TESTREVIEWLINK/review', review_request: 'https://marketing.samplehandyman.com/review-request' }));
      ok(Array.from(tile(q).querySelectorAll('.tile-actions > *')).map(e => e.textContent).join('|') === 'Send a review request|Copy review link' && tile(q).querySelector('.tile-actions a').getAttribute('href') === 'https://marketing.samplehandyman.com/review-request', 'results: a client with a marketing hub can also send the request from here');
      for (const bad of [{}, { review: 'javascript:alert(1)' }, { review: 'http://g.page/r/x' }, { review: 7 }]) {
        q = await open('/results/index.html', '/results/', '?k=' + code, withLinks(bad));
        ok(!q.err && !tile(q).querySelector('a, button') && tile(q).textContent.includes('Your review link is coming soon'), 'results: no review link, or one that is not plain https, still says coming soon (' + JSON.stringify(bad) + ')');
      }
    }

    // Home's results card: the general wording until their numbers arrive, then their 12-month trend and the comparison.
    { const homeWith = (results, status) => (u) => u.includes('view=home') ? res(joe({ state: 'none' })) : u.includes('view=results') ? (results === 'offline' ? Promise.reject(new Error('offline')) : res(results, status || 200)) : res(postsData);
      const card = (pg) => pg.d.getElementById('results-teaser').parentNode;
      let q = await open('/index.html', '/', '?k=' + code, homeWith(copy()));
      ok(!q.err && card(q).querySelector('h2').textContent === 'Your results' && card(q).querySelector('.label').textContent === 'Visits from search, Sep 2025 to Nov 2026' && card(q).querySelector('svg.trend[aria-hidden="true"] path[stroke="#007CC2"]') && card(q).textContent.includes('Sep to Nov: 440 visits from search. That’s 2.2 times the total for the same period last year (200).') && card(q).querySelector('a.btn').getAttribute('href') === '/results/?k=' + code && !card(q).textContent.includes('Each month we show'), 'home: the results card shows their trend for as long as we have numbers, and the comparison: ' + card(q).textContent + (q.err ? ' ' + q.err.stack : ''));
      ok(!card(q).querySelector('.stat, .stat-num') && !/\bin November\b|\b148\b/.test(card(q).textContent), 'home: the results card shows no single month as a number');
      let m = copy(); m.website.available = false;
      q = await open('/index.html', '/', '?k=' + code, homeWith(m));
      ok(!q.err && card(q).querySelector('.label').textContent === 'Times your Google profile was seen, Sep 2025 to Nov 2026' && card(q).querySelector('svg.trend') && card(q).textContent.includes('Sep to Nov: 2,110 views. Up 70% from the same period last year (1,240).'), 'home: with no website numbers the card shows their Google profile');
      for (const [label, r, status] of [['no numbers for this client', { state: 'none' }], ['nothing connected', { state: 'ok', website: { available: false, months: [] }, google_profile: { available: false, months: [] } }], ['a server error', {}, 500], ['a dropped connection', 'offline']]) {
        q = await open('/index.html', '/', '?k=' + code, homeWith(r, status));
        ok(!q.err && !card(q).querySelector('svg') && card(q).textContent.includes('Each month we show how your online presence is building') && card(q).querySelector('a.btn').textContent === 'See your results' && q.text().includes('Resource hub'), 'home: ' + label + ' leaves the results card as it was');
      }
      m = copy(); m.website.months.forEach(x => { x.organic = '<img src=x onerror=alert(1)>'; }); m.website.months[14].organic = 5;
      q = await open('/index.html', '/', '?k=' + code, homeWith(m));
      ok(!q.err && !q.d.querySelector('#app img') && !card(q).querySelector('.teasers li').querySelector('svg') && !card(q).textContent.includes('null') && card(q).textContent.includes('We’ll compare your results with last year when we have enough data.'), 'home: the results card only ever uses plain numbers, and draws no line from a single month');
    }

    // Home's results card also shows their Google reviews and, for clients who have one, their AI Receptionist.
    { const homeWith = (results) => (u) => u.includes('view=home') ? res(joe({ state: 'none' })) : u.includes('view=results') ? res(results) : res(postsData);
      const items = (pg) => Array.from(pg.d.querySelectorAll('#results-teaser .teasers > li'));
      const recData = JSON.parse(fs.readFileSync(repo + '/tests/data/receptionist.json', 'utf8'));
      let q = await open('/index.html', '/', '?k=' + code, homeWith(copy()));
      ok(!q.err && items(q).length === 2 && items(q)[1].querySelector('.label').textContent === 'Your Google reviews, Dec 2021 to Nov 2026' && items(q)[1].querySelector('svg.trend path[stroke="#007CC2"]') && items(q)[1].querySelector('.muted').textContent === '4.9 stars from 102 Google reviews.', 'home: the results card shows their reviews over the years and where they stand today: ' + items(q)[1].textContent + (q.err ? ' ' + q.err.stack : ''));
      let m = copy(); m.receptionist = JSON.parse(JSON.stringify(recData));
      q = await open('/index.html', '/', '?k=' + code, homeWith(m));
      ok(!q.err && items(q).length === 3 && items(q)[2].querySelector('.label').textContent === 'Leads from your AI Receptionist, Jul 2026 to Nov 2026' && items(q)[2].querySelectorAll('svg.trend rect').length === 5 && items(q)[2].querySelector('.muted').textContent === 'Since July 2026: 82 leads from 265 calls answered.', 'home: a client with a receptionist sees their leads a month: ' + items(q)[2].textContent);
      m = copy(); m.website.available = false; m.google_profile.available = false; m.reviews.history = []; m.reviews.rating = '<b>5</b>';
      q = await open('/index.html', '/', '?k=' + code, homeWith(m));
      ok(!q.err && !q.d.querySelector('#results-teaser .teasers') && q.d.getElementById('results-teaser').textContent.includes('Each month we show') && !q.d.querySelector('#app b'), 'home: reviews with nothing to draw and no rating leave the card as it was');
      m = copy(); m.website.available = false; m.google_profile.available = false; m.reviews.available = false; m.receptionist = JSON.parse(JSON.stringify(recData));
      q = await open('/index.html', '/', '?k=' + code, homeWith(m));
      ok(!q.err && items(q).length === 1 && items(q)[0].querySelector('.label').textContent.startsWith('Leads from your AI Receptionist'), 'home: a receptionist on its own still fills the card');
    }

    // reading a month: the arrow keys move through the graph, and leaving it clears the readout
    const chart = main(p);
    const key = (k) => chart.dispatchEvent(new p.w.KeyboardEvent('keydown', { key: k, bubbles: true }));
    chart.dispatchEvent(new p.w.Event('focus'));
    const tip = () => chart.querySelector('.tip');
    ok(!tip().hasAttribute('hidden') && tip().textContent === '148 visits from searchNovember 2026' && tip().getAttribute('role') === 'status', 'results: focusing the graph reads the latest month: ' + tip().textContent);
    key('ArrowLeft'); const oct = tip().textContent; key('Home'); const first = tip().textContent; key('ArrowLeft'); key('End'); key('ArrowRight');
    ok(oct === '152 visits from searchOctober 2026' && first === '60 visits from searchSeptember 2025' && tip().textContent === '148 visits from searchNovember 2026', 'results: arrow keys step month by month and stop at the ends');
    chart.dispatchEvent(new p.w.Event('blur'));
    ok(tip().hasAttribute('hidden'), 'results: leaving the graph hides the readout');
    charts(p)[3].dispatchEvent(new p.w.Event('focus'));
    ok(charts(p)[3].querySelector('.tip').textContent === '22 callsNovember 2026', 'results: the small graphs can be read the same way');

    // bad news is said as plainly as good news
    let n = copy(); n.website.months.slice(-3).forEach(m => { m.organic = 40; });
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, n));
    ok(main(p).previousElementSibling.matches('p.verdict.down') && main(p).previousElementSibling.textContent === 'Down 40% year over year' && p.text().includes('Sep to Nov: 120 visits from search. Same period last year: 200.'), 'results: a drop is reported as a drop');
    n = copy(); n.website.months.slice(-3).forEach((m, i) => { m.organic = [66, 70, 68][i]; });
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, n));
    ok(main(p).previousElementSibling.matches('p.verdict.same') && main(p).previousElementSibling.textContent === 'About the same as last year' && p.text().includes('Sep to Nov: 204 visits from search. Same period last year: 200.'), 'results: a small change is called about the same');
    n = copy(); n.google_profile.months.slice(0, 3).forEach((m, i) => { m.seen = [0, 0, 49][i]; m.calls = [0, 0, 1][i]; });
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, n));
    { const said = Array.from(p.d.querySelectorAll('#google-profile .verdict')).map(b => b.textContent);
      ok(said[0] === 'Up from 49 to 2,110' && said[1] === 'Up from 1 to 62' && !/%|times/.test(said[0] + said[1]) && p.text().includes('Sep to Nov: 2,110 views. Same period last year: 49.') && p.text().includes('Sep to Nov: 62 calls. Same period last year: 1.'), 'results: growth from almost nothing gets no percentage or multiple: ' + said.join(' | ')); }

    // less than a full year of numbers: no comparison is invented
    n = copy(); n.website.months.slice(0, 6).forEach(m => { m.organic = null; m.total = null; });
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, n));
    ok(!p.err && !main(p).previousElementSibling.matches('.verdict') && main(p).nextElementSibling.textContent === 'We’ll compare your results with last year when we have enough data.' && p.d.querySelectorAll('details.nums table')[0].querySelectorAll('tbody tr').length === 9, 'results: under a year of numbers, no comparison is made up and empty months are not listed');

    // one source connected, the other not: the connected one shows, the other keeps its place in "Still to come"
    n = copy(); n.website.available = false;
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, n));
    ok(!p.err && titles(p) === 'Times your profile was seen|Calls started from your profile|Clicks to your website|New reviews each month|Total reviews over time' && p.d.querySelectorAll('.what-rows li').length === 1 && p.d.querySelector('.what-rows').textContent.startsWith('People who found your website') && p.d.querySelector('h1').textContent === 'Your numbers, month by month.', 'results: website numbers not connected, Google profile still shown');
    n = copy(); n.google_profile.months.forEach((m, i) => { m.directions = i; });
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, n));
    ok(p.d.querySelectorAll('#google-profile .tiles.stats li').length === 3 && !/directions/i.test(p.d.getElementById('google-profile').textContent), 'results: requests for directions are not shown, even for a business that gets them');

    // a new client with early numbers keeps the "marathon" framing
    p = await open('/results/index.html', '/results/', '?k=' + code, both(Object.assign({}, sam, { client_since: recent }), copy()));
    ok(p.d.querySelector('h1').textContent === 'We’re building your marketing foundation.' && p.text().includes('These are early results.') && !p.text().includes('too early to draw conclusions') && main(p), 'results: a new client sees early numbers with the marathon framing');

    // nothing to show: the page is the same as before the numbers existed
    for (const [label, r] of [['not for this client', { state: 'none' }], ['nothing connected', { state: 'ok', website: { available: false, months: [] }, google_profile: { available: false, months: [] } }], ['an unexpected answer', { hello: 1 }]]) {
      p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, r));
      ok(!p.err && p.d.querySelector('h1').textContent === 'Your results will appear here.' && !p.d.querySelector('.chart') && !p.d.querySelector('.tiles.stats') && p.d.querySelectorAll('.what-rows li').length === 3 && p.text().includes('Until then, your numbers are in the monthly report we email you.') && !p.text().includes('couldn’t load your numbers'), 'results: ' + label + ' leaves the page as it was');
    }

    // the numbers call fails: the rest of the page still works, and says so
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, {}, 500));
    const again = Array.from(p.d.querySelectorAll('button')).find(b => b.textContent === 'Try again');
    ok(!p.err && p.text().includes('We couldn’t load your numbers just now.') && again && p.d.querySelector('h1').textContent === 'Your results will appear here.' && p.d.querySelectorAll('.tiles.cards li').length === 5, 'results: if the numbers cannot be loaded the page still shows, with a retry');
    const before = p.calls.length; again.click(); await tick();
    ok(p.calls.length === before + 2, 'results: the retry asks again');
    p = await open('/results/index.html', '/results/', '?k=' + code, (u) => u.includes('view=home') ? res(sam) : Promise.reject(new Error('offline')));
    ok(!p.err && p.text().includes('We couldn’t load your numbers just now.'), 'results: a dropped connection on the numbers call is handled the same way');

    // what the server sends is only ever used as numbers and month names
    n = copy();
    n.website.months[14] = { month: '2026-11', organic: '<img src=x onerror=alert(1)>', total: '999' };
    n.website.months[13].organic = -5; n.website.months[12].organic = 1e400;
    n.website.months.push({ month: '<b>2026-13</b>', organic: 7, total: 7 }, { month: '2026-13', organic: 7, total: 7 }, null);
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, n));
    main(p).dispatchEvent(new p.w.Event('focus'));
    ok(!p.err && !p.d.querySelector('#app img') && !p.d.querySelector('#app b') && main(p).querySelector('.tip').textContent === '126 visits from searchAugust 2026' && !p.text().includes('999') && !p.text().includes('2026-13'), 'results: anything that is not a plain number or month is ignored, never shown: ' + main(p).querySelector('.tip').textContent + (p.err ? ' ' + p.err.stack : ''));
    n = copy(); n.website.months.forEach(m => { m.organic = 0; m.total = 0; });
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, n));
    ok(!p.err && main(p).nextElementSibling.textContent === 'Sep to Nov: 0 visits from search.' && !main(p).previousElementSibling.matches('.verdict') && main(p).querySelector('svg path'), 'results: a run of zeros draws without error, with no verdict to give');
    n = copy(); n.google_profile.months.forEach((m, i) => { if (i < 14) { m.seen = null; m.calls = null; m.website_clicks = null; m.directions = null; } });
    p = await open('/results/index.html', '/results/', '?k=' + code, both(sam, n));
    ok(!p.err && charts(p)[2].querySelectorAll('svg circle').length === 2 && !charts(p)[2].querySelector('svg path'), 'results: one month of numbers is drawn as a dot, not a line');
  }

  // the old onboarding address forwards to the new one, keeping the code
  const old = fs.readFileSync(repo + '/onboarding/index.html', 'utf8');
  ok(old.includes("window.location.replace('/business/' + window.location.search)"), 'old onboarding address forwards to Your business');

  // every page must point at the current stylesheet and script, or browsers show a new page with an old look
  const sha = f => require('crypto').createHash('sha1').update(fs.readFileSync(repo + '/assets/' + f)).digest('hex').slice(0, 10);
  for (const page of ['/index.html', '/results/index.html']) {
    const h = fs.readFileSync(repo + page, 'utf8');
    ok(h.includes('href="/assets/portal.css?v=' + sha('portal.css') + '"') && h.includes('src="/assets/portal.js?v=' + sha('portal.js') + '"'), page + ': stylesheet and script are stamped with their current version (run stamp.py)');
  }

  // ---- Essentials: what we need to launch comes first, apart from the nice-to-haves, and the client answers in place.
  { const essentials = () => ({ need: [
        { key: 'ai_verification', priority: 'must', title: 'Schedule your phone number verification', why: 'Carriers require it.', how: 'Pick a time below.', time: 'About 5 minutes', embed: 'https://link.handymanmarketingpros.com/widget/booking/anPHnkkCButgaLPXROoF' },
        { key: 'gbp_access', priority: 'must', title: 'Let us look after your Google Business Profile', why: 'It is where local calls start.', how: 'Reply to any email from us.', time: 'About 3 minutes' },
        { key: 'domain_access', priority: 'must', title: 'Connect your domain', why: 'So your site can go live.', how: 'Add us as a delegate.', guide: { url: 'https://www.godaddy.com/help/x', label: 'GoDaddy: how to add a delegate' } },
        { key: 'google_ads', priority: 'must', title: 'Get your Local Services Ads started', why: 'Top of Google.', how: 'Invite us as an Admin.', ask: 'Do you already have a Google Ads account?', can_say_none: true, guide: { url: 'https://www.loom.com/share/x', label: 'Seeing an error? Watch the short fix' } },
        { key: 'pricing', priority: 'nice', title: 'Show a “Starting at” price', why: 'Homeowners look for it.', how: 'Reply with one number per service.', time: 'About 10 minutes' }],
      waiting: [], done: ['Hero photo'] });
    let state = essentials(); const posted = [];
    const respond = (u, o) => {
      if (o && o.method === 'POST') {
        const body = JSON.parse(o.body); posted.push(body);
        if (body.key === 'domain_access') { return res({ error: 'unavailable' }, 500); }
        const i = state.need.findIndex(n => n.key === body.key);
        const moved = state.need.splice(i, 1)[0];
        state.waiting.push(Object.assign(moved, { note: body.answer === 'none' ? 'We’re creating a Google Ads account for you.' : 'Thanks. We’re confirming it on our side.' }));
        return res({ ok: true });
      }
      return u.includes('view=home') ? res(Object.assign(joe({ state: 'done', submitted_on: '2026-12-03' }), { checklist: JSON.parse(JSON.stringify(state)) })) : u.includes('view=resources') ? res({ state: 'locked' }) : res(postsData);
    };
    const q = await open('/index.html', '/', '?k=' + code, respond);
    const card = () => q.d.querySelector('main section.card'), groups = () => Array.from(card().querySelectorAll('.group h3')).map(h => h.textContent).join('|');
    const lists = () => Array.from(card().querySelectorAll('ul.checks'));
    const titles = (ul) => Array.from(ul.querySelectorAll(':scope > li h3')).map(h => h.textContent.replace('To do: ', '')).join('|');
    ok(!q.err && groups() === 'First, the essentials|Recommended next steps' && lists().length === 2 && titles(lists()[0]) === 'Schedule your phone number verification|Let us look after your Google Business Profile|Connect your domain|Get your Local Services Ads started' && titles(lists()[1]) === 'Show a “Starting at” price', 'essentials: they come first under their own heading, apart from the nice-to-haves: ' + groups() + (q.err ? ' ' + (q.err.stack || q.err) : ''));
    ok(q.d.querySelector('.hero h1').textContent === 'Hi Joe, you have 5 steps left to get the most out of your marketing.' && q.d.querySelector('.hero .progress').textContent === '1 of 6 steps done5 to go' && lists()[0].querySelector('li .tag').textContent === 'Start here' && lists()[0].querySelectorAll('details.step[open]').length === 1 && !lists()[1].querySelector('details.step[open]'), 'essentials: the first essential is open and marked as the place to start');
    { const f = lists()[0].querySelector('li iframe');
      ok(f && f.getAttribute('src') === 'https://link.handymanmarketingpros.com/widget/booking/anPHnkkCButgaLPXROoF' && f.getAttribute('title') === 'Schedule your phone number verification' && f.getAttribute('referrerpolicy') === 'no-referrer' && f.getAttribute('loading') === 'lazy' && !q.d.querySelector('script[src*="link.handymanmarketingpros"]') && Array.from(lists()[0].querySelectorAll('li')[0].querySelectorAll('a.more')).some(a => a.textContent.startsWith('Scheduler not showing?') && a.getAttribute('href') === f.getAttribute('src')), 'essentials: the verification step shows our scheduler in the page, with a link in case it does not load, and loads no outside script'); }
    { const li = lists()[0].querySelectorAll(':scope > li')[3], btns = () => Array.from(li.querySelectorAll('button')).map(b => b.textContent).join('|'), hidden = li.querySelector('.step-body[hidden]');
      ok(li.querySelector('.ask').textContent === 'Do you already have a Google Ads account?' && btns() === 'Yes, I do|No, I don’t|I’ve done this' && hidden && hidden.textContent.includes('Invite us as an Admin.'), 'essentials: Google Ads asks first whether they have an account');
      li.querySelector('.choice button').click();
      ok(!li.querySelector('.step-body[hidden]') && li.querySelector('.choice button').getAttribute('aria-expanded') === 'true' && li.querySelector('a.more').getAttribute('href') === 'https://www.loom.com/share/x' && posted.length === 0, 'essentials: Yes shows how to add us, and nothing is saved yet');
      Array.from(li.querySelectorAll('button')).find(b => b.textContent === 'No, I don’t').click(); await tick(60);
      ok(posted.length === 1 && posted[0].action === 'step' && posted[0].key === 'google_ads' && posted[0].answer === 'none', 'essentials: No is one tap and tells us to create the account: ' + JSON.stringify(posted[0])); }
    { const wait = card().querySelector('li.wait');
      ok(wait && wait.querySelector('.tag').textContent === 'With our team' && wait.querySelector('h3').textContent === 'Get your Local Services Ads started' && wait.querySelector('p').textContent === 'We’re creating a Google Ads account for you.' && !wait.querySelector('button') && q.d.querySelector('.hero .progress').textContent === '1 of 6 steps done4 to go' && titles(lists()[0]).split('|').length === 4, 'essentials: after answering, the step says what we are doing and stops asking: ' + q.d.querySelector('.hero .progress').textContent); }
    { const li = lists()[0].querySelectorAll(':scope > li')[1], b = Array.from(li.querySelectorAll('button')).find(x => x.textContent === 'I’ve done this');
      b.click(); await tick(60);
      ok(posted.length === 2 && posted[1].key === 'gbp_access' && posted[1].answer === 'done' && card().querySelectorAll('li.wait').length === 2, 'essentials: "I’ve done this" hands a step to us to confirm'); }
    { const li = Array.from(lists()[0].querySelectorAll(':scope > li')).find(x => x.textContent.includes('Connect your domain')), b = Array.from(li.querySelectorAll('button')).find(x => x.textContent === 'I’ve done this'), err = li.querySelector('.step-err');
      ok(err.hidden, 'essentials: no error shows before anything goes wrong');
      b.click(); await tick(60);
      ok(!err.hidden && err.getAttribute('role') === 'alert' && !b.disabled && card().querySelectorAll('li.wait').length === 2, 'essentials: when saving fails, the step says so and can be tried again'); }
    // every step answered: the client has done their part
    state = { need: [], waiting: [{ key: 'gbp_access', priority: 'must', title: 'Let us look after your Google Business Profile', note: 'Thanks. We’re confirming it on our side.' }], done: ['Hero photo'] };
    { const z = await open('/index.html', '/', '?k=' + code, respond);
      ok(!z.err && z.d.querySelector('main section.card h2').textContent === 'You’re all caught up' && z.d.querySelector('.hero .progress').textContent === '1 of 2 steps doneWith our team' && z.d.querySelector('.hero .lede').textContent.startsWith('You’ve done your part') && z.d.querySelectorAll('li.wait').length === 1 && !z.d.querySelector('main section.card details.step'), 'essentials: with nothing left for the client, the page says we are finishing the rest'); }
    // text and links from the checklist are never trusted
    state = { need: [{ key: 'x', priority: 'must', title: '<img src=x onerror=alert(1)>', why: '<b>w</b>', how: '<i>h</i>', ask: '<u>q</u>', embed: 'https://evil.example/widget', guide: { url: 'javascript:alert(1)', label: 'Bad' } }], waiting: [{ key: 'y', title: 'W <b>x</b>', note: '<b>n</b>' }], done: [] };
    { const z = await open('/index.html', '/', '?k=' + code, respond), c2 = z.d.querySelector('main section.card');
      ok(!z.err && !c2.querySelector('img, b:not(.how b), i, u, iframe') && c2.querySelectorAll('.how b').length === 1 && !Array.from(c2.querySelectorAll('a')).some(a => /javascript:|evil/.test(a.getAttribute('href') || '')), 'essentials: step text is shown as text, and only our own scheduler and https guides are used' + (z.err ? ' ' + (z.err.stack || z.err) : '')); } }

  // ---- Essentials that ask for something: the Google Ads Customer ID, with a picture of where to find it.
  { let state = { need: [
        { key: 'gbp_access', priority: 'must', title: 'Add our team as a Manager of your Google Business Profile', why: 'Adding our team as a Manager allows us to:\n- fully optimize your profile\n- create <b>Google Posts</b>\nYou stay the owner.', how: 'Follow the instructions below.', guide: { url: 'https://doc.clickup.com/x', label: 'Here are the instructions' } },
        { key: 'google_ads', priority: 'must', title: 'Get your Local Services Ads started', why: 'Top of Google.', how: 'Paste your Customer ID below. We’ll use it to request access from our Google Ads manager account, so you’ll see that request in your mailbox.', ask: 'Do you already have a Google Ads account?', can_say_none: true,
          guide: { url: 'https://support.google.com/google-ads/answer/1704344', label: 'Google’s own guide' }, input: { label: 'Your Google Ads Customer ID', hint: '10 digits, like 123-456-7890', digits: 10 },
          image: { path: '/assets/help/google-ads-customer-id.svg', alt: 'Where the Customer ID is' } }],
      waiting: [], done: [] };
    const posted = [];
    const respond = (u, o) => {
      if (o && o.method === 'POST') {
        const body = JSON.parse(o.body); posted.push(body);
        state = { need: [state.need[0]], waiting: [Object.assign({}, state.need[1] || {}, { key: 'google_ads', title: 'Get your Local Services Ads started', note: 'Thanks, we have your Customer ID. We’re using it to request access from our manager account.' })], done: [] };
        return res({ ok: true });
      }
      return u.includes('view=home') ? res(Object.assign(joe({ state: 'done', submitted_on: '2026-12-03' }), { checklist: JSON.parse(JSON.stringify(state)) })) : u.includes('view=resources') ? res({ state: 'locked' }) : res(postsData);
    };
    const q = await open('/index.html', '/', '?k=' + code, respond);
    const rows = () => Array.from(q.d.querySelectorAll('main section.card ul.checks > li'));
    { const g = rows()[0];
      ok(!q.err && g.querySelector('h3').textContent === 'To do: Add our team as a Manager of your Google Business Profile' && Array.from(g.querySelectorAll('ul.bul li')).map(l => l.textContent).join('|') === 'fully optimize your profile|create <b>Google Posts</b>' && g.querySelectorAll('.step-body > p').length >= 3 && !g.querySelector('ul.bul b') && g.querySelector('a.more').textContent === 'Here are the instructions', 'essentials: a step can list what it unlocks, as text, with its instructions link' + (q.err ? ' ' + (q.err.stack || q.err) : '')); }
    const ads = () => rows().find(r => r.textContent.includes('Local Services Ads'));
    ok(ads().querySelector('.step-body[hidden] input') && !ads().querySelector('.step-body:not([hidden]) > .step-field'), 'customer ID: the field stays out of the way until they say they have an account');
    ads().querySelector('.choice button').click();
    { const a = ads(), box = a.querySelector('input.step-input'), img = a.querySelector('img.step-img'), lab = a.querySelector('label');
      ok(box && lab.textContent === 'Your Google Ads Customer ID' && lab.getAttribute('for') === box.id && box.getAttribute('inputmode') === 'numeric' && a.querySelector('#' + box.id + '-hint').textContent === '10 digits, like 123-456-7890' && img.getAttribute('src') === '/assets/help/google-ads-customer-id.svg' && img.getAttribute('alt') === 'Where the Customer ID is' && fs.existsSync(repo + '/assets/help/google-ads-customer-id.svg') && a.querySelector('.how').textContent.includes('request access from our Google Ads manager account, so you’ll see that request in your mailbox') && !Array.from(a.querySelectorAll('button')).some(b => b.textContent === 'I’ve done this'), 'customer ID: Yes shows a labelled field, a picture of where to find it, and says we will request access from our manager account');
      const send = Array.from(a.querySelectorAll('button')).find(b => b.textContent === 'Send my Google Ads Customer ID'), bad = a.querySelector('#' + box.id + '-bad');
      box.value = '12345'; send.click(); await tick(40);
      ok(posted.length === 0 && !bad.hidden && bad.textContent === 'Enter your 10-digit Google Ads Customer ID, like 123-456-7890.' && box.getAttribute('aria-invalid') === 'true', 'customer ID: a number that is too short is caught before anything is sent');
      box.value = ' 123 456-7890 '; send.click(); await tick(60);
      ok(posted.length === 1 && posted[0].key === 'google_ads' && posted[0].answer === 'done' && posted[0].value === '123 456-7890', 'customer ID: a 10-digit number is sent, however it is spaced: ' + JSON.stringify(posted[0])); }
    { const w = q.d.querySelector('li.wait');
      ok(w && w.querySelector('p').textContent.includes('request access from our manager account') && !q.d.querySelector('input.step-input'), 'customer ID: afterwards the step says we are requesting access'); }
    // a picture can only come from our own site
    state = { need: [{ key: 'google_ads', priority: 'must', title: 'T', ask: 'Q?', input: { label: 'L', digits: 10 }, image: { path: 'https://evil.example/x.svg', alt: 'x' } }, { key: 'b', priority: 'must', title: 'U', ask: 'Q?', input: { label: 'L', digits: 10 }, image: { path: '/assets/../x.svg', alt: 'x' } }], waiting: [], done: [] };
    { const z = await open('/index.html', '/', '?k=' + code, respond);
      ok(!z.err && !z.d.querySelector('img.step-img') && z.d.querySelectorAll('input.step-input').length === 2, 'customer ID: only pictures from our own assets are shown'); } }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
