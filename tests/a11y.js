// Accessibility and layout check for every portal page, at desktop and phone widths.
//
//   node tests/a11y.js            (needs Chrome; set CHROME=/path/to/chrome if it is not at /usr/bin/google-chrome)
//
// It serves this repo on a local port, answers the pages' data calls with the sample data in tests/data,
// runs axe-core (WCAG 2.0, 2.1 and 2.2 at A and AA, plus best practice) and checks a few things axe does not:
// sideways scrolling, tap targets under 24px, form fields under 16px (iPhones zoom in on those), a skip
// link, one h1 and a main area. Any finding fails the run.
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer-core');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const REPO = path.resolve(__dirname, '..');
const PORT = 8765, CODE = 'a'.repeat(64);
const data = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, 'data', name + '.json'), 'utf8'));
const home = data('home'), business = data('business'), resources = data('resources'), profile = data('profile'), results = data('results'), reviews = data('reviews');
const newHome = { locked: false, first_name: 'Joe', business_name: 'Sample Home Services', business: { state: 'none' }, pro: false, posts: { available: false }, links: {} };
const posts = {
  client: { website: 'samplehandyman.com', first_name: 'Sam', business_name: 'Sample Handyman Co.', posts_per_month: 4 },
  links: { send_project: 'https://handymanmarketingpros.com/upload' },
  counts: { sent: 30, writing: 1, published: 23, scheduled: 6 }, available: true, last_scheduled: '2027-01-19',
  upcoming: [{ state: 'scheduled', date: '2026-12-08', title: 'Fence Repair' }, { state: 'scheduled', date: '2026-12-15', title: 'Ceiling Fan Installation' }, { state: 'writing', sent_on: '2026-11-28' }],
  published: [{ date: '2026-12-01', title: 'TV Mounting', url: 'https://samplehandyman.com/projects/tv-mounting/' }, { date: '2026-11-24', title: 'Door Repair', url: 'https://samplehandyman.com/projects/door-repair/' }]
};

const PAGES = [
  { name: 'Home (existing client)', url: '/?k=' + CODE, home: home },
  // not sending project posts: the high-priority step, on top of their other steps
  { name: 'Home (not sending project posts)', url: '/?k=' + CODE, home: Object.assign({}, home, { checklist: { waiting: [], done: home.checklist.done, need: [{ key: 'project_posts', priority: 'high', title: 'Send project posts, and make it a monthly routine', time: '10 to 15 minutes a month', why: 'Your last project post went out on October 3, and nothing is lined up.\nEvery finished job you send becomes a project post on your website. A steady flow, month after month, is what adds up.', how: 'Take a few photos on every job. Then pick one day a month and send that month’s jobs in one sitting.' }].concat(home.checklist.need) } }) },
  { name: 'Home (new client)', url: '/?k=' + CODE, home: newHome, posts: { state: 'not_yet' } },
  { name: 'Home (new client with essentials)', url: '/?k=' + CODE, home: data('home-essentials'), posts: { state: 'not_yet' } },
  { name: 'Your business (new client sign-off)', url: '/business/?k=' + CODE },
  { name: 'Your business (existing client)', url: '/business/?k=' + CODE, business: profile },
  { name: 'Your business (existing client, photos needed)', url: '/business/?k=' + CODE, business: Object.assign({}, profile, { profile: Object.assign({}, profile.profile, { photos_need: ['Caulking', 'Drywall Repair', 'Painting'] }) }) },
  // once we have looked at their services: what we have for each one and what is missing, with a box per thing
  { name: 'Your business (existing client, services at a glance)', url: '/business/?k=' + CODE, business: Object.assign({}, profile, { profile: Object.assign({}, profile.profile, {
    services_checked: true, site_read: true, pro: true, page_request: 'https://handymanmarketingpros.com/page-request/', photos_need: ['Painting'],
    services: profile.profile.services.map((x, i) => Object.assign({}, x, i === 0 ? { about: 'Repair only, not new installs: patches, cracks, water damage, texture matching', price: '$150', page: 'https://samplehandyman.com/drywall-repair/' } : i === 1 ? { about: 'Interior doors only' } : {})),
    area: Object.assign({}, profile.profile.area, { pages: [{ town: 'Chatham', url: 'https://samplehandyman.com/chatham-handyman-service/' }] }) }) }) },
  { name: 'Your business (reviewing drafted FAQs)', url: '/business/?k=' + CODE + '#review', business: profile },
  { name: 'Project posts', url: '/posts/?k=' + CODE, home: home },
  { name: 'Your services', url: '/services/?k=' + CODE, home: home },
  { name: 'Your services (during onboarding)', url: '/services/?k=' + CODE, home: Object.assign({}, home, { locked: true }) },
  { name: 'Results (no numbers yet)', url: '/results/?k=' + CODE, home: home, results: { state: 'none' } },
  { name: 'Results (with numbers)', url: '/results/?k=' + CODE, home: home },
  { name: 'Results (with a receptionist)', url: '/results/?k=' + CODE, home: home, results: Object.assign({}, results, { receptionist: data('receptionist') }) },
  { name: 'Results (with ads)', url: '/results/?k=' + CODE, home: home, results: Object.assign({}, results, data('ads')) }
];
const SIZES = [{ name: 'desktop', width: 1280, height: 900 }, { name: 'phone', width: 375, height: 740, isMobile: true, hasTouch: true }];

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) { p += 'index.html'; }
  const f = path.join(REPO, p);
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});

(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  let findings = 0;
  for (const pg of PAGES) {
    for (const size of SIZES) {
      const page = await browser.newPage();
      await page.setViewport(size);
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
      await page.setRequestInterception(true);
      page.on('request', (rq) => {
        const u = rq.url();
        const ok = (d) => rq.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(d) });
        if (u.includes('/functions/v1/onboarding')) { return rq.method() === 'GET' ? ok(pg.business || business) : ok({ ok: true }); }
        if (u.includes('/functions/v1/portal-tracking')) { return ok({ ok: true }); }
        if (u.includes('/functions/v1/portal-photos')) { return ok({ photos: [{ id: '1', service: 'Caulking', name: 'tub.jpg', url: '' }] }); }
        if (u.includes('/functions/v1/portal')) { return u.includes('view=home') ? ok(pg.home || home) : u.includes('view=resources') ? ok(resources) : u.includes('view=results') ? ok(pg.results || results) : u.includes('view=reviews') ? ok(reviews) : u.includes('view=calls') ? ok(data('calls')) : u.includes('view=services') ? ok(data('services')) : ok(pg.posts || posts); }
        if (u.startsWith('http://localhost:' + PORT)) { return rq.continue(); }
        return rq.abort();   // fonts and anything else off this machine
      });
      await page.goto('http://localhost:' + PORT + pg.url, { waitUntil: 'networkidle0' });
      await new Promise((r) => setTimeout(r, 400));
      // Open what a tap would open, so the parts that start hidden are checked as well.
      await page.evaluate(() => {
        document.querySelectorAll('details').forEach((d) => { d.open = true; });
        document.querySelectorAll('.choice button[aria-expanded="false"]').forEach((b) => b.click());
      });
      await page.evaluate(axeSrc);
      const axe = await page.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, where: v.nodes.slice(0, 3).map((n) => n.target.join(' ').slice(0, 90)) }));
      });
      const layout = await page.evaluate(() => {
        // Project posts draws itself inside a shadow root.
        const host = document.getElementById('hmp-portal');
        const D = host && host.shadowRoot ? host.shadowRoot : document;
        const vw = document.documentElement.clientWidth;
        const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
        const small = Array.from(D.querySelectorAll('a, button, input, select, textarea')).filter((e) => {
          if (!seen(e)) { return false; }
          const r = e.getBoundingClientRect();
          const inText = e.tagName === 'A' && getComputedStyle(e).display === 'inline';
          const offScreen = r.right < 0;   // the skip link, until it is focused
          return !inText && !offScreen && (r.height < 24 || r.width < 24);
        }).map((e) => e.tagName.toLowerCase() + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
        const zoom = Array.from(D.querySelectorAll('input, select, textarea')).filter((e) => seen(e) && parseFloat(getComputedStyle(e).fontSize) < 16)
          .map((e) => e.tagName.toLowerCase() + '#' + e.id + ' ' + getComputedStyle(e).fontSize);
        return {
          sideways: document.documentElement.scrollWidth > vw + 1,
          small: small.slice(0, 5), zoom: zoom.slice(0, 5),
          h1: D.querySelectorAll('h1').length, skip: !!D.querySelector('.skip')
        };
      });
      const problems = [];
      errors.forEach((e) => problems.push('script error: ' + e));
      axe.forEach((v) => problems.push('[' + v.impact + '] ' + v.id + ' x' + v.n + ': ' + v.help + ' (' + v.where.join(' ; ') + ')'));
      if (layout.sideways) { problems.push('the page scrolls sideways'); }
      if (layout.small.length) { problems.push('tap targets under 24px: ' + layout.small.join(' ; ')); }
      if (layout.zoom.length) { problems.push('form fields under 16px: ' + layout.zoom.join(' ; ')); }
      if (layout.h1 !== 1) { problems.push('expected one h1, found ' + layout.h1); }
      if (!layout.skip) { problems.push('no skip link'); }
      console.log((problems.length ? 'FAIL ' : 'PASS ') + pg.name + ' / ' + size.name);
      problems.forEach((p) => console.log('     ' + p));
      findings += problems.length;
      await page.close();
    }
  }
  await browser.close();
  server.close();
  console.log('\n' + (findings ? findings + ' findings' : 'No findings'));
  process.exit(findings ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
