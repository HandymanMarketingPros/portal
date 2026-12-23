// Tests for the "We did our homework" onboarding page. Usage: node onboarding2.js /path/to/onboarding/index.html
const fs = require('fs');
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2], 'utf8');
const script = /<script>([\s\S]*)<\/script>/.exec(html)[1];
const shared = ['portal.js', 'portal-photos.js'].map(f => fs.readFileSync(require('path').join(__dirname, '..', 'assets', f), 'utf8')).join('\n');
const code = 'a3'.repeat(32);
const KEY = 'hmp-onboarding-v2-' + code.slice(0, 16);

const SERVICES = ['Appliances', 'Assisted Living Modifications', 'Attic Ladders', 'Cabinets', 'Carpentry & Woodworking', 'Caulking',
  'Ceiling Fan Installation', 'Commercial Property Maintenance', 'Concrete', 'Countertops', 'Custom Home Building',
  'Doors', 'Decking', 'Dryer Vent Cleaning', 'Drywall', 'Electrical', 'Fencing',
  'Fixture Repair, Installation & Replacement', 'Flooring', 'Furniture Assembly', 'Gate Repair', 'General Contracting',
  'Gutters', 'Home Repair', 'Home Security', 'House Cleaning', 'Junk & Trash Removal', 'Landscaping',
  'Outdoor Living Spaces', 'Painting', 'Picture, Art, and Mirror Hanging', 'Plumbing', 'Pressure Washing',
  'Punch List or Inspection Report Repairs', 'Remodeling', 'Residential Property Maintenance', 'Roofs and Siding',
  'Rot Repair', 'Smart Home Installation', 'Tiling', 'Trim Carpentry', 'TV Mounting', 'Windows'];

const ready = () => ({
  state: 'ready', researched: true, locked: true, first_name: 'Joe',
  prefill: {
    business_name: 'Sample Home <img src=x onerror=alert(1)> Services', first_name: 'Joe', last_name: 'Sample', phone: '+1-8155550106',
    email: 'Joe@Example.com', mailing_street: '327 Greenwood North', mailing_city: 'DeKalb', mailing_state: 'IL',
    mailing_zip: '60115', years_experience: '42 years', current_website: 'https://www.oldsamplesite.com/',
    domain: 'samplehomeservices.net', domain_registrar: 'GoDaddy', google_profile: '', facebook: '', instagram: '', yelp: '',
    primary_city: 'DeKalb', primary_state: 'IL', bio: 'I am Joe.\n\nI fix things.'
  },
  found: {
    business_note: 'From your order form and your call with us',
    other_profiles: ['https://www.bbb.org/x'],
    services: [{ name: 'Remodeling', evidence: 'our call with you, your website' }, { name: 'Painting', evidence: 'their website' }, { name: 'Doors', evidence: '2 reviews' }],
    service_faqs: ['Painting | Do you paint single rooms? | Yes, single rooms are welcome.', 'Painting | Do you clean up? | Yes | always.', 'Doors | Do you fix sticking doors? | Yes.', 'Bogus line'],
    towns_confirmed: ['DeKalb (your base)', 'Sycamore (named on our call)', 'DeKalb County (old site)'],
    towns_suggested: ['Cortland', 'Malta', 'sycamore'],
    counties: ['DeKalb County'],
    reviews: { rating: '4.9', count: '11', themes: ['Quality work (3 reviews)', 'Repeat customers who have used him for years (2 reviews)', 'Cleans up (1 review)', 'On time (1 review)'], source_note: 'From your 11 Yelp reviews' },
    differentiators: ['42 years in the trades', 'Reviews mention quality'],
    slogan_options: ['Guaranteed quality craftsmanship (from his current site)', '42 years of honest work in DeKalb'],
    design_notes: 'You want it simple.',
    questions: ['Are you still a certified Andersen installer?', 'Should the maintenance program be listed?']
  },
  service_list: SERVICES,
  files: [{ file_id: '11111111-1111-1111-1111-111111111111', kind: 'photo', label: 'Painting', name: 'van.jpg', size: 2048 }]
});

const res = (o, status = 200) => Promise.resolve({ status, ok: status >= 200 && status < 300, json: () => Promise.resolve(o) });
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };

async function open({ search = '?k=' + code, respond, storage = {} }) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://portal.handymanmarketingpros.com/business/' + search, pretendToBeVisual: true });
  const w = dom.window;
  const calls = [];
  w.fetch = (u, o) => { calls.push({ u, o }); return respond(u, o, calls); };
  w.scrollTo = () => {};
  w.Element.prototype.scrollIntoView = function () {};
  Object.keys(storage).forEach(k => w.localStorage.setItem(k, storage[k]));
  let err = null;
  w.addEventListener('error', e => { err = err || e.error || e.message; });
  try { w.eval(shared); w.eval(script); } catch (e) { err = e; }
  await tick();
  const d = w.document;
  const p = { w, d, calls, get err() { return err; },
    text: () => d.getElementById('app').textContent.replace(/\s+/g, ' '),
    card: id => d.getElementById('card-' + id),
    click: sel => { const n = typeof sel === 'string' ? d.querySelector(sel) : sel; if (!n) throw new Error('nothing to click: ' + sel); n.click(); },
    type: (sel, v) => { const n = d.querySelector(sel); if (!n) throw new Error('nothing to type in: ' + sel); n.value = v; n.dispatchEvent(new w.Event('input', { bubbles: true })); },
    act: (act, id, v) => '[data-act="' + act + '"]' + (id ? '[data-id="' + id + '"]' : '') + (v !== undefined ? '[data-v="' + v + '"]' : ''),
    done: id => d.getElementById('card-' + id).classList.contains('done'),
    saved: () => JSON.parse(w.localStorage.getItem(KEY) || 'null')
  };
  return p;
}

// The sample business has no Google, Facebook or Instagram link on file: say so, which is what lets basics be approved.
const noSocials = q => ['google', 'facebook', 'instagram'].forEach(k => q.click(q.act('bSkip', 'basics', k)));
// Skip every quick question that is still blank, one tap each, until "Approve" shows.
const skipGaps = q => { let n = 0; while (q.card('gaps').querySelector(q.act('gapSkip', 'gaps')) && n++ < 40) q.click(q.act('gapSkip', 'gaps')); };

(async () => {
  // A client on a higher plan gets every section, including the questions drafted for each service.
  const readyPro = () => Object.assign(ready(), { pro: true });
  const main = q => q.d.querySelector('.cols main.list');
  let posted = null;
  let p = await open({ respond: (u, o) => {
    if (o && o.method === 'POST') { posted = JSON.parse(o.body); return res({ ok: true }); }
    return res(readyPro());
  } });
  ok(!p.err, 'no script error' + (p.err ? ': ' + (p.err.stack || p.err) : ''));
  ok(p.calls.length === 1 && p.calls[0].u.endsWith('?k=' + code), 'one request carrying the code');
  ok(p.text().includes('Joe, we’ve filled in what we can for you.') && p.text().includes('Set aside 20 to 30 minutes') && !p.text().includes('10 minutes'), 'headline, with an honest idea of how long it takes');
  ok(main(p) && p.d.querySelectorAll('.side .side-card').length === 2 && !p.text().includes('Sections you’ve approved') && p.text().includes('How we use your answers') && !p.text().includes('pricing page'), 'two columns: the work on the left; no "approved" panel and nothing promising a pricing page on the right');
  ok(p.d.getElementById('brand').textContent.startsWith('Sample Home') && p.d.getElementById('private').textContent === 'Your private portal, by Handyman Marketing Pros', 'the top bar leads with their business name');
  ok(p.d.querySelectorAll('section.card').length === 13 && p.d.querySelectorAll('.inch').length === 13, '13 sections and a 13-mark tape');
  ok(p.text().includes('0 of 13 approved') && /About \d+ min left/.test(p.text()), 'tape shows progress and time left');
  ok(!p.d.querySelector('#app img:not(.shot)') && p.text().includes('Sample Home <img src=x onerror=alert(1)> Services'), 'business name is shown as text, never as HTML');
  ok(p.card('basics').textContent.includes('(815) 555-0106') && p.card('basics').textContent.includes('oldsamplesite.com') && p.card('basics').textContent.includes('327 Greenwood North, DeKalb, IL, 60115'), 'basics shown as facts, not form fields');
  /* basics: what we have is shown as facts; what we don't have is asked for right there, and "Approve" waits for it */
  { const b = () => p.card('basics'), gate = () => b().querySelector('.gate').textContent;
    const fields = () => Array.from(b().querySelectorAll('input:not([type="checkbox"])')).map(i => i.id).join('|');
    ok(Array.from(b().querySelectorAll('.facts dt')).map(t => t.textContent).join('|') === 'Name|Owner|Phone|Email|Website|Address' && !b().querySelector('dd.none') && !b().textContent.includes('Not added'), 'basics: what we have is shown as facts, and nothing says "Not added"');
    ok(fields() === 'f-basics-google|f-basics-facebook|f-basics-instagram' && b().textContent.includes('We couldn’t find these. Can you add them?') && b().querySelectorAll(p.act('bSkip', 'basics')).length === 3, 'the three blanks are fields right in the section, each with a one-tap "I don’t have one": no Edit needed');
    ok(!b().querySelector('[data-act="ok"]') && gate().trim().startsWith('3 still blank. Fill each one in, or tap the button under it.') && !gate().includes('approve') && b().querySelector(p.act('edit', 'basics')).textContent === 'Edit what we found', 'no Approve button while anything is blank by accident; the section says what is left');
    const fb = p.d.querySelector('#f-basics-facebook');
    const logoOpts = () => Array.from(p.card('logo').querySelectorAll('.opt')).map(o => o.dataset.v).join('|');
    ok(logoOpts() === 'site|none', 'logo: no Facebook option while there is no Facebook link: ' + logoOpts());
    p.type('#f-basics-facebook', 'Sample Home Services');
    ok(logoOpts() === 'site|none', 'logo: a page name that is not a link does not bring the option up');
    p.type('#f-basics-facebook', 'facebook.com/sample');
    ok(logoOpts() === 'site|facebook|none' && p.card('logo').querySelector(p.act('logoPick', 'logo', 'facebook')).textContent === 'Use the one on my Facebook page' && !/facebook/i.test(p.card('logo').querySelector('.lead').textContent), 'logo: a Facebook link brings up "Use the one on my Facebook page" as they type, with no explanation added: ' + logoOpts());
    ok(p.d.querySelector('#f-basics-facebook') === fb && gate().includes('2 still blank.') && !b().querySelector('[data-act="ok"]'), 'typing counts a blank off without re-drawing the field being typed in');
    p.click(p.act('bSkip', 'basics', 'google'));
    ok(b().querySelector(p.act('bSkip', 'basics', 'google')).getAttribute('aria-pressed') === 'true' && gate().includes('1 still blank.') && p.d.querySelector('#f-basics-facebook').value === 'facebook.com/sample', '"I don’t have one" settles a blank on purpose, and what they typed elsewhere stays');
    p.click(p.act('bSkip', 'basics', 'instagram'));
    ok(b().querySelector('[data-act="ok"]') && b().querySelector('[data-act="ok"]').textContent === 'Approve' && !b().querySelector('.todo'), 'Approve shows once every blank is filled in or skipped on purpose');
    p.type('#f-basics-google', 'g.page/sample');
    ok(b().querySelector(p.act('bSkip', 'basics', 'google')).getAttribute('aria-pressed') === 'false' && b().querySelector('[data-act="ok"]'), 'typing in one they had skipped takes the skip back');
    p.type('#f-basics-google', '');
    ok(!b().querySelector('[data-act="ok"]') && gate().includes('1 still blank.'), 'emptying a field takes Approve away again');
    p.click(p.act('bSkip', 'basics', 'google'));
    ok(b().querySelector('[data-act="ok"]') && p.saved().basics.skip.google === true && p.saved().basics.skip.instagram === true, 'what they skipped is saved with their progress'); }
  ok(p.card('basics').textContent.includes('Your address will not be displayed on your website unless it’s an office address.') && p.d.querySelector('#f-basics-show') && !p.d.querySelector('#f-basics-show').checked, 'address: the note is always there, and showing it is an unticked opt-in');
  ok(Array.from(p.d.querySelectorAll('main.list [data-act="ok"]')).every(b => b.textContent === 'Approve') && !/Looks right|Fix it|Sounds like me|Feature these|Use this one/.test(p.text()), 'every section is approved with the same button');
  ok(p.d.querySelector('[data-act="send"]').disabled, 'send is locked until everything is approved');
  const lockedNav = p.d.getElementById('nav');
  ok(!lockedNav.hasAttribute('hidden') && Array.from(lockedNav.querySelectorAll('a')).map(a => a.textContent).join('|') === 'Your business|Your services|Get help' && lockedNav.querySelector('a[href="/services/?k=' + code + '"]') && Array.from(lockedNav.querySelectorAll('.locked[aria-disabled="true"]')).map(x => x.textContent.replace(/ \(locked.*$/, '')).join('|') === 'Home|Project posts|Results', 'until it is sent, Your services can be opened and every other page shows as locked');
  { const help = p.d.getElementById('help');
    ok(lockedNav.querySelector('a.nav-help').getAttribute('href') === '#help' && help && help.classList.contains('side-card') && help.querySelector('h2').textContent === 'Rather talk it through?' && p.d.querySelectorAll('#help').length === 1 && !p.d.querySelector('.card.help') && !/Questions\?/.test(p.d.querySelector('footer').textContent), 'get help: on the sign-off form the menu link lands on the help card beside the sections, and nothing repeats it at the bottom'); }
  ok(p.d.getElementById('brand').getAttribute('href') === '/business/?k=' + code && p.d.getElementById('send').textContent.includes('you’ll have access to the rest of your portal'), 'locked: the name stays on this page and the send box says what unlocks');

  /* basics: edit, save (back to the review), then approve */
  p.click(p.act('edit', 'basics'));
  ok(p.card('basics').querySelectorAll('input').length >= 10, 'Edit opens the fields');
  p.type('#f-basics-email', 'not-an-email');
  p.click(p.act('saveEdit', 'basics'));
  ok(!p.done('basics') && p.card('basics').textContent.includes('working email') && p.card('basics').querySelector('#f-basics-email'), 'a bad email is caught');
  p.type('#f-basics-email', 'Joe@Example.com');
  p.click(p.act('saveEdit', 'basics'));
  ok(!p.done('basics') && !p.card('basics').querySelector('#f-basics-email') && p.card('basics').querySelector(p.act('ok', 'basics')), 'saving an edit shows the section again, ready to approve');
  { const box = p.d.querySelector('#f-basics-show'); box.checked = true; box.dispatchEvent(new p.w.Event('change', { bubbles: true })); }
  p.click(p.act('ok', 'basics'));
  ok(p.done('basics') && p.text().includes('1 of 13 approved') && p.d.querySelectorAll('.inch.out').length === 1 && p.d.querySelectorAll('section.card').length === 13, 'approving moves the bar');
  ok(p.card('basics').parentNode === main(p) && main(p).firstElementChild === p.card('basics') && p.card('basics').querySelector('.okw').textContent === 'Approved' && p.card('basics').querySelector(p.act('reopen', 'basics')).textContent === 'Edit' && !p.d.querySelector('.side .taken'), 'an approved section folds up right where it is, with a check and an Edit button');
  p.click(p.act('reopen', 'basics'));
  ok(!p.done('basics') && p.text().includes('0 of 13 approved') && p.d.querySelector('#f-basics-show').checked, 'Edit reopens a section with their answers intact');
  p.click(p.act('ok', 'basics'));

  /* logo */
  ok(!p.card('logo').querySelector('[data-act="ok"]') && p.card('logo').querySelector(p.act('logoPick', 'logo', 'none')).textContent === 'I don’t have a logo yet and will send one ASAP' && p.card('logo').querySelector('.lead').textContent === 'Your logo helps us choose the colors for your website. The original logo file is ideal.', 'logo cannot be approved with nothing chosen, and "none yet, will send one" is an answer');
  { const lines = Array.from(p.d.querySelectorAll('main.list .card:not(.done) .src')).map(x => x.closest('.card').id.replace('card-', '') + ': ' + x.textContent).join('|');
    ok(lines === 'services: From your website, listings, reviews and our call|details: The questions customers ask, one service at a time|area: From your listings and our call|praise: From your 11 Yelp reviews|slogan: Existing slogan and suggestions|about: Drafted from what we found|domain: The address people type to reach your site', 'the line under a section title says where we got what is in it, or what the thing is; the other sections have none: ' + lines); }
  // The form carries no commentary: nothing cheers, reassures or restates the obvious.
  ok(!/Got it!|No problem\. We’ll|we’ll take it from here|sounds like you|not like a template|That’s fine|Not sure\?|Thanks!|worth it|We’ve got this covered/.test(p.d.querySelector('.cols').textContent), 'no extra commentary on the form');
  p.click(p.act('logoPick', 'logo', 'none'));
  ok(p.card('logo').querySelector('[data-act="ok"]') && !p.card('logo').querySelector('.hint') && !/professional font|truck or business card/.test(p.card('logo').textContent), 'logo: picking "none yet" adds no extra line, just Approve');
  p.click(p.act('ok', 'logo'));
  ok(p.done('logo') && p.card('logo').textContent.includes('No logo yet. You’ll send one as soon as you can.'), 'logo: approved without one says they will send it');
  p.click(p.act('reopen', 'logo'));
  p.click(p.act('logoPick', 'logo', 'site'));
  p.click(p.act('ok', 'logo'));
  ok(p.done('logo') && p.card('logo').textContent.includes('Using the logo from your current site'), 'logo: use the one on my site');

  /* pricing: asked near the top, with "no pricing" one tap away */
  { const ids = Array.from(p.d.querySelectorAll('main.list > .card')).map(c => c.id);
    ok(ids.indexOf('card-pricing') === 2 && ids.indexOf('card-pricing') < ids.indexOf('card-services'), 'pricing comes before the services: ' + ids.join(',')); }
  ok(!p.card('pricing').querySelector('[data-act="ok"]') && Array.from(p.card('pricing').querySelectorAll('.opt')).map(o => o.dataset.v).join('|') === 'each|min|none' && p.card('pricing').textContent.includes('Don’t show pricing on my site') && !p.card('pricing').querySelector('#f-pricing-min'), 'pricing: three choices, nothing picked for them');
  { const why = p.d.getElementById('pricing-why'), opts = p.card('pricing').querySelector('.opts');
    ok(why && why.querySelector('h3').textContent === 'Why we suggest showing pricing' && why.querySelectorAll('li').length === 3 && why.textContent.includes('We see that businesses that display prices tend to get recommended by Google and AI tools more often.') && why.textContent.includes('never commits you to a final price') && (why.compareDocumentPosition(opts) & 4) && p.card('pricing').querySelector('.lead').textContent === 'Your answer tells us how to show pricing on your new website, and which prices to ask you for.' && !p.card('pricing').querySelector('.src') && !/Your call|Either is fine/.test(p.card('pricing').textContent), 'pricing: why we ask and the advantages of showing prices come before the choice, with nothing else above them'); }
  p.click(p.act('priceMode', 'pricing', 'each'));
  ok(p.card('pricing').querySelector('#f-pricing-min') && p.card('pricing').textContent.includes('What’s your minimum charge for a visit?'), 'the minimum fee is asked here, before any service prices');
  ok(!p.card('pricing').querySelector('[data-act="ok"]') && p.card('pricing').querySelector('.gate').textContent.trim() === 'One more thing. Pick your minimum charge for a visit, or tap “No minimum”.', 'pricing: no Approve until the minimum is answered ("No minimum" is an answer)');
  p.type('#f-pricing-min', '$80');
  ok(p.card('pricing').querySelector('[data-act="ok"]'), 'typing a minimum brings Approve up without re-drawing');
  p.click(p.act('minSet', 'pricing', '$95'));
  p.click(p.act('ok', 'pricing'));
  ok(p.done('pricing') && p.card('pricing').textContent.includes('A starting price for each service · Minimum: $95'), 'pricing approved: ' + p.card('pricing').querySelector('.sum').textContent);

  /* services: theirs on top (each says where we found it), the standard list underneath */
  const mine = () => Array.from(p.card('services').querySelectorAll('#svc-mine .chip'));
  const rest = () => Array.from(p.card('services').querySelectorAll('#svc-rest .chip'));
  ok(mine().length === 3 && rest().length === 40 && p.card('services').querySelector('.lead').textContent.startsWith('We found 3 services you offer, and each one says where we found it.') && p.card('services').textContent.includes('Common handyman services you can add') && !p.card('services').textContent.includes('the same for every client'), 'their services on top, the common ones they can add underneath');
  ok(mine().map(c => c.querySelector('.ev').textContent).join('|') === 'From 2 reviews|From your website|From our call with you, your website' && !p.card('services').textContent.includes('their website') && !rest().some(c => c.querySelector('.ev')), 'each service we found says where we found it, written to the owner');
  p.click(p.act('svc', 'services', 'Electrical'));
  ok(p.card('services').textContent.includes('qualified and licensed') && mine().length === 4 && rest().length === 39, 'tapping a common service moves it up; the licensed-trade note appears for electrical');
  p.click(p.act('svc', 'services', 'Electrical'));
  p.click(p.act('svc', 'services', 'Remodeling'));
  p.click(p.act('svc', 'services', 'Drywall'));
  ok(mine().length === 3 && rest().some(c => c.dataset.v === 'Remodeling') && rest().some(c => c.dataset.v === 'Electrical'), 'tapping one of theirs moves it back down');
  p.type('#f-services-draft', 'Shed <b>building</b>'); p.click(p.act('svcAdd', 'services'));
  ok(mine().length === 4 && mine().some(c => c.dataset.v === 'Shed <b>building</b>' && c.querySelector('.ev').textContent === 'Added by you') && !p.card('services').querySelector('.chip b') && p.d.querySelector('#f-services-draft').value === '', 'a service that is not on the list can be added');
  p.type('#f-services-draft', 'drywall'); p.click(p.act('svcAdd', 'services'));
  ok(mine().length === 4 && p.card('services').querySelectorAll('.chip').length === 44, 'typing one that is already there does not add it twice');
  p.click(p.act('svc', 'services', 'Shed <b>building</b>'));
  p.click(p.act('ok', 'services'));
  ok(p.done('services') && p.card('services').textContent.includes('3 services'), 'services approved with the owner\'s changes');

  /* details (higher plan): one service at a time (Doors, Drywall, Painting in list order) */
  ok(p.card('details').querySelector('h2').textContent === 'Your services in detail' && p.card('details').textContent.includes('Service 1 of 3') && p.card('details').querySelector('.q').textContent === 'Doors', 'details starts on the first service');
  ok(p.card('details').querySelectorAll('.faq:not(.add)').length === 1 && p.card('details').textContent.includes('Do you fix sticking doors?') && p.card('details').querySelector('.faq-state').textContent === 'Approved for your site', 'drafted question shown for this service, clearly marked as going on their site');
  const nextBtn = () => p.card('details').querySelector('.actions .btn.primary');
  ok(!nextBtn().disabled && !p.card('details').querySelector('[disabled]') && !p.card('details').querySelector('input[type="file"]'), 'a service can be finished without picking a price, and photos are not asked for here');
  const steps = () => Array.from(p.card('details').querySelectorAll('.steps .stepbtn')).map(b => b.textContent.replace(' (done)', '') + (b.classList.contains('ok') ? '✓' : '') + (b.getAttribute('aria-current') ? '*' : '')).join('|');
  ok(steps() === '1. Doors*|2. Drywall|3. Painting' && nextBtn().textContent === 'Doors done. Next: Drywall' && p.card('details').textContent.includes('Service 1 of 3 · 0 done') && !p.card('details').textContent.includes('Starting prices are helpful but optional.'), 'numbered service list shows where you are and what is next: ' + steps());
  /* any order: jump to the last service, finish it, come back */
  p.click(p.act('dGo', 'details', '2'));
  ok(p.card('details').querySelector('.q').textContent === 'Painting' && steps() === '1. Doors|2. Drywall|3. Painting*', 'tapping a name jumps straight to that service');
  p.type('#f-details-custom', '$90');
  p.click(p.act('dPrice', 'details', '$500'));
  ok(steps() === '1. Doors|2. Drywall|3. Painting*', 'a price alone does not tick a service');
  p.click(p.act('dNext', 'details'));
  ok(steps() === '1. Doors*|2. Drywall|3. Painting✓' && p.card('details').querySelector('.q').textContent === 'Doors' && p.card('details').textContent.includes('1 done'), 'saying it is done ticks it, and next wraps round to the first unfinished service: ' + steps());
  p.click(p.act('dNext', 'details'));
  ok(steps() === '1. Doors✓|2. Drywall*|3. Painting✓' && nextBtn().textContent === 'Approve', 'a service with no price at all can be ticked: ' + steps());
  p.click(p.act('dGo', 'details', '0'));
  p.click(p.act('dPrice', 'details', '$150'));
  ok(steps() === '1. Doors✓*|2. Drywall|3. Painting✓' && nextBtn().textContent === 'Doors done. Next: Drywall', 'a finished service can be reopened and changed, and keeps its check mark');
  p.click(p.act('dNext', 'details'));
  ok(p.card('details').querySelector('.q').textContent === 'Drywall' && p.card('details').querySelectorAll('.faq:not(.add)').length === 0, 'a service we did not research has no invented questions');
  p.type('#f-details-custom', '$200');
  p.type('#f-details-dq', 'Do you match texture?'); p.type('#f-details-da', 'Yes, most of them.');
  p.click(p.act('dAddFaq', 'details'));
  ok(p.card('details').querySelectorAll('.faq:not(.add)').length === 1, 'owner can add a question');
  p.click(p.act('dGo', 'details', '2'));
  ok(p.card('details').querySelector('.q').textContent === 'Painting' && p.card('details').querySelectorAll('.faq:not(.add)').length === 2, 'painting has its two drafted questions');
  ok(p.card('details').querySelector('#f-faq-1').value === 'Yes | always.', 'answers containing a bar survive');
  p.click(p.act('dFaq', 'details', '1'));
  ok(p.card('details').querySelectorAll('.faq.off').length === 1 && p.card('details').querySelector('.faq.off .faq-state').textContent === 'Left off your site' && p.card('details').querySelector(p.act('dFaq', 'details', '1')).textContent === 'Put this one back on my site', 'a question left off says so plainly, with the way to put it back');
  p.type('#f-faq-0', 'Yes. One room or the whole house.');
  p.click(p.act('dPrice', 'details', '$250'));
  p.click(p.act('dNext', 'details'));
  ok(steps() === '1. Doors✓|2. Drywall*|3. Painting✓' && nextBtn().textContent === 'Approve', 'on the last unfinished service the button approves the section');
  p.click(p.act('ok', 'details'));
  ok(p.done('details') && p.card('details').textContent.includes('3 services, 3 with a price, 3 questions'), 'details summary: ' + p.card('details').querySelector('.sum').textContent);

  /* photos: one section, a box per service plus other work and the team */
  { const boxes = Array.from(p.card('photos').querySelectorAll('.pbox h4')).map(h => h.textContent);
    ok(p.card('photos').querySelector('h2').textContent === 'Your photos' && boxes.join('|') === 'Doors|Drywall|Painting|Other photos of your work|You and your team' && !p.d.getElementById('card-team'), 'every photo ask is in one section: ' + boxes.join('|'));
    ok(p.card('photos').querySelectorAll('.pbox')[2].textContent.includes('van.jpg') && p.card('photos').querySelectorAll('.ptile').length === 1 && p.card('photos').querySelectorAll('input[type="file"]').length === 5, 'a photo already on file sits in its service\'s box, and every box takes uploads'); }
  p.click(p.act('ok', 'photos'));
  ok(p.done('photos') && p.card('photos').textContent.includes('1 photo, covering 1 of your 3 services'), 'photos can be approved as they are, and the section folds up like the others: ' + p.card('photos').querySelector('.sum').textContent);

  /* area */
  let towns = Array.from(p.card('area').querySelectorAll('.chip')).map(c => c.textContent + ':' + c.getAttribute('aria-pressed'));
  ok(towns.join('|') === 'Sycamorenamed on our call:true|Cortlandnearby:false|Maltanearby:false', 'towns: home base, county and duplicates left out; found ones on: ' + towns.join('|'));
  ok(p.card('area').textContent.includes('Serving DeKalb, Sycamore and the surrounding area.'), 'shows the sentence that goes on the site');
  p.type('#f-area-add', 'Genoa'); p.click(p.act('addCity', 'area'));
  ok(p.card('area').textContent.includes('Serving DeKalb, Sycamore, Genoa and the surrounding area.'), 'adding a town updates the sentence');
  p.click(p.act('ok', 'area'));

  /* what sets you apart */
  let praise = Array.from(p.card('praise').querySelectorAll('.chip'));
  ok(p.card('praise').querySelector('h2').textContent === 'What sets you apart' && praise.length === 5 && praise[1].textContent.includes('used you for years') && praise[4].textContent === '42 years in the trades', 'what sets you apart: review themes with counts, then what we picked up');
  ok(praise.filter(c => c.getAttribute('aria-pressed') === 'true').length === 3, 'top three are picked to start');
  p.click(p.act('praise', 'praise', '4'));
  p.type('#f-praise-draft', 'Lifetime <i>warranty</i>'); p.click(p.act('praiseAdd', 'praise'));
  ok(p.card('praise').querySelectorAll('.chip').length === 6 && !p.card('praise').querySelector('.chip i') && p.card('praise').querySelector(p.act('praiseDrop', 'praise', '0')).textContent.includes('Added by you'), 'they can add what sets them apart in their own words');
  p.click(p.act('ok', 'praise'));

  /* slogan */
  ok(Array.from(p.card('slogan').querySelectorAll('.opt')).map(o => o.textContent).join('|') === 'Guaranteed quality craftsmanship|42 years of honest work in DeKalb|No slogan for now', 'slogan options, without source notes');
  p.type('#f-slogan-own', 'Done right');
  ok(p.card('slogan').querySelectorAll('.opt[aria-checked="true"]').length === 0, 'typing your own clears the picks');
  p.click(p.act('ok', 'slogan'));
  ok(p.card('slogan').textContent.includes('Done right'), 'own slogan kept');

  /* about */
  ok(p.card('about').querySelectorAll('p').length >= 3 && !p.card('about').querySelector('textarea'), 'story shown as paragraphs');
  p.click(p.act('ok', 'about'));

  /* design */
  ok(p.card('design').querySelectorAll('.thumb').length === 5 && !p.card('design').querySelector('[data-act="ok"]'), 'five designs, none chosen yet, so nothing to approve');
  ok(p.card('design').querySelectorAll('.thumb-wrap > a.pv-link[target="_blank"][rel="noopener noreferrer"]').length === 5 && p.card('design').querySelector('.thumb[data-v="Fresh"]').parentNode.querySelector('a.pv-link').getAttribute('href') === 'https://titoshomeandtech.com/' && p.card('design').querySelector('.thumb[data-v="Fresh"]').parentNode.querySelector('a.pv-link').textContent.startsWith('Preview a live Fresh site') && !p.card('design').querySelector('.examples') && p.card('design').querySelector('.thumb[data-v="Fresh"] .pv-fresh .img'), 'the link to a live example sits right under each design');
  ok(p.card('design').textContent.includes('Design notes from our call: You want it simple.') && !p.card('design').textContent.includes('We’ll work these into your design.'), 'design notes from the call');
  ok(p.card('design').querySelector('.pv .nm').textContent.includes('Sample Home'), 'previews carry the business name');
  { const shot = p.card('design').querySelector('.thumb[data-v="Fresh"] img.shot');
    const shots = Array.from(p.card('design').querySelectorAll('.thumb img.shot')).map(i => i.getAttribute('src'));
    ok(shot && shot.getAttribute('alt') === '' && shots.join('|') === '/assets/designs/classic.jpg|/assets/designs/bold.jpg|/assets/designs/modern.jpg|/assets/designs/sleek.jpg|/assets/designs/fresh.jpg' && shots.every(u => require('fs').existsSync(require('path').resolve(require('path').dirname(process.argv[2]), '..') + u)), 'every design shows a screenshot of its example site, and the files exist');
    shot.dispatchEvent(new p.w.Event('error'));
    ok(!p.card('design').querySelector('.thumb[data-v="Fresh"] img') && p.card('design').querySelector('.thumb[data-v="Fresh"] .pv-fresh .nm'), 'if the screenshot fails to load, the drawn preview is still there'); }
  p.click(p.act('design', 'design', 'Bold'));
  p.click(p.act('ok', 'design'));

  /* a few quick questions */
  ok(p.card('gaps').querySelector('h2').textContent === 'A few quick questions' && p.card('gaps').textContent.includes('Question 1 of 11') && !p.card('gaps').textContent.includes('minimum for a visit'), 'nine standing questions plus the two we could not answer; pricing is no longer in here');
  ok(!p.card('gaps').querySelector(p.act('gapNext', 'gaps')) && p.card('gaps').querySelector(p.act('gapSkip', 'gaps')).textContent === 'Skip this question' && !p.card('gaps').querySelector('.btn.primary'), 'a blank question has no big button: the way past it is "Skip this question"');
  p.type('#f-gaps-moreOf', 'Bath remodels');
  ok(p.card('gaps').querySelector(p.act('gapNext', 'gaps')) && !p.card('gaps').querySelector(p.act('gapSkip', 'gaps')), 'once it has an answer the button is "Next"');
  p.click(p.act('gapNext', 'gaps'));
  /* the two numbers that turn leads into dollars: a typical job, and how many of 10 inquiries hire them */
  ok(p.card('gaps').textContent.includes('Question 2 of 11') && p.card('gaps').textContent.includes('About how much does a typical job bring in?') && p.card('gaps').textContent.includes('never goes on your website') && p.d.querySelector('#f-gaps-jobValue').getAttribute('inputmode') === 'decimal' && !p.card('gaps').querySelector('.chip'), 'asks what a typical job brings in, says why and that it stays off their website');
  p.type('#f-gaps-jobValue', '$400 to $500');
  p.click(p.act('gapNext', 'gaps'));
  ok(p.card('gaps').textContent.includes('Out of every 10 people who contact you about a job, about how many hire you?') && Array.from(p.card('gaps').querySelectorAll('.chip')).map(c => c.textContent).join('|') === '1|2|3|4|5|6|7|8|9|10' && !p.card('gaps').querySelector('input'), 'asks how many of 10 hire them: one tap, nothing to type');
  p.click(p.act('gapSet', 'gaps', '3'));
  ok(p.card('gaps').querySelector('.chip[aria-pressed="true"]').textContent === '3', 'the number they tapped is marked');
  p.click(p.act('gapNext', 'gaps'));
  p.click(p.act('gapSet', 'gaps', '$2M'));
  p.click(p.act('gapNext', 'gaps'));
  ok(p.card('gaps').textContent.includes('every number if you hold more than one'), 'license question makes room for more than one');
  p.click(p.act('gapSkip', 'gaps'));
  ok(p.card('gaps').textContent.includes('What software or CRM do you use') && p.card('gaps').textContent.includes('we can connect your website to it') && Array.from(p.card('gaps').querySelectorAll('.chip')).map(c => c.textContent).join('|') === 'Jobber|Housecall Pro|Markate|Workiz|QuickBooks|Nothing yet', 'asks which software or CRM they use, and says why');
  p.click(p.act('gapSet', 'gaps', 'Markate'));
  p.click(p.act('gapNext', 'gaps'));
  ok(p.card('gaps').textContent.includes('member of any local or trade groups'), 'asks about memberships and affiliations');
  p.type('#f-gaps-groups', 'Chamber of Commerce');
  p.click(p.act('gapNext', 'gaps'));
  ok(p.card('gaps').textContent.includes('certified installer'), 'asks about certifications');
  p.click(p.act('gapSet', 'gaps', 'None right now'));
  p.click(p.act('gapNext', 'gaps'));
  ok(p.card('gaps').textContent.includes('anything personal you’d like customers to know') && p.card('gaps').textContent.includes('Only what you’re comfortable sharing'), 'asks about the personal side, with no pressure');
  p.click(p.act('gapSkip', 'gaps'));
  ok(p.card('gaps').textContent.includes('Are you still a certified Andersen installer?'), 'business-specific question');
  p.type('#f-gaps-q0', 'Yes');
  p.click(p.act('gapBack', 'gaps'));
  ok(p.card('gaps').textContent.includes('You skipped this one.') && p.card('gaps').querySelector(p.act('gapNext', 'gaps')), 'going back to a skipped question says so, and lets them answer it after all');
  p.click(p.act('gapNext', 'gaps'));
  ok(p.d.querySelector('#f-gaps-q0').value === 'Yes', 'answers survive going back and forth');
  p.click(p.act('gapNext', 'gaps'));
  ok(p.card('gaps').textContent.includes('Question 11 of 11') && !p.card('gaps').querySelector('[data-act="ok"]') && p.card('gaps').querySelector(p.act('gapSkip', 'gaps')), 'the last question, still blank: no Approve yet');
  p.click(p.act('gapSkip', 'gaps'));
  ok(p.card('gaps').querySelector('[data-act="ok"]').textContent === 'Approve', 'Approve shows once every question is answered or skipped on purpose');
  p.click(p.act('ok', 'gaps'));
  ok(p.card('gaps').textContent.includes('8 of 11 answered'), 'the questions can be approved with some skipped: ' + p.card('gaps').querySelector('.sum').textContent);

  /* domain */
  ok(p.card('domain').textContent.includes('samplehomeservices.net') && p.card('domain').textContent.includes('GoDaddy'), 'domain shown as a fact');
  ok(p.card('domain').querySelector('.callout strong').textContent === 'You don’t have to do anything about your domain right now.' && p.card('domain').querySelector('.callout').textContent.includes('we handle the technical part'), 'domain: says plainly that we have it covered');
  ok(p.saved() && p.saved().design.pick === 'Bold', 'progress is kept on the device');
  p.click(p.act('ok', 'domain'));
  ok(p.text().includes('13 of 13 approved') && p.text().includes('All done') && !p.d.querySelector('[data-act="send"]').disabled && p.d.querySelectorAll('section.card.done').length === 13, 'everything approved unlocks send, with every section still in its place');

  /* send */
  p.click(p.act('send'));
  await tick();
  const a = posted ? posted.answers : {};
  ok(posted && posted.action === 'submit' && a.version === 2, 'answers sent');
  ok(a.email === 'joe@example.com' && a.phone === '(815) 555-0106' && a.current_website === 'oldsamplesite.com' && a.mailing_zip === '60115' && a.show_address === true, 'basics, with their choice to show the office address');
  ok(a.facebook === 'facebook.com/sample' && a.google_profile === '' && a.instagram === '' && JSON.stringify(a.not_provided) === JSON.stringify(['google_profile', 'instagram']), 'what they filled in is sent, and so is what they told us they don’t have: ' + JSON.stringify(a.not_provided));
  ok(a.logo_choice === 'Pull from my current website', 'logo');
  ok(JSON.stringify(a.services) === JSON.stringify(['Doors', 'Drywall', 'Painting']) && a.light_trades_only === null && JSON.stringify(a.services_added) === '[]', 'services: ' + JSON.stringify(a.services));
  ok(a.service_details.Doors.smallest_job === '$150' && a.service_details.Drywall.smallest_job === '$200' && a.service_details.Painting.smallest_job === '$250' && a.service_details.Doors.found === '2 reviews' && a.service_details.Drywall.found === '', 'starting price per service, and where each service was found');
  ok(JSON.stringify(a.service_details.Drywall.faqs) === JSON.stringify([{ question: 'Do you match texture?', answer: 'Yes, most of them.', written_by: 'client' }]), 'owner-written question');
  ok(a.service_details.Painting.faqs.length === 1 && a.service_details.Painting.faqs[0].answer === 'Yes. One room or the whole house.' && a.service_details.Painting.faqs[0].written_by === 'drafted' && a.service_details.Painting.photos === 1, 'edited draft kept, switched-off one left out, photo counted');
  ok(a.primary_city_state === 'DeKalb, IL' && JSON.stringify(a.areas) === JSON.stringify(['Sycamore', 'Genoa']) && a.service_area_sentence.startsWith('Serving DeKalb, Sycamore, Genoa'), 'area');
  ok(JSON.stringify(a.featured) === JSON.stringify(['Quality work', 'Repeat customers who have used you for years', 'Cleans up', '42 years in the trades', 'Lifetime <i>warranty</i>']), 'featured: ' + JSON.stringify(a.featured));
  ok(a.slogan === 'Done right' && a.bio === 'I am Joe.\n\nI fix things.' && a.site_design === 'Bold', 'slogan, story, design');
  ok(a.pricing_display === 'each' && a.minimum_fee === '$95' && a.show_prices === true, 'pricing: how they want it shown, and their minimum');
  ok(a.wants_more_of === 'Bath remodels' && a.insured === '$2M' && a.license_number === '' && a.crm === 'Markate' && a.memberships === 'Chamber of Commerce' && a.certifications === 'None right now' && a.personal_notes === '', 'the quick questions');
  ok(a.typical_job_value === '$400 to $500' && a.typical_job_usd === 450 && a.close_rate_of_10 === 3, 'typical job is sent as typed and as one number (the middle of a range), with how many of 10 hire them: ' + JSON.stringify([a.typical_job_value, a.typical_job_usd, a.close_rate_of_10]));
  ok(a.questions.length === 2 && a.questions[0].question === 'Are you still a certified Andersen installer?' && a.questions[0].answer === 'Yes' && a.questions[1].answer === '', 'specific questions');
  ok(a.domain_status === 'I have already purchased a domain.' && a.domain === 'samplehomeservices.net' && a.domain_registrar === 'GoDaddy', 'domain');
  ok(a.signed_off.length === 13 && a.signed_off.indexOf('pricing') === 2 && a.signed_off.indexOf('photos') > -1 && a.team_photos === 0 && a.other_work_photos === 0, 'every section approved');
  ok(p.text().includes('Thanks, Joe! We’ve received your business details.') && p.text().includes('1 to 2 weeks') && p.d.querySelectorAll('section.card').length === 1 && p.d.querySelector('section.card.help#help a.btn').textContent === 'Email your marketing team', 'closing page, with the help card under it');
  ok(p.saved() === null, 'device copy cleared after sending');
  ok(p.d.getElementById('nav').querySelectorAll('a').length === 6 && !p.d.getElementById('nav').querySelector('.locked') && p.d.querySelector('a.btn[href="/?k=' + code + '"]'), 'after sending: the whole menu unlocks, with a way into the portal');

  /* not on a higher plan: no questions per service; starting prices are a short list, and only if they want prices shown */
  {
    let sentN = null;
    const q = await open({ respond: (u, o) => {
      if (o && o.method === 'POST') { const b = JSON.parse(o.body); if (b.action === 'submit') sentN = b; return res({ ok: true }); }
      return res(ready());
    } });
    const ids = () => Array.from(q.d.querySelectorAll('main.list > .card')).map(c => c.id.replace('card-', '')).join(',');
    ok(!q.err && ids() === 'basics,logo,pricing,services,photos,area,praise,slogan,about,design,gaps,domain' && q.text().includes('0 of 12 approved'), 'no service-by-service section until there is something to ask in it: ' + ids() + (q.err ? ' ' + (q.err.stack || q.err) : ''));
    q.click(q.act('priceMode', 'pricing', 'each'));
    ok(ids().includes('services,details,photos') && q.text().includes('0 of 13 approved') && q.card('details').querySelector('h2').textContent === 'Your starting prices', 'choosing a starting price for each service adds the section that asks for them');
    ok(q.card('details').querySelectorAll('.price').length === 3 && !q.card('details').querySelector('.faq, .steps, input[type="file"]') && !q.card('details').textContent.includes('sticking doors'), 'it is one line per service: no drafted questions, no stepping through, no photos');
    q.type('#f-price-0', '$125'); q.type('#f-price-2', '$400');
    q.click(q.act('ok', 'details'));
    ok(q.done('details') && q.card('details').textContent.includes('2 of 3 services with a starting price'), 'prices can be approved with blanks: ' + q.card('details').querySelector('.sum').textContent);
    q.click(q.act('priceMode', 'pricing', 'none'));
    ok(!q.card('details') && q.text().includes('of 12 approved') && !q.card('pricing').querySelector('#f-pricing-min'), 'choosing no pricing takes the price questions away again');
    q.click(q.act('priceMode', 'pricing', 'min'));
    ok(!q.card('details') && q.card('pricing').querySelector('#f-pricing-min'), 'minimum only: just the one number');
    q.type('#f-pricing-min', '$120');
    ok(!q.card('pricing').querySelector('.chip[aria-pressed="true"]'), 'typing an amount clears the quick picks');
    noSocials(q);
    ['pricing', 'basics', 'services', 'photos', 'area', 'praise', 'slogan', 'about'].forEach(id => q.click(q.act('ok', id)));
    q.click(q.act('logoPick', 'logo', 'none')); q.click(q.act('ok', 'logo'));
    q.click(q.act('design', 'design', 'Classic')); q.click(q.act('ok', 'design'));
    skipGaps(q);
    q.click(q.act('ok', 'gaps')); q.click(q.act('ok', 'domain'));
    ok(q.text().includes('12 of 12 approved') && !q.d.querySelector('[data-act="send"]').disabled, 'twelve sections, all approved: ' + ids());
    q.click(q.act('send')); await tick();
    const n = sentN && sentN.answers;
    ok(n && n.pricing_display === 'minimum' && n.minimum_fee === '$120' && n.show_prices === true && n.show_address === false && n.signed_off.indexOf('details') === -1, 'minimum only is sent as such, and the address stays hidden unless they opted in');
    ok(n && Object.keys(n.service_details).length === 3 && Object.keys(n.service_details).every(k => n.service_details[k].smallest_job === '' && n.service_details[k].faqs.length === 0) && n.service_details.Painting.photos === 1, 'no per-service prices or questions are sent for them, but their photos still are');
    // no pricing at all
    let sentX = null;
    const x = await open({ respond: (u, o) => {
      if (o && o.method === 'POST') { const b = JSON.parse(o.body); if (b.action === 'submit') sentX = b; return res({ ok: true }); }
      return res(ready());
    } });
    x.click(x.act('priceMode', 'pricing', 'none'));
    x.type('#f-basics-facebook', 'https://www.facebook.com/samplehome'); x.click(x.act('bSkip', 'basics', 'google')); x.click(x.act('bSkip', 'basics', 'instagram'));
    ['pricing', 'basics', 'services', 'photos', 'area', 'praise', 'slogan', 'about'].forEach(id => x.click(x.act('ok', id)));
    ok(x.card('pricing').textContent.includes('No pricing on your site'), 'no pricing: one tap and approve');
    x.click(x.act('logoPick', 'logo', 'facebook')); x.click(x.act('ok', 'logo'));
    ok(x.done('logo') && x.card('logo').textContent.includes('Using the logo from your Facebook page'), 'logo: taken from their Facebook page');
    // taking the Facebook link back out takes the choice with it, and the section opens again
    x.click(x.act('reopen', 'basics')); x.click(x.act('edit', 'basics')); x.type('#f-basics-facebook', ''); x.click(x.act('saveEdit', 'basics'));
    ok(!x.done('logo') && !x.card('logo').querySelector(x.act('logoPick', 'logo', 'facebook')) && !x.card('logo').querySelector('.opt[aria-checked="true"]') && !x.card('logo').querySelector('[data-act="ok"]'), 'logo: with the Facebook link gone the option goes, and a section approved on it opens again');
    x.type('#f-basics-facebook', 'fb.com/samplehome'); x.click(x.act('ok', 'basics'));
    x.click(x.act('logoPick', 'logo', 'facebook')); x.click(x.act('ok', 'logo'));
    x.click(x.act('design', 'design', 'Classic')); x.click(x.act('ok', 'design'));
    skipGaps(x);
    x.click(x.act('ok', 'gaps')); x.click(x.act('ok', 'domain'));
    x.click(x.act('send')); await tick();
    ok(sentX && sentX.answers.pricing_display === 'none' && sentX.answers.show_prices === false && sentX.answers.minimum_fee === '', 'no pricing is sent as no pricing');
    ok(sentX && sentX.answers.logo_choice === 'Pull from my Facebook page' && sentX.answers.facebook === 'fb.com/samplehome', 'the Facebook logo choice is sent, with the link: ' + (sentX && sentX.answers.logo_choice));
    ok(sentX && sentX.answers.typical_job_value === '' && sentX.answers.typical_job_usd === null && sentX.answers.close_rate_of_10 === null, 'skipping the typical job and jobs-won questions sends blanks, never a made-up number');
    // progress saved before pricing had its own section still loads, and keeps what they had said
    const old = x.saved() || (await (async () => { const z = await open({ respond: () => res(ready()) }); noSocials(z); z.click(z.act('ok', 'basics')); return z.saved(); })());
    delete old.pricing; delete old.photos; delete old.services.added; delete old.praise.own; delete old.basics.showAddr; delete old.basics.ask; delete old.basics.skip; delete old.gaps.skip; old.gaps.hidePrices = true; old.gaps.a.minFee = '$75'; old.t = 5;
    const y = await open({ respond: () => res(ready()), storage: { [KEY]: JSON.stringify(old) } });
    ok(!y.err && y.done('basics') && y.card('pricing') && !y.done('pricing') && y.card('pricing').querySelector('.opt[aria-checked="true"]').dataset.v === 'none' && y.card('photos') && !y.d.querySelector('#f-basics-show'), 'progress saved before these sections existed still loads, with "keep prices off my site" carried over' + (y.err ? ' ' + (y.err.stack || y.err) : ''));
  }

  /* a business we found little about: blanks are asked for where they are, and nothing blank is approved by default */
  {
    const thin = () => { const r = ready(); r.files = [];
      Object.assign(r.prefill, { phone: '', last_name: '', current_website: '', mailing_street: '', mailing_zip: '', bio: '' });
      r.found = { services: [{ name: 'Painting', evidence: 'our call with you' }] }; return r; };
    let sentT = null;
    const t = await open({ respond: (u, o) => {
      if (o && o.method === 'POST') { const b = JSON.parse(o.body); if (b.action === 'submit') sentT = b; return res({ ok: true }); }
      return res(thin());
    } });
    const b = () => t.card('basics');
    const fields = () => Array.from(b().querySelectorAll('input:not([type="checkbox"])')).map(i => i.id.replace('f-basics-', '')).join('|');
    ok(!t.err && Array.from(b().querySelectorAll('.facts dt')).map(x => x.textContent).join('|') === 'Name|Email' && fields() === 'first|last|phone|site|street|city|st|zip|google|facebook|instagram', 'every blank basic is a field in the section, in order: ' + fields() + (t.err ? ' ' + (t.err.stack || t.err) : ''));
    ok(t.d.querySelector('#f-basics-first').value === 'Joe' && t.d.querySelector('#f-basics-city').value === 'DeKalb', 'a half-known one (a first name, a city) arrives with what we have');
    ok(Array.from(b().querySelectorAll(t.act('bSkip', 'basics'))).map(x => x.dataset.v).join('|') === 'site|addr|google|facebook|instagram' && b().querySelector('.gate').textContent.includes('7 still blank.'), 'their name and phone cannot be skipped; the rest can, one tap each');
    ok(b().querySelectorAll('#f-basics-show').length === 1 && b().querySelector('.ask-f #f-basics-show') && b().querySelector('.ask-f').parentNode.textContent.includes('welcome gift'), 'the address note sits with the address fields, once');
    ['site', 'addr', 'google', 'facebook', 'instagram'].forEach(k => t.click(t.act('bSkip', 'basics', k)));
    ok(!b().querySelector('[data-act="ok"]') && b().querySelector('.gate').textContent.includes('2 still blank.') && !b().querySelector('.gate').textContent.includes('tap the button') && t.d.querySelector('#f-basics-city').value === '', 'with only must-haves left, it says to fill them in; skipping the address clears what was half there');
    t.type('#f-basics-last', 'Sample'); t.type('#f-basics-phone', '815-555-0106');
    ok(b().querySelector('[data-act="ok"]'), 'filling in the must-haves brings Approve up');
    t.click(t.act('ok', 'basics'));
    ok(t.done('basics'), 'basics approved');
    t.click(t.act('reopen', 'basics'));
    ok(Array.from(b().querySelectorAll('.facts dt')).map(x => x.textContent).join('|') === 'Name|Owner|Phone|Email' && fields() === 'site|street|city|st|zip|google|facebook|instagram' && b().querySelectorAll('.chip[aria-pressed="true"]').length === 5 && b().querySelector('[data-act="ok"]'), 'reopened: what they filled in has joined the facts, and what they skipped is still there to change their mind on');
    t.click(t.act('ok', 'basics'));
    // photos, what sets you apart and the slogan have nothing in them, so none shows a big Approve
    ok(!t.card('photos').querySelector('[data-act="ok"]') && t.card('photos').querySelector(t.act('later', 'photos')).textContent === 'I’ll send photos later' && !t.card('photos').querySelector('.btn.primary'), 'photos, none yet: the way on is "I’ll send photos later", not a big Approve');
    t.click(t.act('later', 'photos'));
    ok(t.done('photos') && t.card('photos').textContent.includes('None yet. You can send them later.'), 'and that folds the section up like any other');
    ok(!t.card('praise').querySelector('[data-act="ok"]') && t.card('praise').querySelector(t.act('later', 'praise')).textContent === 'Skip this for now', 'what sets you apart, empty: no Approve');
    t.type('#f-praise-draft', 'Same-day callbacks'); t.click(t.act('praiseAdd', 'praise'));
    ok(t.card('praise').querySelector('[data-act="ok"]') && !t.card('praise').querySelector(t.act('later', 'praise')), 'adding one brings Approve up');
    t.click(t.act('ok', 'praise'));
    ok(!t.card('slogan').querySelector('[data-act="ok"]') && !t.card('slogan').querySelector('.opt[aria-checked="true"]') && t.card('slogan').querySelector('.gate').textContent === 'Type a slogan, or tap “No slogan for now”.', 'slogan, none found: nothing is picked for them and there is no Approve');
    t.type('#f-slogan-own', 'Done right');
    ok(t.card('slogan').querySelector('[data-act="ok"]'), 'typing a slogan brings Approve up');
    t.type('#f-slogan-own', '');
    ok(!t.card('slogan').querySelector('[data-act="ok"]'), 'and clearing it takes Approve away');
    t.click(t.act('slogan', 'slogan', '-2'));
    ok(t.card('slogan').querySelector('[data-act="ok"]'), '"No slogan for now" is an answer');
    t.click(t.act('ok', 'slogan'));
    ok(t.card('services').querySelector('[data-act="ok"]').textContent === 'Approve', 'a section with what it needs still shows Approve');
    t.click(t.act('svc', 'services', 'Painting'));
    ok(!t.card('services').querySelector('[data-act="ok"]') && t.card('services').textContent.includes('None yet. Tap any service below to add it.'), 'services, none picked: no Approve');
    t.click(t.act('svc', 'services', 'Painting'));
    // finish and send: what they said they don't have goes along
    t.click(t.act('priceMode', 'pricing', 'none'));
    ['pricing', 'services', 'area'].forEach(id => t.click(t.act('ok', id)));
    t.click(t.act('logoPick', 'logo', 'none')); t.click(t.act('ok', 'logo'));
    t.type('#f-about-text', 'I fix things.'); t.click(t.act('saveEdit', 'about')); t.click(t.act('ok', 'about'));
    t.click(t.act('design', 'design', 'Classic')); t.click(t.act('ok', 'design'));
    skipGaps(t); t.click(t.act('ok', 'gaps')); t.click(t.act('ok', 'domain'));
    ok(!t.d.querySelector('[data-act="send"]').disabled, 'everything settled: send unlocks: ' + t.d.getElementById('send').textContent.slice(0, 60));
    t.click(t.act('send')); await tick();
    const n = sentT && sentT.answers;
    ok(n && JSON.stringify(n.not_provided) === JSON.stringify(['current_website', 'mailing_address', 'google_profile', 'facebook', 'instagram']) && n.last_name === 'Sample' && n.mailing_city === '' && n.slogan === '' && JSON.stringify(n.featured) === JSON.stringify(['Same-day callbacks']), 'sent: what they don’t have, by name: ' + JSON.stringify(n && n.not_provided));
  }
  /* progress saved before blanks had to be settled: the quick questions point at the first one never answered */
  {
    const z = await open({ respond: () => res(ready()) });
    z.type('#f-gaps-moreOf', 'Decks'); z.click(z.act('gapNext', 'gaps'));
    const old = z.saved(); old.gaps.step = 10; delete old.gaps.skip; delete old.basics.ask; delete old.basics.skip; old.t = Date.now() + 1000;
    const y = await open({ respond: () => res(ready()), storage: { [KEY]: JSON.stringify(old) } });
    ok(!y.err && y.card('gaps').textContent.includes('Question 11 of 11') && !y.card('gaps').querySelector('[data-act="ok"]'), 'old progress on the last question: no Approve while earlier ones are blank' + (y.err ? ' ' + (y.err.stack || y.err) : ''));
    y.click(y.act('gapSkip', 'gaps'));
    ok(y.card('gaps').querySelector(y.act('gapMissed', 'gaps')).textContent === 'Go to the question you missed' && !y.card('gaps').querySelector('[data-act="ok"]'), 'it offers the way to the one they missed');
    y.click(y.act('gapMissed', 'gaps'));
    ok(y.card('gaps').textContent.includes('Question 2 of 11'), 'and takes them to the first blank one');
    ok(y.card('basics').querySelectorAll(y.act('bSkip', 'basics')).length === 3 && !y.card('basics').querySelector('[data-act="ok"]'), 'the basics in old progress ask for their blanks too');
  }

  /* progress comes back, a failed send keeps everything */
  const st = JSON.stringify(Object.assign({}, (await (async () => { const q = await open({ respond: () => res(ready()) }); noSocials(q); q.click(q.act('ok', 'basics')); q.click(q.act('design', 'design', 'Sleek')); return q.saved(); })())));
  p = await open({ respond: (u, o) => (o && o.method === 'POST') ? Promise.reject(new Error('offline')) : res(ready()), storage: { [KEY]: st } });
  ok(p.done('basics') && p.text().includes('1 of 12 approved') && p.card('design').querySelector('.thumb[aria-checked="true"]').dataset.v === 'Sleek', 'saved progress restored');
  p = await open({ respond: () => res(ready()), storage: { [KEY]: '{"v":2,"basics":"junk"}' } });
  ok(!p.err && p.text().includes('0 of 12 approved'), 'a damaged saved copy is ignored');

  /* an existing client who is not locked keeps the full menu */
  p = await open({ respond: () => res(Object.assign(ready(), { locked: false })) });
  ok(p.d.getElementById('nav').querySelectorAll('a').length === 6 && !p.d.getElementById('send').textContent.includes('unlocks the rest'), 'not locked: full menu, no unlock line');
  p = await open({ respond: () => res({ state: 'preparing', locked: true, first_name: 'Joe', business_name: 'Sample Home Services' }) });
  ok(p.d.getElementById('nav').querySelectorAll('.locked').length === 3 && p.d.getElementById('nav').querySelector('a[href="/services/?k=' + code + '"]') && p.text().includes('gathering your business details'), 'locked while we are still researching, with Your services open');

  /* an existing client's setup page: only prices, questions and photos, for the services on their site */
  let sent2 = null;
  p = await open({ respond: (u, o) => {
    if (o && o.method === 'POST') { sent2 = JSON.parse(o.body); return res({ ok: true }); }
    return res({ state: 'ready', researched: true, locked: false, kind: 'setup', first_name: 'Sam', pro: true,
      setup: { services: ['Drywall Repair', 'Light Plumbing', 'Landscape Irrigation'], have_photos: ['Light Plumbing'], done: ['Hero photo', 'Google Business Profile access'], need: ['faqs', 'pricing', 'service_photos'] },
      prefill: { business_name: 'Sample Handyman Solutions', first_name: 'Sam', email: 'sam@example.com', phone: '2096789050' },
      found: { service_faqs: ['Drywall Repair | Do you match texture? | Yes, most textures.', 'Landscape Irrigation | Do you fix sprinklers? | Yes.'], questions: ['ignored in setup?'] },
      service_list: SERVICES, files: [] });
  } });
  ok(!p.err && p.d.querySelectorAll('section.card').length === 1 && p.card('details') && p.d.getElementById('nav').querySelectorAll('a').length === 6, 'setup: one card, full menu' + (p.err ? ' ' + (p.err.stack || p.err) : ''));
  ok(steps() === '1. Drywall Repair*|2. Light Plumbing|3. Landscape Irrigation' && p.text().includes('0 of 3 services done') && p.d.querySelectorAll('.inch').length === 3, 'setup: their own service names, progress counted in services');
  ok(Array.from(p.d.querySelectorAll('.taken li')).map(l => l.textContent).join('|') === 'Hero photo|Google Business Profile access' && !p.d.querySelector('.taken button') && p.d.querySelector('.taken').parentNode.querySelector('h2').textContent === 'Already on file' && p.d.getElementById('card-team'), 'setup: what we already have is listed, and the team photos keep their own box here');
  ok(p.card('details').textContent.includes('We don’t have any yet') && p.card('details').textContent.includes('2 of your 3 services still need photos') && p.card('details').textContent.includes('Starting at') && p.card('details').querySelectorAll('.faq:not(.add)').length === 1, 'setup: starting-at price, drafted question, photos needed');
  ok(p.d.querySelector('[data-act="send"]').disabled && p.d.getElementById('send').textContent.includes('3 services left to finish'), 'setup: send waits for every service');
  p.click(p.act('dPrice', 'details', '$150')); p.click(p.act('dNext', 'details'));
  ok(p.card('details').textContent.includes('We already have photos for this service'), 'setup: says when we already have photos');
  p.click(p.act('dPrice', 'details', '$250')); p.click(p.act('dNext', 'details'));
  p.type('#f-details-custom', '$95');
  p.click(p.act('ok', 'details'));
  ok(p.text().includes('3 of 3 services done') && !p.d.querySelector('[data-act="send"]').disabled && p.done('details'), 'setup: all services done unlocks send');
  p.click(p.act('send')); await tick();
  ok(sent2 && sent2.answers.kind === 'setup' && JSON.stringify(sent2.answers.services) === JSON.stringify(['Drywall Repair', 'Light Plumbing', 'Landscape Irrigation']) && sent2.answers.service_details['Landscape Irrigation'].smallest_job === '$95' && sent2.answers.service_details['Drywall Repair'].faqs.length === 1, 'setup: answers sent with their own service names');
  ok(p.text().includes('We’ll add the prices, questions and photos you’ve approved to your website') && !p.text().includes('first draft'), 'setup: closing page fits an existing client');

  /* domain paths */
  p = await open({ respond: () => res(ready()) });
  p.click(p.act('domWrong', 'domain'));
  p.type('#f-domain-fix', 'https://www.newsamplesite.com/');
  p.click(p.act('ok', 'domain'));
  ok(p.done('domain') && p.card('domain').textContent.includes('newsamplesite.com') && !p.card('domain').textContent.includes('GoDaddy'), 'corrected domain, old registrar dropped');
  p.click(p.act('reopen', 'domain'));
  p.click(p.act('domHelp', 'domain'));
  p.click(p.act('ok', 'domain'));
  ok(p.card('domain').textContent.includes('We’ll help you choose one'), 'needs help choosing a domain');

  /* an existing client checking only the FAQs we drafted: every service on one page, no prices, no photos */
  {
    const FAQ_CHECK = {
      setup: { services: ['Drywall Repair', 'Light <b>Plumbing</b>', 'Gate Repair'], parts: ['faqs'], done: [] },
      prefill: { business_name: 'Sample Handyman Solutions', first_name: 'Sam' },
      found: { service_faqs: ['Drywall Repair | Do you match texture? | Yes, most textures.', 'Drywall Repair | Will it be painted? | Ask us.', 'Light <b>Plumbing</b> | Do you fix faucets? | Yes.'] },
      common_questions: [{ key: 'payment', question: 'How can I pay?', options: ['Card, check or cash', 'Check or cash only'], hint: 'Anything else?' }, { key: 'hours', question: 'What are your hours?', options: [], hint: '' }],
      service_list: [], files: [] };
    let sentF = null;
    const q = await open({ respond: (u, o) => {
      if (o && o.method === 'POST') { const b = JSON.parse(o.body); if (b.action === 'submit') sentF = b; return res({ ok: true }); }
      return res(Object.assign({ state: 'ready', researched: true, locked: false, kind: 'setup', first_name: 'Sam', pro: true }, FAQ_CHECK));
    } });
    const FAQ_UNUSED = (() => { return ({
        setup: { services: ['Drywall Repair', 'Light <b>Plumbing</b>', 'Gate Repair'], parts: ['faqs'], done: [] },
      }); })();
    const c = () => q.card('details');
    ok(!q.err && q.d.querySelectorAll('section.card').length === 1 && c().querySelector('h2').textContent === 'Your questions and answers' && q.text().includes('Sam, we drafted your FAQs.'), 'faq page: one card, plainly about FAQs' + (q.err ? ' ' + (q.err.stack || q.err) : ''));
    ok(c().querySelectorAll('.cq').length === 2 && c().textContent.includes('About your business') && c().textContent.includes('About each service') && !q.card('common'), 'faq page: the questions every customer asks come first, in the same card');
    q.click(q.act('cq', 'common', '0:0')); q.type('#f-cq-0', 'Zelle too');
    ok(c().querySelectorAll('h3.sub').length === 6 && c().querySelectorAll('.faq:not(.add)').length === 3 && !c().querySelector('.steps') && !c().querySelector('[data-act="dPrice"]') && !c().querySelector('input[type="file"]') && !q.card('team') && !q.card('photos') && !c().querySelector('h3 b'), 'faq page: every service at once, no prices, no photos');
    ok(c().textContent.includes('No questions drafted for this one yet') && q.d.querySelector('[data-act="send"]').disabled && q.d.getElementById('send').textContent.includes('One step left'), 'faq page: says when a service has none, and send waits for the sign-off');
    q.type('#f-fq-0-1', 'Yes, we prime and paint the patch.');
    q.click(q.act('fqToggle', 'details', '1:0'));
    ok(c().querySelector('#f-fq-0-1').value === 'Yes, we prime and paint the patch.' && c().querySelector(q.act('fqToggle', 'details', '2:0')) === null && c().querySelector(q.act('fqToggle', 'details', '1:0')).textContent === 'Put this one back on my site' && c().querySelectorAll('.faq.off .faq-state').length === 1, 'faq page: answers can be edited and questions left off, and it says which are going on the site');
    const pick = q.d.querySelector('#f-details-dsvc'); pick.value = '2'; pick.dispatchEvent(new q.w.Event('input', { bubbles: true }));
    q.type('#f-details-dq', 'Do you fix sagging gates?'); q.type('#f-details-da', 'Yes.');
    q.click(q.act('fqAdd', 'details'));
    ok(c().querySelectorAll('.faq:not(.add)').length === 4 && c().querySelector('#f-fq-2-0').value === 'Yes.', 'faq page: they can add their own question to any service');
    q.click(q.act('ok', 'details'));
    ok(q.done('details') && q.text().includes('3 of 3 services checked') && q.card('details').textContent.includes('3 questions for your 3 services') && !q.d.querySelector('[data-act="send"]').disabled && q.d.querySelector('[data-act="send"]').textContent === 'Send my FAQs', 'faq page: one sign-off covers every service');
    q.click(q.act('send')); await tick();
    const a = sentF && sentF.answers;
    ok(a && a.common_faqs.length === 1 && a.common_faqs[0].key === 'payment' && a.common_faqs[0].answer === 'Card, check or cash. Zelle too' && a.common_faqs[0].choice === 'Card, check or cash' && a.common_faqs[0].detail === 'Zelle too', 'faq page: the business questions are sent with the service ones');
    ok(a && a.kind === 'setup' && JSON.stringify(a.parts) === '["faqs"]' && a.service_details['Drywall Repair'].faqs[1].answer === 'Yes, we prime and paint the patch.' && a.service_details['Drywall Repair'].smallest_job === '' && a.service_details['Light <b>Plumbing</b>'].faqs.length === 0 && a.service_details['Gate Repair'].faqs[0].written_by === 'client', 'faq page: sends the checked questions, marked as drafted or their own');
    ok(q.text().includes('We’ll add your approved questions and answers to your website.') && !q.text().includes('prices, questions and photos'), 'faq page: closing page fits');
    // not on a higher plan: the same page is the general questions only
    { let sentG = null;
      const g = await open({ respond: (u, o) => {
        if (o && o.method === 'POST') { const b = JSON.parse(o.body); if (b.action === 'submit') sentG = b; return res({ ok: true }); }
        return res(Object.assign({ state: 'ready', researched: true, locked: false, kind: 'setup', first_name: 'Sam' }, FAQ_CHECK));
      } });
      const gc = () => g.card('details');
      ok(!g.err && gc().querySelectorAll('.cq').length === 2 && !gc().querySelector('.faq') && !gc().textContent.includes('About each service') && !gc().textContent.includes('Do you match texture?') && g.text().includes('the questions customers ask most') && g.text().includes('0 of 1 approved'), 'faq page, not on a higher plan: the general questions only, none per service' + (g.err ? ' ' + (g.err.stack || g.err) : ''));
      g.click(g.act('cq', 'common', '0:1'));
      g.click(g.act('ok', 'details'));
      ok(g.done('details') && g.text().includes('1 of 1 approved') && g.card('details').textContent.includes('1 of 2 answered') && !g.d.querySelector('[data-act="send"]').disabled, 'faq page, not on a higher plan: one approval, then send');
      g.click(g.act('send')); await tick();
      ok(sentG && sentG.answers.common_faqs.length === 1 && sentG.answers.common_faqs[0].answer === 'Check or cash only' && Object.keys(sentG.answers.service_details).every(k => sentG.answers.service_details[k].faqs.length === 0), 'faq page, not on a higher plan: no service questions are sent'); }
    // asked the general questions only, and started over by the team
    { const ASK = Object.assign({}, FAQ_CHECK, { setup: Object.assign({}, FAQ_CHECK.setup, { service_faqs: false }) });
      const g = await open({ respond: () => res(Object.assign({ state: 'ready', researched: true, locked: false, kind: 'setup', first_name: 'Sam', pro: false }, ASK)) });
      ok(!g.err && g.text().includes('Sam, answer your customers’ top questions.') && !g.text().includes('drafted your FAQs') && !g.d.querySelector('.faq') && g.text().includes('0 of 1 approved'), 'faq page, general questions only: it asks, and does not claim drafts');
      g.click(g.act('cq', 'common', '0:1'));
      const old = Object.assign({}, g.saved(), { t: 1000 });
      const reopen = (reset) => open({ storage: { [KEY]: JSON.stringify(old) }, respond: () => res(Object.assign({ state: 'ready', researched: true, locked: false, kind: 'setup', first_name: 'Sam', pro: false }, ASK, { setup: Object.assign({}, ASK.setup, reset ? { draft_reset_at: reset } : {}) })) });
      const kept = await reopen(0), dropped = await reopen(2000);
      ok(kept.d.querySelectorAll('.cq [aria-pressed="true"]').length === 1 && dropped.d.querySelectorAll('.cq [aria-pressed="true"]').length === 0 && !dropped.saved(), 'faq page: starting over drops answers saved earlier on the device, and only then');
      const prof = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'data/profile.json'), 'utf8'));
      prof.setup = Object.assign({}, prof.setup, { service_faqs: false }); prof.pro = false;
      const v = await open({ respond: () => res(prof) });
      ok(!v.err && v.d.querySelector('.banner h2').textContent === 'Answer your customers’ top questions' && v.d.querySelector('#p-faqs a.btn').textContent === 'Answer your FAQs' && !v.text().includes('We’ve drafted'), 'profile, general questions only: it asks for answers and does not claim drafts' + (v.err ? ' ' + v.err : '')); }
    const back = await open({ respond: () => res({ state: 'submitted', first_name: 'Sam', business_name: 'Sample Handyman Solutions', submitted_on: '2026-12-02', kind: 'setup', setup: { services: ['Drywall Repair'], parts: ['faqs'] }, answers: a, files: [] }) });
    ok(!back.err && back.text().includes('These are the details you submitted on Dec 2. We’ll add them to your website.') && back.text().includes('Will it be painted?') && back.text().includes('Yes, we prime and paint the patch.') && back.text().includes('Do you fix sagging gates?') && back.text().includes('How can I pay?') && back.text().includes('Card, check or cash. Zelle too') && !back.text().includes('Your domain') && !back.text().includes('Do you fix faucets?') && !back.d.querySelector('main b'), 'faq page: afterwards the page shows the questions they sent, and nothing about a new site');
  }

  /* uploads */
  let putTo = null, asked = null;
  p = await open({ respond: (u, o) => {
    if (o && o.method === 'PUT') { putTo = u; return res({}, 200); }
    if (o && o.method === 'POST') {
      const b = JSON.parse(o.body);
      if (b.action === 'upload_url') { asked = b; return b.name === 'bad.exe' ? res({ error: 'file_type' }, 400) : res({ ok: true, file_id: 'f1', upload_url: 'https://storage.test/put?token=t', name: b.name }); }
      return res({ ok: true });
    }
    return res(ready());
  } });
  const fake = async (sel, list) => {
    const input = p.d.querySelector(sel);
    Object.defineProperty(input, 'files', { configurable: true, value: list });
    input.dispatchEvent(new p.w.Event('change', { bubbles: true })); await tick();
  };
  await fake('#f-logo-file', [{ name: 'logo.png', size: 5000, type: 'image/png' }]);
  ok(putTo === 'https://storage.test/put?token=t' && asked.kind === 'logo' && p.card('logo').textContent.includes('Uploaded'), 'logo goes straight to storage');
  ok(!p.card('logo').querySelector('[data-act="ok"]').disabled, 'logo can be signed off once uploaded');
  p.click(p.act('ok', 'logo'));
  ok(p.card('logo').textContent.includes('Your upload: logo.png'), 'logo summary names the upload');
  await fake('#f-photos-s0', [{ name: 'door1.jpg', size: 9000, type: 'image/jpeg' }, { name: 'bad.exe', size: 10, type: '' }, { name: 'huge.jpg', size: 30 * 1024 * 1024, type: 'image/jpeg' }]);
  ok(asked.kind === 'photo' && p.card('photos').textContent.includes('This file type isn’t supported.') && p.card('photos').textContent.includes('File is over 25 MB.'), 'photo problems are explained');
  ok(p.calls.some(c => c.o && c.o.method === 'POST' && JSON.parse(c.o.body).label === 'Doors'), 'service photos are tagged with their service');
  const before = p.calls.length;
  p.click(p.card('photos').querySelector('[data-act="rmFile"]')); await tick();
  ok(p.calls.length === before + 1 && JSON.parse(p.calls[before].o.body).action === 'remove_file', 'Remove tells the server');

  /* your photos: a box for each service, one for other work, one for the team; a photo can be moved between them */
  {
    const posts = [];
    const q = await open({ respond: (u, o) => {
      if (o && o.method === 'POST') { const b = JSON.parse(o.body); posts.push(b); return res(b.action === 'upload_url' ? { ok: true, file_id: '22222222-2222-2222-2222-222222222222', upload_url: 'https://storage.test/put', name: b.name } : { ok: true }); }
      if (o && o.method === 'PUT') return res({});
      return res(ready());
    } });
    const card = () => q.card('photos');
    const box = id => q.d.querySelector('#' + id).closest('.pbox');
    const change = (sel, v) => { const n = q.d.querySelector(sel); n.value = v; n.dispatchEvent(new q.w.Event('change', { bubbles: true })); };
    ok(!q.err && card() && card().querySelector('h2').textContent === 'Your photos' && card().querySelectorAll('.ptile').length === 1 && box('f-photos-s1').querySelector('h4').textContent === 'Painting' && box('f-photos-s1').querySelector('select.tag').value === 'Painting', 'the photo already on file sits in its service\'s box' + (q.err ? ' ' + (q.err.stack || q.err) : ''));
    const input = q.d.querySelector('#f-photos-other');
    Object.defineProperty(input, 'files', { configurable: true, value: [{ name: 'job <b>1</b>.jpg', size: 9000, type: 'image/jpeg' }] });
    input.dispatchEvent(new q.w.Event('change', { bubbles: true })); await tick();
    const up = posts.find(b => b.action === 'upload_url');
    ok(up && up.kind === 'photo' && up.label === '' && card().querySelectorAll('.ptile').length === 2 && box('f-photos-other').querySelectorAll('.ptile').length === 1 && box('f-photos-other').querySelector('select.tag').value === '' && !card().querySelector('.ptile b') && !card().textContent.includes('still need'), 'a general photo of their work has a box of its own, and nothing nags them to match it');
    change('#f-tag-1', 'Doors'); await tick();
    const lab = posts.filter(b => b.action === 'label_file');
    ok(lab.length === 1 && lab[0].file_id === '22222222-2222-2222-2222-222222222222' && lab[0].label === 'Doors' && box('f-photos-s0').querySelectorAll('.ptile').length === 1 && box('f-photos-other').querySelectorAll('.ptile').length === 0, 'moving a photo to a service tells the server and moves it to that box');
    change('#f-tag-0', 'Team'); await tick();
    ok(posts.filter(b => b.action === 'label_file').pop().label === 'Team' && box('f-photos-team').querySelectorAll('.ptile').length === 1 && box('f-photos-s1').querySelectorAll('.ptile').length === 0, 'a photo of them and their team moves to that box');
    change('#f-tag-0', ''); await tick();
    ok(posts.filter(b => b.action === 'label_file').pop().label === '' && box('f-photos-other').querySelectorAll('.ptile').length === 1, 'and can be moved to the general box');
    const team = q.d.querySelector('#f-photos-team');
    Object.defineProperty(team, 'files', { configurable: true, value: [{ name: 'truck.jpg', size: 9000, type: 'image/jpeg' }] });
    team.dispatchEvent(new q.w.Event('change', { bubbles: true })); await tick();
    ok(posts.filter(b => b.action === 'upload_url').pop().label === 'Team' && box('f-photos-team').querySelectorAll('.ptile').length === 1, 'the team box uploads straight into it');
  }

  /* the questions every customer asks, whatever the service */
  {
    const CQ = [
      { key: 'lead_time', question: 'How soon can you come out?', options: ['Usually within a few days', 'About a week'], hint: 'Do you take same-day or emergency jobs?' },
      { key: 'hours', question: 'What are your <b>hours</b>?', options: [], hint: 'For example: Monday to Friday 8 to 5' },
      { key: 'discounts', question: 'Do you offer senior or military discounts?', options: ['Yes', 'No'], hint: 'If yes, how much?' },
      { key: 'BAD KEY', question: 'ignored', options: [] }];
    const q = await open({ respond: () => res(Object.assign(ready(), { common_questions: CQ })) });
    const ids = Array.from(q.d.querySelectorAll('main.list > .card')).map(c => c.id);
    const c = () => q.card('common');
    ok(!q.err && ids.indexOf('card-common') === ids.indexOf('card-gaps') + 1 && q.text().includes('0 of 13 approved') && c().querySelector('h2').textContent === 'Frequently asked questions' && c().querySelector('.lead').textContent === 'Your answers become the FAQ page on your website.' && c().querySelectorAll('.cq').length === 3 && !c().querySelector('.cq b'), 'the general questions get their own section, called what it is: frequently asked questions' + (q.err ? ' ' + (q.err.stack || q.err) : ''));
    ok(!c().querySelector('[data-act="ok"]') && c().querySelector('.gate').textContent.includes('3 of 3 still blank.') && c().querySelector(q.act('cqSkip', 'common')).textContent === 'Leave those 3 blank', 'with questions still blank there is no Approve: leaving them blank is a choice they make');
    q.click(q.act('cq', 'common', '0:1'));
    q.type('#f-cq-0', 'Same day for leaks');
    { const box = q.d.querySelector('#f-cq-1');
      q.type('#f-cq-1', 'Mon to Fri, 8 to 5');
      ok(q.d.querySelector('#f-cq-1') === box && c().querySelector('.gate').textContent.includes('1 of 3 still blank.'), 'the count follows their typing without re-drawing the answer box'); }
    q.click(q.act('cq', 'common', '2:0')); q.click(q.act('cq', 'common', '2:0'));
    ok(c().querySelector(q.act('cq', 'common', '0:1')).getAttribute('aria-pressed') === 'true' && c().querySelector('#f-cq-0').value === 'Same day for leaks' && c().querySelector(q.act('cq', 'common', '2:0')).getAttribute('aria-pressed') === 'false', 'a quick answer can be tapped, added to, and untapped');
    ok(!c().querySelector('[data-act="ok"]') && c().querySelector(q.act('cqSkip', 'common')).textContent === 'Leave that one blank', 'one still blank: still no Approve');
    q.click(q.act('cqSkip', 'common'));
    ok(c().querySelector('[data-act="ok"]').textContent === 'Approve' && !c().querySelector('.todo'), 'saying the blank is on purpose brings Approve up');
    q.click(q.act('ok', 'common'));
    ok(q.done('common') && q.card('common').textContent.includes('2 of 3 answered'), 'the card can be signed off with a blank left on purpose: ' + q.card('common').querySelector('.sum').textContent);
    const st = q.saved();
    ok(st.common.a.lead_time.pick === 'About a week' && st.common.a.hours.text === 'Mon to Fri, 8 to 5', 'common answers are kept with the rest of their progress');
    // answers we found on their website arrive filled in, marked, and become theirs once changed
    const q3 = await open({ respond: () => res(Object.assign(ready(), { common_questions: CQ, found: Object.assign({}, ready().found, { common_faqs: ['lead_time | About a week | We book about a week out.', 'hours |  | Monday to Friday, 8 to 5', 'discounts | Maybe | ', 'nope | Yes | x', 'lead_time | Usually within a few days | duplicate'] }) })) });
    const c3 = () => q3.card('common');
    ok(!q3.err && c3().querySelector(q3.act('cq', 'common', '0:1')).getAttribute('aria-pressed') === 'true' && c3().querySelector('#f-cq-0').value === 'We book about a week out.' && c3().querySelector('#f-cq-1').value === 'Monday to Friday, 8 to 5' && c3().querySelectorAll('.cq-found').length === 2 && c3().querySelector('.src').textContent === 'We’ve filled in what we found on your website and listings' && c3().querySelector('.cq-found').textContent === 'We found this on your website or listings. Correct it if it isn’t accurate.', 'answers found on their website arrive filled in and marked; bad ones are dropped' + (q3.err ? ' ' + (q3.err.stack || q3.err) : ''));
    q3.type('#f-cq-1', 'Monday to Saturday');
    ok(c3().querySelectorAll('.cq-found').length === 1 && q3.saved().common.a.hours.found === false && q3.saved().common.a.lead_time.found === true, 'changing a found answer makes it theirs');
    // progress saved before this card existed still loads
    const old = JSON.parse(JSON.stringify(st)); delete old.common; old.t = 5;
    const q2 = await open({ respond: () => res(Object.assign(ready(), { common_questions: CQ })), storage: { [KEY]: JSON.stringify(old) } });
    ok(!q2.err && q2.card('common') && !q2.done('common') && q2.card('common').querySelectorAll('.cq').length === 3, 'progress saved before this card existed still loads' + (q2.err ? ' ' + (q2.err.stack || q2.err) : ''));
  }

  /* photos we found on their website arrive matched to a service, with a preview */
  {
    const store = 'https://ofrfuxsjaijetceldrmv.supabase.co/storage/v1/object/sign/onboarding-uploads/';
    const posts = [];
    const q = await open({ respond: (u, o) => {
      if (o && o.method === 'POST') { posts.push(JSON.parse(o.body)); return res({ ok: true }); }
      return res(Object.assign(ready(), { files: [
        { file_id: '33333333-3333-3333-3333-333333333331', kind: 'photo', label: 'Painting', name: 'deck <b>1</b>.jpg', source: 'website', url: store + 'p/photo/a.jpg?token=t1' },
        { file_id: '33333333-3333-3333-3333-333333333332', kind: 'photo', label: '', name: 'crew.jpg', source: 'website', url: 'https://elsewhere.example/x.jpg' },
        { file_id: '33333333-3333-3333-3333-333333333333', kind: 'photo', label: 'Painting', name: 'mine.jpg', source: '', url: store + 'p/photo/c.jpg?token=t3' }] }));
    } });
    const card = q.card('photos'), tiles = Array.from(card.querySelectorAll('.ptile'));
    ok(!q.err && card.querySelector('.lead').textContent.startsWith('We found 2 photos on your website and sorted them by service.') && tiles.length === 3, 'photo card says what we found on their website' + (q.err ? ' ' + (q.err.stack || q.err) : ''));
    { const ids = Array.from(q.d.querySelectorAll('main.list > .card')).map(c => c.id);
      ok(ids.indexOf('card-photos') === ids.indexOf('card-services') + 1 && q.d.querySelector('.found-note').textContent.startsWith('We also found 2 photos on your website.') && q.d.querySelector('.found-note [data-act="toPhotos"]'), 'found photos are announced at the top, and the photo card sits right after the services: ' + ids.join(',')); }
    ok(tiles[0].querySelector('img.pimg').getAttribute('src') === store + 'p/photo/a.jpg?token=t1' && tiles[0].textContent.includes('From your website') && tiles[0].querySelector('[data-act="rmFile"]').textContent === 'Not my work' && tiles[0].querySelector('select.tag').value === 'Painting', 'a found photo shows its picture, where it came from, our guess, and a way to say it is not theirs');
    ok(!tiles[2].querySelector('img') && tiles[2].querySelector('.ph').textContent === 'crew.jpg' && tiles[2].querySelector('select.tag').value === '' && tiles[2].closest('.pbox').querySelector('h4').textContent === 'Other photos of your work', 'a picture address that is not our storage is never loaded; a photo we could not match waits in the general box');
    ok(tiles[1].querySelector('img.pimg') && !tiles[1].textContent.includes('From your website') && tiles[1].querySelector('[data-act="rmFile"]').textContent === 'Remove', 'their own uploads get a preview too, with a plain Remove');
    tiles[0].querySelector('img').dispatchEvent(new q.w.Event('error'));
    ok(!q.card('photos').querySelector('.ptile img[src*="a.jpg"]') && q.card('photos').querySelector('.ptile .ph').textContent === 'deck <b>1</b>.jpg' && !q.card('photos').querySelector('.ptile b'), 'a preview that will not load falls back to the file name');
    q.click(q.card('photos').querySelector('[data-act="rmFile"]')); await tick();
    ok(posts.some(b => b.action === 'remove_file' && b.file_id === '33333333-3333-3333-3333-333333333331') && q.card('photos').querySelectorAll('.ptile').length === 2, '"Not my work" removes the photo for good');
  }

  /* progress is also kept in our database, so they can switch devices */
  {
    const base = await (async () => { const z = await open({ respond: () => res(ready()) }); noSocials(z); z.click(z.act('ok', 'basics')); return z.saved(); })();
    ok(base && base.t > 0, 'saved progress carries the time it was saved');
    const ours = Object.assign(JSON.parse(JSON.stringify(base)), { t: 5000 });
    let q = await open({ respond: () => res(Object.assign(ready(), { draft: ours })) });
    ok(!q.err && q.done('basics') && q.text().includes('1 of 12 approved'), 'progress saved in our database comes back on a new device');
    const newer = JSON.parse(JSON.stringify(ours)); newer.t = 9000; newer.design.pick = 'Sleek';
    q = await open({ respond: () => res(Object.assign(ready(), { draft: ours })), storage: { [KEY]: JSON.stringify(newer) } });
    ok(q.card('design').querySelector('.thumb[aria-checked="true"]').dataset.v === 'Sleek', 'a newer copy on this device wins over an older one in our database');
    const older = JSON.parse(JSON.stringify(newer)); older.t = 1000;
    q = await open({ respond: () => res(Object.assign(ready(), { draft: ours })), storage: { [KEY]: JSON.stringify(older) } });
    ok(!q.card('design').querySelector('.thumb[aria-checked="true"]') && q.done('basics'), 'a newer copy in our database wins over an older one on this device');
    q = await open({ respond: () => res(Object.assign(ready(), { draft: { v: 1, junk: true } })) });
    ok(!q.err && !q.done('basics') && q.text().includes('0 of 12 approved'), 'saved progress that does not fit the page is ignored');
    const sent = [];
    q = await open({ respond: (u, o) => { if (o && o.method === 'POST') { sent.push(JSON.parse(o.body)); return res({ ok: true }); } return res(ready()); } });
    noSocials(q); q.click(q.act('ok', 'basics')); await tick(200);
    ok(sent.length === 0, 'progress is not sent on every tap');
    await tick(1600);
    ok(sent.length === 1 && sent[0].action === 'save_draft' && sent[0].draft.basics.status === 'ok' && sent[0].draft.t > 0 && sent[0].draft.v === 2, 'a moment after they stop, progress goes to our database');
  }

  /* other states */
  p = await open({ search: '', respond: () => res(ready()) });
  ok(p.calls.length === 0 && p.text().includes('This link isn’t working'), 'no code: no request, friendly message');
  p = await open({ respond: () => res({ error: 'not_found' }, 404) });
  ok(p.text().includes('This link isn’t working') && p.text().includes('support@handymanmarketingpros.com'), 'unknown code');
  p = await open({ respond: () => res({ state: 'submitted', first_name: 'Joe', business_name: 'Sample Home Services' }) });
  ok(p.text().includes('Thanks, Joe! We’ve received your business details.') && p.d.querySelectorAll('section.card').length === 1 && p.d.querySelector('section.card.help#help'), 'already sent, no record on file: closing page');
  p = await open({ respond: () => res({ state: 'submitted', first_name: 'Joe', business_name: 'Sample Home Services', submitted_on: '2026-12-01',
    answers: { version: 2, business_name: 'Sample Home <b>Services</b>', first_name: 'Joe', last_name: 'Sample', phone: '(815) 555-0106', email: 'joe@example.com',
      services: ['Doors', 'Painting'], service_details: { Doors: { smallest_job: '$150', faqs: [{ question: 'q', answer: 'a' }], photos: 2 }, Painting: { smallest_job: 'Just my visit minimum', faqs: [], photos: 0 } },
      primary_city_state: 'DeKalb, IL', areas: ['Sycamore', 'Genoa'], service_area_sentence: 'Serving DeKalb, Sycamore, Genoa and the surrounding area.',
      featured: ['Quality work'], slogan: 'Done right', bio: 'I am Joe.\n\nI fix things.', site_design: 'Bold', logo_choice: 'Pull from my Facebook page',
      not_provided: ['current_website', 'facebook'],
      minimum_fee: '$95', show_prices: false, wants_more_of: 'Bath remodels', typical_job_value: '$1,250', typical_job_usd: 1250, close_rate_of_10: 3, insured: '$2M', license_number: '',
      questions: [{ question: 'Are you still a certified Andersen installer?', answer: 'Yes' }, { question: 'Other?', answer: '' }],
      domain_status: 'I have already purchased a domain.', domain: 'samplehomeservices.net', domain_registrar: 'GoDaddy' },
    files: [{ kind: 'logo', label: '', name: 'logo.png' }, { kind: 'photo', label: 'Doors', name: 'a.jpg' }, { kind: 'photo', label: 'Doors', name: 'b.jpg' }] }) });
  const nav = p.d.getElementById('nav');
  ok(!p.err && !nav.hasAttribute('hidden') && Array.from(nav.querySelectorAll('a')).map(a => a.textContent).join('|') === 'Home|Your business|Project posts|Results|Your services|Get help' && nav.querySelector('[aria-current="page"]').textContent === 'Your business', 'after sending: the portal menu appears' + (p.err ? ' ' + (p.err.stack || p.err) : ''));
  ok(Array.from(nav.querySelectorAll('a:not(.nav-help)')).every(a => a.getAttribute('href').endsWith('?k=' + code)) && nav.querySelector('a.nav-help').getAttribute('href') === '#help' && p.d.querySelectorAll('#help').length === 1 && p.d.querySelector('section.card.help#help a.btn').getAttribute('href').startsWith('mailto:support@handymanmarketingpros.com?subject='), 'every menu link keeps the code, and Get help lands on the help card');
  ok(p.text().includes('These are the business details you approved on Dec 1') && !p.d.querySelector('#app input, #app textarea, #app button'), 'the record is read-only');
  ok(p.text().includes('Starting price: $150, 1 question, 2 photos') && p.text().includes('Kept off your site') && p.text().includes('samplehomeservices.net') && p.text().includes('2 files'), 'record shows what they approved');
  ok(p.text().includes('Typical job') && p.text().includes('$1,250') && p.text().includes('3 of every 10 people who contact you'), 'record shows their typical job and how many of 10 hire them');
  { const rows = {}; Array.from(p.d.querySelectorAll('.facts > div')).forEach(r => { rows[r.querySelector('dt').textContent] = r.querySelector('dd').textContent; });
    ok(rows.Logo === 'From your Facebook page', 'record: says the logo comes from their Facebook page');
    ok(rows.Website === 'None' && rows.Facebook === 'None' && !('Instagram' in rows) && !('Google' in rows), 'record: a basic they told us they don’t have says "None"; one they never answered is left out'); }
  ok(!p.d.querySelector('#app b') && p.text().includes('Sample Home <b>Services</b>'), 'record text is never treated as HTML');
  ok(p.text().includes('Your next steps') && p.text().includes('portal home'), 'not-built part says coming soon');
  p = await open({ respond: () => res({ state: 'none', first_name: 'Sam', business_name: 'Sample Handyman Solutions' }) });
  ok(!p.d.getElementById('nav').hasAttribute('hidden') && p.text().includes('Coming soon') && p.text().includes('Sample Handyman Solutions') && p.d.querySelector('section.card.help#help') && p.d.querySelector('#nav a.nav-help'), 'a client with no profile sees the menu, coming soon and a way to get help');
  p = await open({ respond: () => res({ state: 'preparing', first_name: 'Joe', business_name: 'Sample Home Services' }) });
  ok(p.text().includes('Joe, we’re gathering your business details'), 'still researching: waits');
  p = await open({ respond: () => res({}, 500) });
  ok(p.text().includes('We couldn’t load your page') && p.d.querySelector('[data-act="retry"]'), 'server error: try again');
  p = await open({ respond: () => res({ state: 'ready', researched: false, first_name: 'Ann', prefill: { business_name: 'Ann Co', email: 'ann@x.com', phone: '5551234567' }, found: {}, service_list: SERVICES, files: [] }) });
  ok(!p.err && p.d.querySelectorAll('section.card').length === 12 && p.text().includes('let’s get your site started'), 'no research: twelve sections, plain welcome' + (p.err ? ' ' + (p.err.stack || p.err) : ''));
  ok(p.card('services').querySelectorAll('#svc-rest .chip').length === 43 && !p.card('services').querySelector('#svc-mine') && p.card('praise').querySelector('#f-praise-draft') && p.card('about').querySelector('textarea') && p.card('area').querySelector('#f-area-primary') && p.card('domain').querySelector('#f-domain-fix'), 'no research: asks instead of showing');
  p.click(p.act('ok', 'domain'));
  ok(!p.done('domain') && p.card('domain').textContent.includes('Type your domain'), 'no research: domain needs an answer');


  // ---- Existing clients: the page is everything we know about their business, with what we drafted opening from it.
  { const sample = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'data', 'profile.json'), 'utf8'));
    const copy = (o) => JSON.parse(JSON.stringify(o));
    const menuOf = (q) => Array.from(q.d.querySelectorAll('.prof-menu a')).map(a => a.textContent).join('|');
    let q = await open({ respond: () => res(copy(sample)) });
    ok(!q.err && q.d.querySelector('#app h1').textContent === 'Your business' && menuOf(q) === 'The basics|What you do|Where you work|Your reputation|Your brand|Your expert|Your FAQs4 drafted|Online listings', 'profile: an existing client lands on everything we know, section by section: ' + menuOf(q) + (q.err ? ' ' + (q.err.stack || q.err) : ''));
    ok(q.d.querySelectorAll('.prof-menu a').length === q.d.querySelectorAll('.prof-main section.card').length && Array.from(q.d.querySelectorAll('.prof-menu a')).every(a => q.d.getElementById(a.getAttribute('href').slice(1))), 'profile: every menu entry points at a section on the page');
    ok(!q.d.querySelector('#app input, #app textarea, #app select, #app button') && q.text().includes('See something that’s wrong or out of date?'), 'profile: nothing is edited in place, and it says how to get something fixed');
    ok(q.d.querySelector('#nav a.nav-help').getAttribute('href') === '#help' && q.d.querySelectorAll('#help').length === 1 && q.d.querySelector('section.card.help#help h2').textContent === 'Have a question? Ask your marketing team.' && !/Questions\?/.test(q.d.querySelector('footer').textContent), 'profile: Get help in the menu lands on the same help card as the other pages');
    // the time it says the FAQ review takes matches what the review page itself says for their plan
    ok(q.d.querySelector('.banner p').textContent === 'About 5 minutes. Your other details are filled in.', 'profile: the FAQ review is about 5 minutes when it is the general questions only');
    { const pro = await open({ respond: () => res(Object.assign(copy(sample), { pro: true })) });
      ok(pro.d.querySelector('.banner p').textContent === 'About 10 minutes. Your other details are filled in.', 'profile: and about 10 minutes when each service has questions too'); }
    ok(q.text().includes('(555) 010-0199') && q.text().includes('With us sinceFebruary 2024') && q.text().includes('In business12 years'), 'profile: the basics, with the phone number and dates written for people');
    { const rows = Array.from(q.d.querySelectorAll('#p-services .p-row:not(.h)')), hidden = q.d.querySelector('#p-services details.p-more');
      ok(rows.length === 8 && rows[0].textContent === 'Drywall RepairNot yet1 drafted' && rows[1].textContent === 'DoorsOn file1 drafted' && hidden && !hidden.hasAttribute('open') && hidden.querySelector('summary').textContent === 'Show the other 2 services' && hidden.querySelectorAll('.p-row').length === 2, 'profile: six services show, with their photo and FAQs; the rest are one tap away: ' + rows.slice(0, 2).map(r => r.textContent).join(' / ')); }
    ok(q.d.querySelectorAll('#p-area .p-chips li').length === 4 && q.d.querySelector('#p-area .p-head p').textContent === 'Based in Springfield, IL. Sangamon County.' && q.d.querySelectorAll('#p-reputation .p-tile.stat').length === 2 && q.d.querySelector('#p-reputation').textContent.includes('Yelp4.8from 57 reviews') && q.d.querySelector('#p-reputation').textContent.includes('professional and on time, quick and clean'), 'profile: where they work and their reputation');
    { const more = q.d.querySelector('#p-brand details.p-more');
      ok(q.d.querySelector('#p-brand .p-slogan').textContent === '“Small jobs done right”' && q.d.querySelector('#p-brand .p-site a').getAttribute('href') === 'https://samplehandyman.com' && q.d.querySelectorAll('#p-brand .p-chips.soft li').length === 3 && more && !more.hasAttribute('open') && more.querySelectorAll('p').length === 2, 'profile: the brand section has the slogan, what sets them apart, and a story that opens in full');
      // a brand guide, not our internal design name: the colors and fonts their website is built from
      const sw = Array.from(q.d.querySelectorAll('#p-brand .p-swatches li')), fonts = Array.from(q.d.querySelectorAll('#p-brand .p-tile'));
      ok(sw.length === 2 && sw[0].textContent === 'Main color#B01818' && sw[1].textContent === 'Second color#32AEB4' && sw[0].querySelector('.sw').getAttribute('style') === 'background:#B01818' && !q.d.querySelector('#p-brand').textContent.includes('Text color'), 'profile: their colors as swatches with the color code; the text color is not a brand color: ' + sw.map(x => x.textContent).join(' / '));
      ok(fonts.length === 2 && fonts[0].textContent === 'HeadlinesArchivo Black' && fonts[1].textContent === 'Body textArchivo' && fonts[0].querySelector('.p-font').getAttribute('style').startsWith("font-family:'Archivo Black',") && q.d.getElementById('gf-archivo-black').getAttribute('href') === 'https://fonts.googleapis.com/css2?family=Archivo+Black&display=swap' && q.d.getElementById('gf-archivo'), 'profile: their fonts by name, each shown in its own letters');
      ok(!/Design [A-F]\b|Website design/.test(q.text()) && Array.from(q.d.querySelectorAll('#p-brand h3')).map(h => h.textContent).join('|') === 'Your colors|Your fonts|Your slogan|What sets you apart|Your story', 'profile: no internal design name anywhere; looks first, then how they sound');
      { const P2 = copy(sample); P2.profile.brand.fonts = { heading: { family: 'Barlow', google: true }, body: { family: 'Barlow', google: true } }; P2.profile.brand.colors = [];
        const one = await open({ respond: () => res(P2) });
        ok(one.d.querySelectorAll('#p-brand .p-tile').length === 1 && one.d.querySelector('#p-brand .p-tile').textContent === 'Headlines and body textBarlow' && !one.d.querySelector('#p-brand .p-swatches') && one.d.querySelector('#p-brand h3').textContent === 'Your fonts', 'profile: one font for everything is shown once, and no colors on file means no color row'); }
      { const P3 = copy(sample); delete P3.profile.brand.colors; P3.profile.brand.fonts = { heading: { family: 'Trebuchet MS', google: false } };
        const sys = await open({ respond: () => res(P3) });
        ok(sys.d.querySelector('#p-brand .p-font').textContent === 'Trebuchet MS' && !sys.d.querySelector('#p-brand .p-font').hasAttribute('style') && !sys.d.querySelector('link[id^="gf-"]'), 'profile: a font we cannot load is named without pretending to show it'); }
      { const P4 = copy(sample); delete P4.profile.brand.colors; delete P4.profile.brand.fonts;
        const none = await open({ respond: () => res(P4) });
        ok(!none.err && !none.d.querySelector('#p-brand .p-swatches, #p-brand .p-tile, #p-brand .p-site') && none.d.querySelector('#p-brand h3').textContent === 'Your slogan', 'profile: a site we have not read yet shows no looks, and the rest of the brand section stands'); } }
    ok(q.d.querySelector('#p-expert h2').textContent === 'The expert behind your work' && q.d.querySelector('#p-expert .p-avatar').textContent === 'SS' && q.d.querySelector('#p-expert h3').textContent === 'Sam Sample' && q.d.querySelectorAll('#p-expert .p-chips li').length === 3 && q.d.querySelector('#p-expert .p-line').textContent === '23 project posts are published under Sam’s name.' && !q.d.querySelector('#p-expert').textContent.includes('someone else'), 'profile: the expert who signs their posts, with what backs it up');
    { const cta = q.d.querySelector('#p-faqs a.btn'), top = q.d.querySelector('.banner a.btn');
      ok(cta && cta.getAttribute('href') === '/business/?k=' + code + '#review' && top && top.getAttribute('href') === cta.getAttribute('href') && q.d.querySelector('.banner h2').textContent === 'We’ve drafted 4 FAQs for you' && q.d.querySelectorAll('#p-faqs .p-list.qa li').length === 3 && q.d.querySelector('#p-faqs .p-list.qa b').textContent === 'Do you patch small holes?', 'profile: the drafted FAQs are previewed, and one button opens the review'); }
    ok(Array.from(q.d.querySelectorAll('#p-online a')).map(a => a.getAttribute('href')).join('|') === 'https://google.com/maps?cid=1|https://www.yelp.com/biz/sample-handyman|https://www.facebook.com/samplehandyman' && Array.from(q.d.querySelectorAll('#p-online a')).every(a => a.getAttribute('rel') === 'noopener noreferrer'), 'profile: where they are listed online');

    // the review opens at #review, and has a way back
    q = await open({ search: '?k=' + code + '#review', respond: () => res(copy(sample)) });
    ok(!q.err && q.text().includes('drafted your FAQs') && !q.d.querySelector('.prof') && q.d.querySelector('.back a').getAttribute('href') === '/business/?k=' + code, 'profile: "#review" opens the drafted FAQs, with a way back' + (q.err ? ' ' + (q.err.stack || q.err) : ''));
    q = await open({ respond: () => res(copy(sample)) });
    q.w.location.hash = '#p-brand'; await tick(60);
    ok(q.d.querySelector('.prof') && q.calls.length === 1, 'profile: jumping to a section does not reload the page');
    q.w.location.hash = '#review'; await tick(60);
    ok(q.text().includes('drafted your FAQs') && !q.d.querySelector('.prof') && q.calls.length === 2, 'profile: following the button on the same page opens the review');
    q.w.location.hash = ''; await tick(60);
    ok(q.d.querySelector('.prof') && q.calls.length === 3, 'profile: going back shows the profile again');

    // nothing a client or a lookup supplies is ever treated as code
    { const bad = copy(sample), P = bad.profile, x = '<img src=x onerror=alert(1)>';
      P.basics.business_name = 'Sam & <b>Sons</b>'; P.basics.owner = x; P.services[0].name = x; P.area.towns[0] = x; P.reputation.themes[0] = x; P.brand.slogan = x; P.brand.colors = [{ role: x, hex: x }, { role: 'primary', hex: '#B01818"><b>' }, { role: 'accent', hex: 'red;background:url(x)' }]; P.brand.fonts = { heading: { family: x, google: true }, body: { family: "A';x:url(y)", google: true } };
      P.brand.apart[0] = x; P.brand.story = x + '\n' + x; P.expert.name = x; P.expert.bio = x; P.expert.proof[0] = x; P.faqs.sample[0] = 'A | ' + x + ' | ' + x;
      P.links = [{ name: x, url: 'https://ok.example/a' }, { name: 'Bad', url: 'javascript:alert(1)' }, { name: 'Plain', url: 'http://plain.example' }, { name: 'Odd', url: 'https://x.example/"><b>' }];
      q = await open({ respond: () => res(bad) });
      ok(!q.err && !q.d.querySelector('#app img, #app b b, .prof-main script') && q.d.querySelectorAll('#app b').length === q.d.querySelectorAll('.p-row b, .p-tile.stat b, .p-list b').length && q.d.querySelector('#brand').textContent === 'Sam & <b>Sons</b>' && q.text().includes('the information we have on file for Sam & <b>Sons</b>'), 'profile: text is always shown as text' + (q.err ? ' ' + (q.err.stack || q.err) : ''));
      ok(!q.d.querySelector('#p-brand .p-swatches, #p-brand .p-font, #p-brand [style], link[id^="gf-"]'), 'profile: a color or font name that is not a plain one is left out');
      ok(Array.from(q.d.querySelectorAll('#p-online a')).map(a => a.getAttribute('href')).join('|') === 'https://ok.example/a', 'profile: only plain https links are shown'); }

    // a client we know little about gets a short page, not an empty one
    q = await open({ respond: () => res({ state: 'none', first_name: 'Ann', business_name: 'Ann Co', profile: { basics: { business_name: 'Ann Co', phone: '5551234567' }, services: [{ name: 'Painting', faqs: 0 }, { name: 'Doors', faqs: 0 }], photos_tracked: false, area: { towns: [], counties: [] }, reputation: { themes: [] }, brand: {}, links: [], faqs: { state: 'none', drafted: 0, sample: [] } } }) });
    ok(!q.err && menuOf(q) === 'The basics|What you do' && !q.d.querySelector('.banner') && q.d.querySelectorAll('#p-services .p-chips li').length === 2 && !q.d.querySelector('#p-services .p-row'), 'profile: sections with nothing in them are left out, and services show as a plain list: ' + menuOf(q));
    q = await open({ respond: () => res({ state: 'none', first_name: 'Ann', business_name: 'Ann Co', profile: { basics: {}, services: [], links: [], faqs: {} } }) });
    ok(!q.err && q.text().includes('Coming soon') && !q.d.querySelector('.prof'), 'profile: with nothing at all on file, the page says so');

    // once we have looked at their services: what we have for each one, and what is still missing, at a glance
    { const full = copy(sample), P = full.profile, form = 'https://handymanmarketingpros.com/page-request/';
      Object.assign(P, { services_checked: true, site_read: true, pro: true, page_request: form, photos_need: ['Painting'] });
      Object.assign(P.services[0], { about: 'Repair only, not new installs', price: '$150', page: 'https://samplehandyman.com/drywall-repair/' });
      Object.assign(P.services[1], { about: 'Interior doors only', price: 'Just my visit minimum' });
      Object.assign(P.services[2], { about: '<img src=x onerror=alert(1)>', page: 'javascript:alert(1)' });
      P.area.pages = [{ town: 'Chatham', url: 'https://samplehandyman.com/chatham-handyman-service/' }, { town: 'Auburn', url: 'https://samplehandyman.com/auburn-handyman-service/' }, { town: 'Bad', url: 'javascript:alert(1)' }];
      q = await open({ respond: (u) => u.includes('/portal-photos') ? res({ photos: [] }) : res(copy(full)) });
      const rows = Array.from(q.d.querySelectorAll('#p-services .p-row:not(.h)')), head = q.d.querySelector('#p-services .p-row.h');
      // a column title, without its question mark and the note behind it
      const titles = () => Array.from(q.d.querySelectorAll('#p-services .p-row.h > span')).map(c => { c = c.cloneNode(true); c.querySelectorAll('.q').forEach(x => x.remove()); return c.textContent.trim(); }).join('|');
      ok(!q.err && rows.length === 8 && !q.d.querySelector('#p-services details') && titles() === 'Service|Pricing|Photo|Service page' && head && !q.d.querySelector('#app .p-sum') && q.d.querySelector('#p-services .p-rows').getAttribute('style') === '--n:3'
        && q.d.querySelector('#p-services .p-head p').textContent === 'The 8 services we list for you, with what we have for each one and what’s still missing.',
        'services at a glance: every service is a row, with a column for each thing we can have for it' + (q.err ? ' ' + (q.err.stack || q.err) : ''));
      ok(rows[0].textContent === 'Drywall RepairRepair only, not new installsPricing: $150Photo: Not yetService page: View' && rows[1].textContent === 'DoorsInterior doors onlyPricing: Not yetPhoto: On fileService page: Request'
        && rows[3].textContent === 'PaintingNo details on file yetPricing: Not yetPhoto: AddService page: Request',
        'services at a glance: each row says what we know, then what we have and what is missing: ' + rows.slice(0, 2).map(r => r.textContent).join(' / '));
      ok(rows[0].querySelectorAll('.tk.on').length === 2 && rows[0].querySelectorAll('.tk').length === 3 && rows[1].querySelectorAll('.tk.on').length === 1 && rows[3].querySelectorAll('.tk.on').length === 0,
        'services at a glance: a box is ticked only for what we have');
      { const view = rows[0].querySelector('.mark a'), ask = rows[1].querySelector('.mark a'), add = rows[3].querySelector('.mark a');
        ok(view.getAttribute('href') === 'https://samplehandyman.com/drywall-repair/' && view.getAttribute('target') === '_blank' && view.getAttribute('aria-label') === 'View your Drywall Repair page'
          && ask.getAttribute('href') === form && ask.getAttribute('aria-label') === 'Request a page for Doors' && add.getAttribute('href') === '#p-photos' && q.d.getElementById('p-photos'),
          'services at a glance: a page opens, a missing page goes to the page request form, a missing photo goes to the uploader'); }
      ok(!q.d.querySelector('#app img') && rows[2].textContent.includes('<img src=x onerror=alert(1)>') && rows[2].querySelector('.mark a').getAttribute('href') === form
        && !Array.from(q.d.querySelectorAll('#app a')).some(a => /^javascript:/i.test(a.getAttribute('href') || '')),
        'services at a glance: a line is shown as text, and only a plain https page is linked');
      // what each thing is for sits behind a question mark in its column's title, not in a block of text under the list
      { const marks = Array.from(q.d.querySelectorAll('#p-services .p-row.h .q')), note = (i) => marks[i].querySelector('.q-t').textContent, btn = (i) => marks[i].querySelector('button.q-b');
        ok(marks.length === 4 && !q.d.querySelector('#p-services .p-tips') && !q.d.querySelector('#p-services .hint') && marks.every((m, i) => btn(i).textContent === '?' && btn(i).getAttribute('type') === 'button' && m.querySelector('.q-t').getAttribute('role') === 'tooltip' && btn(i).getAttribute('aria-describedby') === m.querySelector('.q-t').id && !m.querySelector('.q-t a'))
          && marks.map((m, i) => btn(i).getAttribute('aria-label')).join('|') === 'About the details under each service|About pricing|About photos|About service pages'
          && note(0).includes('Is a line wrong?') && note(1).includes('We’re increasingly seeing') && note(1).includes('reply to any email from us with one number per service') && note(2).includes('Select “Add” next to a service') && note(3).includes('included in your plan: select “Request”'),
          'services at a glance: a question mark in each column title says what that thing is for and the one way to send it');
        q.click(btn(1));
        const one = marks[1].classList.contains('open') && q.d.querySelectorAll('.q.open').length === 1;
        q.click(btn(2));
        const moved = !marks[1].classList.contains('open') && marks[2].classList.contains('open');
        q.click(q.d.querySelector('#p-services h2'));
        ok(one && moved && !q.d.querySelector('.q.open'), 'services at a glance: tapping a question mark opens its note, and tapping another one or anywhere else closes it'); }
      { const li = Array.from(q.d.querySelectorAll('#p-area .p-towns li'));
        ok(li.length === 5 && li[0].textContent === 'SpringfieldRequest a page' && li[0].querySelector('a').getAttribute('href') === form && !li[0].querySelector('.tk.on')
          && li[1].textContent === 'ChathamView page' && li[1].querySelector('a').getAttribute('href') === 'https://samplehandyman.com/chatham-handyman-service/' && li[1].querySelector('.tk.on') && li[4].textContent === 'AuburnView page' && !q.d.querySelector('#p-area .p-chips'),
          'where you work: each town says whether it has a city page, and a city page we found for another town is listed too: ' + li.map(x => x.textContent).join(' / ')); }

      // a plan without pages: no page column, no request links, and the plans are one tap away
      P.pro = false; delete P.page_request;
      q = await open({ respond: (u) => u.includes('/portal-photos') ? res({ photos: [] }) : res(copy(full)) });
      ok(!q.err && titles() === 'Service|Pricing|Photo' && q.d.querySelector('#p-services .p-rows').getAttribute('style') === '--n:2' && q.d.querySelectorAll('#p-services .p-row.h .q').length === 3
        && q.d.querySelector('#p-services .hint a[href="/services/?k=' + code + '"]').textContent === 'See the plans' && !q.d.querySelector('#p-services a[href="' + form + '"]')
        && q.d.querySelector('#p-area .p-towns li').textContent === 'SpringfieldNo city page yet' && !q.d.querySelector('#p-area a[href="' + form + '"]'),
        'services at a glance: a client whose plan has no pages sees no page column and is pointed to the plans' + (q.err ? ' ' + (q.err.stack || q.err) : ''));

      // a website we could not read: nothing is said about pages
      P.pro = true; P.page_request = form; P.site_read = false; P.photos_tracked = false;
      q = await open({ respond: (u) => u.includes('/portal-photos') ? res({ photos: [] }) : res(copy(full)) });
      ok(!q.err && titles() === 'Service|Pricing' && q.d.querySelectorAll('#p-services .p-row:not(.h)').length === 8 && !q.d.querySelector('#p-area .p-towns') && q.d.querySelectorAll('#p-area .p-chips li').length === 5,
        'services at a glance: with no photo record and a website we could not read, only what we know is claimed' + (q.err ? ' ' + (q.err.stack || q.err) : '')); }

    // after they send their FAQs
    // photos we still need: the same uploader as on Home, first on the page, gone once they are sent
    { const need = copy(sample); need.profile.photos_need = ['Painting', 'Drywall <b>Repair</b>'];
      const did = [];
      q = await open({ respond: (u, o) => {
        if (u.includes('/portal-photos')) { const b = o && o.body ? JSON.parse(o.body) : null; did.push(b ? b.action : 'list'); if (b && b.action === 'send') { need.profile.photos_need = []; } return res(b ? { ok: true, photos: 1 } : { photos: [{ id: 'a', service: 'Painting', name: 'wall.jpg', url: '' }] }); }
        return res(need); } });
      const first = q.d.querySelector('.prof-main section.card');
      ok(!q.err && first.id === 'p-photos' && menuOf(q).startsWith('Photos we need2 to add|The basics') && first.textContent.includes('These 2 services still need one.') && first.querySelectorAll('.add-photo').length === 2 && first.querySelectorAll('.thumbs li').length === 1 && !first.querySelector('b'), 'profile: services that still need a photo come first, with a button each and what they added on Home' + (q.err ? ' ' + (q.err.stack || q.err) : ''));
      first.querySelector('.uploads > .btn').click(); await tick(80);
      ok(did.join('|') === 'list|send' && !q.d.getElementById('p-photos') && q.d.querySelector('.thanks').textContent === 'Thank you! We got your photo. Our team will add it to your website.', 'profile: sending the photos says thank you and the section goes away'); }
    { const sent = copy(sample); sent.profile.faqs = { state: 'sent', drafted: 4, sent_on: '2026-12-02', sample: [] };
      q = await open({ respond: () => res({ state: 'submitted', first_name: 'Sam', business_name: 'Sample Handyman Co.', submitted_on: '2026-12-02', kind: 'setup', setup: { parts: ['faqs'] }, answers: { parts: ['faqs'] }, profile: sent.profile }) });
      ok(!q.err && q.d.querySelector('.prof') && !q.d.querySelector('.banner') && q.d.querySelector('#p-faqs').textContent.includes('You submitted your FAQs on Dec 2') && !q.d.querySelector('#p-faqs a.btn'), 'profile: once the FAQs are sent, the page says so and stops asking'); }

    // a new client's sign-off is untouched
    q = await open({ respond: () => res(ready()) });
    ok(!q.err && !q.d.querySelector('.prof') && q.d.querySelectorAll('section.card').length >= 10 && !q.d.querySelector('.back'), 'profile: a new client still gets the one-sitting sign-off'); }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
