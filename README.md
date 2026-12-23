# HMP client portal

What clients see at https://portal.handymanmarketingpros.com/

## One link per client

Every client has one private link. It is the portal address plus their 64-character code:

    https://portal.handymanmarketingpros.com/?k=<their code>

The same code opens every page, and every menu link carries it along. The code is either the client's
onboarding code (`onboarding_profiles.token`, made when they order) or a portal code
(`portal_links.token`). The HMP Brain (Supabase) works out whose it is. A missing, wrong or
switched-off code shows "This link isn't working" and no data. The pages hold no keys and read no tables.

## Locked until onboarding is sent

A new client's portal is locked until they send in "Your business". The lock is in the HMP Brain
(`portal_locked`), so a locked client's posts and summary are never sent to their browser. Home,
Project posts and Results send them to Your business, and show in the menu with a padlock.
Sending their setup unlocks everything.

**Your services is open during onboarding.** A new client can read what is in their plan before they send
their setup (`portal_services` does not check the lock; with no client record yet it goes by the plan they
ordered). The page shows the same padlocked menu and a line leading back to their business details. Which
pages are open early is one list, kept in two places: `EARLY` in `assets/portal.js` (the shared menu) and
`EARLY` in `business/index.html` (the sign-off form's own menu). To open another page early, add it to
both and take the `portal_locked` check out of that page's database function. Someone who was already a client well before the order, or
who has no onboarding page at all, is never locked.

To unlock a client by hand (for example, they onboarded by phone):
`update onboarding_profiles set submitted_at = now(), status = 'submitted' where token = '<code>';`

## Pages

| Page | Address | File | Status |
| --- | --- | --- | --- |
| Home | `/` | `index.html` | Live: needed first, project posts, links, billing, their results trend and the resource hub. A client with a row in `portal_checklists` gets their own check-marked list; for everyone else the checklist and "still need from you" list say "Coming soon". |
| Your business | `/business/` | `business/index.html` | Live for clients who ordered after the new onboarding started. "Coming soon" for everyone else. |
| Project posts | `/posts/` | `posts/index.html` | Live. |
| Results | `/results/` | `results/index.html` | Live: website, Google profile, Google review, AI Receptionist, Local Services Ads and digital billboard ad graphs for clients who have them; the "first months" page (what to expect, what speeds it up) for everyone else. |

| Your services | `/services/` | `services/index.html` | Live: the client's plan and add-ons with what each part does for them, then the other plans we offer with today's prices. |

Every page has the client's own business name in the top bar (ours is the small line beside it), a "Get help" link in the menu, and a "Have a question? Ask your marketing team" card with one button that opens an email to support with their business name in the subject. On Your business the sign-off form's help card sits beside the sections and follows the reader down the page ("Rather talk it through?"); every other state of that page has the same card as the other pages. The menu's "Get help" link always lands on one of them.

`onboarding/index.html` only forwards old `/onboarding/` links to `/business/`.

Every page follows the dashboard mockup section by section. A section with real data behind it works;
a section that is not connected yet keeps its place in the layout and says "Coming soon". No page
shows sample numbers.

`assets/portal.css` and `assets/portal.js` hold the shared look and menu for Home and Results. The
Project posts and Your business pages carry their own copy of the same styles.

### Your services (plans)

Everything on this page comes from one table in the HMP Brain, `portal_plans`: each plan's name, monthly
price, one-line description, who it suits and its features (a list of `{title, benefit}`). To rename a plan,
change a price or reword a benefit, edit that row. No page or function changes.

- `includes` names the plan another one builds on (the Pro plan includes Core SEO), so a Pro client sees
  what Pro adds and then everything in Core SEO.
- `offered = false` keeps a plan out of "what else we offer" (Hosting Only). Clients on it still see it.
- `project_posts = true` marks a plan that includes project posts. Clients on such a plan who have none
  going out get the "send project posts" step on Home (see "The checklist on Home").
- "What else we offer" lists only the plans above the client's own (by `sort_order`) and add-ons they don't
  have. Plans below theirs are never sent. A client on the top plan with every add-on sees no such section.
- `portal_plan_key()` turns a client's plan name (`clients.plan_tier`) into a row: any name with "Pro" or
  "Growth" is the Pro plan, "Core" is Core SEO, and so on. A "Legacy" plan matches none, and that client
  sees "You're on one of our earlier plans" with a button to ask what is in it, plus every current plan
  (the one case where lower plans are shown).
- A client has the AI Receptionist when their plan name says so or it took a call for them in the last
  three months.
- The client's own plan never shows a price (many pay an earlier rate). Other plans show today's price.
- Nothing can be bought on the page. Every "Ask about" link opens an email to support.

### Your business (onboarding: "We did our homework")

When an order arrives, the HMP Brain looks the business up and saves what it found. Until the client
sends it, this page is their punch list. A progress bar tracks how far they are, and "Send to our team"
unlocks when every section is approved. There is no menu on it, so they finish in one sitting; until they
send it, the menu shows the other pages with a padlock. Their answers are saved to
`onboarding_profiles.answers`. Uploaded logos, photos and insurance certificates go to the private
`onboarding-uploads` storage bucket and are listed in `onboarding_files`.

After they send it, the page shows what they approved, read-only, with the portal menu.

- **No extra commentary on the form.** A line of text earns its place only if it does one of three things:
  says where we got a specific piece of information ("From your 11 Yelp reviews", "From your website"; always
  kept), explains what something is (what a domain is, what a "Starting at" price means) or, rarely, says why we
  need it (the mailing address, the typical job amount, why we suggest showing pricing). No cheering, no
  reassurance, no restating what a button already says. The line under a section title follows the same rule:
  it is the source of what is in the section, or what the thing is, and otherwise there is none. Keep to this
  when adding or changing wording.
- **One way to approve, everywhere.** Every section has one "Approve" button. An approved section folds
  up where it is, with a green check, a line on what they approved and "Edit" to open it again. Nothing
  moves to another part of the page. Where a section has fields to edit (the basics, their story), "Edit"
  opens them and "Save changes" goes back to the review, ready to approve.
- **"Approve" only shows once nothing is blank by accident.** We want every answer we can get, so a blank
  is never approved by default: it is filled in, or left blank on purpose with one tap. Until then the
  section says what is left where the button will be. Each section's buttons are built by `GATE.<section>`
  and re-drawn as they type (`regate`), without touching the field being typed in.
  - **Basics:** what we have is shown as facts. Every basic we don't have is a field right in the section
    (no "Edit" needed, and nothing says "Not added"), each with its own button: "I don't have a website",
    "I don't have one", "Skip for now" (mailing address). Their name and phone have no such button. The list
    is `BASICS`. What they said they don't have is sent as `not_provided` (any of `current_website`,
    `mailing_address`, `google_profile`, `facebook`, `instagram`), so nobody chases them for it.
  - **Pricing:** needs how to show prices and, unless prices stay off the site, their minimum ("No minimum"
    is an answer).
  - **A few quick questions:** a question with an answer moves on with "Next"; a blank one moves on with
    "Skip this question". "Approve" shows on the last question once each is answered or skipped.
  - **Frequently asked questions:** while any are blank it says how many, with "Leave those N blank".
    Tapping that is what brings "Approve" up.
  - **Slogan:** when we found none, nothing is picked for them: they type one or tap "No slogan for now".
  - **Photos / What sets you apart:** with nothing in them, the way on is a plain button ("I'll send photos
    later", "Skip this for now") in place of "Approve".
  - **Logo, services, design:** no "Approve" until something is chosen.
  - Starting prices for each service are the one exception: a service can be finished without a price.
- **The sections, in order:** basics, logo, pricing, what you do, (service by service), photos, where you
  work, what sets you apart, slogan, story, design, a few quick questions, frequently asked questions,
  domain. The order is built by `reorder()` and follows their answers (see pricing below).
- **Logo:** upload a file, or pick where we should take it from: "Use the one on my current website" (shown when
  they have a website), "Use the one on my Facebook page" (shown only while their basics hold a Facebook link:
  facebook.com, fb.com or fb.me; it appears as they type the link and nothing on the page explains it), or "I
  don't have a logo yet and will send one ASAP". Sent as `logo_choice`: `Upload here`, `Pull from my current website`,
  `Pull from my Facebook page` or `I do not have a logo`. Taking the link back out removes the choice.
- **Their address is never shown on their website unless they tick the box** "This is an office customers
  can visit. Show it on my website." (off to start; sent as `show_address`). The note above it is the one
  from the old onboarding form.
- **Pricing opens with why we ask and why we suggest showing it**: one line on what their answer decides,
  then "Why we suggest showing pricing" (businesses that display prices tend to get recommended by Google and
  AI tools more often; a "Starting at" price never commits them to a final price; customers know what to
  expect). Nothing else sits above the choice, and "no pricing" is still one tap.
- **Pricing comes near the top**, because it decides what is asked later: a starting price for each service
  (`pricing_display: "each"`), their minimum visit fee only (`"minimum"`), or no pricing on the site
  (`"none"`, and `show_prices: false`). The minimum visit fee is asked there too (`minimum_fee`).
- **What you do:** their services are on top, each saying where we found it ("From your Yelp listing"; the
  research's `evidence`, sent back as `service_details.<service>.found`). Underneath is our standard list
  (the `onboarding_services` table), under "Common handyman services you can add": tapping one moves it up, tapping
  one of theirs moves it back down. They can type in a service that is not on the list (`services_added`).
- **Service by service** is only there when it has something to ask:
  - **Clients on a higher plan** (the page-request rule: $399 a month or more for the plan itself; the page
    is told with `pro` from `portal_business`) go through each service: a starting price (if they chose to
    show one for each) and the questions we drafted for that service. We build a page per service for them.
    Each drafted question says "Approved for your site" or "Left off your site".
  - **Everyone else** gets questions for the business as a whole only (the FAQ section). If they chose a
    starting price for each service, this section is a short list, one price per line. Otherwise it is
    left out.
- **A service is finished when they press the button under it.** A price is welcome but not required.
- **Your photos: every photo ask in one section.** A box for each of their services, one for other photos
  of their work, and one for them and their team. A photo's `label` in `onboarding_files` is the service
  name, `Team`, or empty for the general box. Each photo has a picker to move it to another box.
- **Photos we find for them:** when a new client's research is ready, the `onboarding-photos` function reads
  up to 5 pages of their current website, keeps the real job and team photos (not logos, badges or stock
  photos), matches each to a service and stores up to 12 (`onboarding_files.source = 'website'`). They
  arrive in the matching boxes marked "From your website"; "Not my work" removes one.
  `onboarding_profiles.photos_status` and `photos_note` say what happened.
- **Previews:** every picture on file is shown from a link that works for six hours and only for that
  file. If a preview cannot load, the tile shows the file name instead.
- **What sets you apart** is what their customers say most (from their reviews) plus anything they add in
  their own words. It is sent as `featured`.
- **Progress is saved as they go, in two places:** on their device straight away, and in the database
  (`onboarding_profiles.draft`) a moment after they stop typing, so they can start on a phone and finish
  on a computer. The page uses whichever copy was saved last. Sending the answers clears it. Progress saved
  before a section existed still loads.
- **Frequently asked questions** (how soon can you come out, are estimates free, how can I pay and so
  on) come from the `standard_faqs` table: the question, quick answers to tap, and a hint for the text
  box. Every client gets them, new or existing. Answers are saved as `common_faqs`. To change
  the set, edit that table; no page changes. Where the research finds an answer on the client's own
  website or listings, it arrives filled in and marked "We found this", and becomes theirs once they
  change it. It never fills in a dollar amount.
- The site designs a client can pick (five today) and their example links are the `DESIGNS` list at the top of the page's script. Each design has "Preview a live <name> site" right under it. To add one, add a line there and a small preview style (`.pv-<name>`) beside the others. Each design can show a screenshot of its example site: save it as `assets/designs/<name>.jpg` (960 by 600) and add `img:'/assets/designs/<name>.jpg'` to its line. Without one, or if the picture fails to load, the small drawn preview shows instead.
- **A few quick questions** are the entries of `GAPS` in `setup()`: jobs they want more of, what a typical job
  brings in, how many of every 10 people who contact them hire them, insurance, license numbers, their software
  or CRM (`crm`), memberships (`memberships`), certifications (`certifications`) and anything personal they want
  customers to know (`personal_notes`). Up to three questions the research wrote for that one business follow,
  marked "Something we noticed while looking up your business".
- **The two money questions are for their results, never their website.** They are what turn a count of leads
  into dollars (leads x jobs won x typical job). Both can be skipped. They are sent as:
  - `typical_job_value`: what they typed ("$400 to $500").
  - `typical_job_usd`: that amount as one whole number (450; a range gives its middle, "1.5k" gives 1500), or
    `null` when it can't be read as one amount. Calculate with this one.
  - `close_rate_of_10`: the number they tapped, 1 to 10, or `null`. Divide by 10 for a close rate.
- **The domain section says plainly that they do not have to do anything about their domain right now**:
  we email the steps and handle the technical part.
- A page can be sent once. To let a client send again: `update onboarding_profiles set submitted_at = null, status = 'ready' where token = '<code>';`

### The checklist on Home

A client can be given a checklist on Home: each thing we still need, with why it matters, how to get
it to us, how long it takes and one of our own resources that helps; then ticks for what we have.
Nothing to fill in; they send things by email. It is built from two tables.

**`portal_requirements`: the master list, written once for every client.** One row per thing we can
need: `key`, `title` (while needed), `done_title` (once ticked), `why`, `how`, `time_note`,
`resource_id` (a row in `resources`; its type, title and link are shown) and `sort_order` (lower
shows first; the first open item is tagged "Needed first"). Change the wording here and every
client's page follows. To start asking for something new, add a row.

**Project posts: the one step nobody keeps a list for.** A client who is not sending project posts gets
"Send project posts, and make it a monthly routine" under its own **High priority** heading, after any launch
essentials and ahead of the one-time recommendations. It is worked out from their own posts every time the
page loads (`portal_project_posts_state`), and it clears itself when they send.

- **Not sending** means nothing is lined up and no project post has gone out in the last 30 days. The step
  opens with where they stand ("Your last project post went out on October 3, and nothing is lined up." or
  "You haven't sent a project post yet."), then why a steady flow matters and how to make it a routine, with
  a "Send a project post" button (their form) and a link to the Project posts page.
- **Who gets it:** clients on a plan with `project_posts = true` in `portal_plans` (Core SEO and the Pro
  plan today), and clients on an earlier plan who have sent project posts before. To switch it on or off
  for a plan, change that one value.
- **Not before the website is live:** it waits for a launch date on file, or a first post, or 45 days with us.
- **Sending** shows as a tick ("Project posts going out regularly") on a list that already has something on
  it. It never makes a list by itself, so a client whose other steps have not been worked out is not told
  their checklist is complete.
- The wording is the `project_posts` row in `portal_requirements` (`priority = 'high'`). The client cannot
  tick it by hand: only essentials (`priority = 'must'`) can be answered.

**Replying to reviews works the same way.** A client with Google reviews from the last 12 months that have no
reply gets "Reply to your Google reviews" under **High priority**, opening with how many are waiting and linking
to their reviews on Google. It is worked out by `portal_review_replies_state` with the same rules as the Results
page (they pay more than $50 a month and we hold their full review list), so the two always agree. It clears
itself after the weekly review sync finds the replies. The wording is the `reply_reviews` row.

**So does pricing.** A client with a service that has no pricing gets "Add pricing for each service", opening with
how many are missing ("9 of your 13 services have no pricing yet. Your business shows which ones."). It is worked
out by `portal_pricing_state` from the same list and prices as the Pricing column on Your business
(`portal_service_names` and `portal_service_prices`), so the two always agree, and it is ticked once every
service has pricing. Typing `pricing` into a client's `need` list does nothing now. Nothing is asked until we have
looked at their services (`client_service_notes`), or of a client who told us in onboarding not to show a price for
each service. To switch it off for one client, put `pricing` in their `done` list. The wording is the `pricing` row.

**`portal_checklists`: one row per client, saying which items apply.** `items` looks like this:

    {"done": ["hero_photo", "gbp_access"],      -- keys from the master list: ticked
     "need": ["faqs", "pricing"],               -- keys from the master list: still needed
     "photos_have": ["Light Plumbing"],         -- services we have real photos for (ticked)
     "photos_need": ["Drywall Repair"]}         -- services we still need photos for

When something comes in, move its key from `need` to `done` (or the service from `photos_need` to
`photos_have`). The service photos are one item (`service_photos` in the master list): needed while
any service is in `photos_need`, ticked once none is. Text that is not a key is shown as written, so
a one-off item for one client works too ("Title: note"). Delete the row and the client's Home goes
back to the general page.

**Photos for each service are uploaded right in the step.** Every service in `photos_need` has an "Add photos"
button on Home, and again at the top of Your business (one shared uploader: `assets/portal-photos.js` and `.css`) (JPG, PNG, WebP or HEIC, up to 25 MB each). Photos upload as they are picked, to the private
`onboarding-uploads` bucket under `portal/<client id>/`, with a row in `portal_photos`. "Send my photos" makes one
batch (`portal_photo_sends`), moves those services to `photos_have`, and the `portal-photos` function makes one
Website Updates task with the photos attached, named by service and left unassigned for the Brief Builder.

- Uploaded but never sent: the `portal-photos` cron job (every 10 minutes) sends them once nothing new has
  been added for 2 hours. It also retries any batch whose task or attachments did not finish; `note` on the
  batch says what happened.
- To ask a client for photos, list the services in `photos_need`. Nothing else to set up.

### Essentials and nice-to-haves

Each step on the master list (`portal_requirements`) has a `priority`: `must` (needed to launch, or to start a
service in their plan) or `nice`. Home shows the essentials first under "First, the essentials", then the rest
under "Then, make it even better".

| Essential | Who gets it | What the client does |
|---|---|---|
| `ai_verification` Phone number verification | plans with the AI Receptionist | books a time in our scheduler, shown inside the step |
| `gbp_access` Google Business Profile | everyone, until `clients.gbp_received` | adds us as a manager, then taps "I've done this" |
| `domain_access` Domain | everyone whose site has not launched | gives us access, then taps "I've done this" |
| `google_ads` Google Ads account | $399 or more a month, the page-request rule | "Yes, I do" asks for their Customer ID, with a diagram of where to find it, so we can request access from our manager account; "No, I don't" means we create one |

- A client who chose "only my minimum" or "no pricing" in onboarding (`answers.pricing_display`) is never
  shown the `pricing` item (`portal_pricing_state` says nothing for them).
- **New clients** get their essentials by themselves the moment they send their sign-off (`portal_steps` works
  them out from their plan). **Existing clients** get one only when the team adds its key to the `need` list
  in their `portal_checklists` row, because we do not record who already gave Ads or domain access.
- A client's answer is saved in `portal_step_answers` and the step moves to "With our team". Nothing is emailed
  to anyone. The team sees what is waiting with `select * from portal_steps_waiting;`
- To tick an essential as really done (answered or not):
  `select portal_step_confirm('google_ads', p_client_id => 62);` or `p_profile_id => '<uuid>'` for a client
  with no client record yet.
- The verification step ticks itself to "With our team" when a booking on that calendar exists under the
  client's email (from the GoHighLevel appointments we already sync).
- A step's extras live on its row: `guide_url` and `guide_label` (a how-to link), `embed_url` (a scheduler on
  link.handymanmarketingpros.com, shown in the page with no outside script), `ask` (a yes-or-no question asked
  first), `none_note` (what we tell them if they say no) and `wait_note` (what we tell them after "done").
- A step can ask for something: `input_label`, `input_hint` and `input_digits` (how many digits a valid answer
  has) add a field, and `image_path` / `image_alt` add a picture from `/assets/` showing where to find it.
  What they type is saved in `portal_step_answers.value` and shows as `they_gave_us` in `portal_steps_waiting`.
  The Customer ID diagram is `assets/help/google-ads-customer-id.svg`; swap the file for a real screenshot
  (keep the name, or change `image_path`) whenever you have one.
- In a step's `why`, lines that start with `- ` show as a short list.
- A Google Ads Customer ID is also copied onto the client's own record, `clients.ga_customer_id`, the moment
  it is given, by `portal_customer_ids_apply()`. The `portal-customer-ids` job runs the same copy every
  15 minutes, which is what catches a brand-new client whose record appears after they answered (matched by
  the record on the answer, the one on their onboarding profile, or the active client with the same email).
  It only fills an empty value and never matches a cancelled record.
- The `portal-clickup` function writes the same ID into the "GA Customer ID" field of the client's ClickUp
  task, again only when that field is empty. The `saved_to` column of `portal_steps_waiting` says where each
  ID has got to. A write that fails is tried six times, then shows there as "ClickUp gave up".

### Your links on Home

- **Ask for a review** has a "Copy review link" button for the client's `google_review_link` from `clients`
  (the link itself is not printed). With no link on file it says "Coming soon".
- **Add a service or city page** opens the page request form for clients paying $399 a month or more
  for their plan itself: `monthly_fee`, divided by 12 when `billing_cycle` is annual, less $199 when the
  plan includes the AI Receptionist add-on (`client_plan_fee`). For everyone else the tile is greyed
  out and links to Your services ("Included in a higher plan. See the plans").
- Under the tiles, **"Your plan"** links to Your services, and **"Billing"** to the billing portal.

- **Their marketing hub.** A client with email marketing set up has a hub at `marketing.<their domain>`.
  When it is there, "Ask for a review" gains a "Send a review request" button (`/review-request`) and a
  "Your monthly newsletter" tile appears (`/`). Nobody types this in: the `portal-hub-check` function asks
  each higher-plan client's hub once a day and notes the answer in `portal_marketing_hubs`. The links show
  while the hub has answered in the last 4 days.

The Results page tells a client their numbers are in the monthly report only when they pay more than
$50 a month, since those are the clients who get that report.

### The numbers on Results

The Results page shows a client's own numbers, from `portal_results(code)` in the HMP Brain. **Every graph
starts with the month the client started with us** (`clients.client_since`), or with the first month we have
numbers for if that is later. `portal_first_month(client_id, end_month)` sets the window for every section:
never fewer than 15 months (so the latest 3 can be compared with a year earlier), never more than 60. Website
numbers go back to December 2023; Google profile and ads numbers to June 2025. **No month is ever shown as a
number on its own**, because the message is the long-term trend. The numbers in words are the latest 3 months
against the same 3 a year earlier, and totals for the whole time shown.

Every section ends with a coaching card: the goal as a question ("Want more website traffic?"), then
**"What you can do"**, one line on how the client can move those numbers. A client of two years or more whose
search line is flat or down is also told why a line levels off and where the next gains come from.

The Google profile's card goes by what the client already does (`habits` from `portal_home`, and three or more new
reviews in the last 13 weeks). Doing all three (reviews, replies, project posts): "Keep up the good work!".
Doing some: only the rest are asked for.

The website section's card has one more step, for a client who already sends project posts and gets reviews:
go deeper with city and service pages. It shows once, there, because pages are what bring more specific
searches. A client whose plan includes pages (the page-request rule) gets a "Request a page" link to the page
request form, and their plan is not named, since some of them are on an earlier plan with another name.
Everyone else is told which plan is the next step and sent to Your services. That plan's name is
`pro_plan` in the Home data, read from the `portal_plans` row with key `pro`, so renaming the plan there
changes this line too. No page has a plan name written into it.

| Section | What it shows | Where it comes from |
|---|---|---|
| Website visits from search | Visits from Google and other search engines (no ads) as the main graph, and the latest 3 months against the same 3 a year earlier | Google Analytics, channel "Organic Search" |
| All visits to your website | Every visit, as a second graph in the same section (in colour, not grey), with why it is not the headline. It is not drawn on the main graph: all visits run several times higher and would flatten the search line | Google Analytics, all channels |
| Your Google profile | A graph each for times seen, calls started and clicks to the website. Requests for directions are not shown | Their Google Business Profile |
| Your Google reviews | New reviews each month, their total number of reviews over up to 5 years, their rating and count on Google today, a flag for low ratings in the last three months, what people are saying about them, and who has reviewed them | The reviews the weekly review sweep saves (`client_events`, `review_received`) and `clients.gbp_rating` / `gbp_review_count` |
| Your AI Receptionist | Leads captured each month, calls answered by kind (new leads, existing customers, other callers, spam and hang-ups) with each kind's share, calls after hours, what callers are asking for, and the recent leads | The receptionist's calls in `call_transcripts`, for clients who have had a call in the last three complete months |
| Your Local Services Ads | Boxes for total leads, total spend, average spend a month and average cost per lead; then leads each month by kind (phone calls, messages, bookings, not charged), what Google charged each month, what a lead cost, and calls answered against missed | Their Google Ads account(s), for clients whose Local Services Ads ran in one of the last three months |
| Your digital billboard ads | Times the ads were shown, people who saw them, visits to the website from the ads, and what Google charged each month, with a plain explanation of what the ads are for | The display (retargeting) campaigns in their Google Ads account(s), for clients whose ads ran in one of the last three months |

- The numbers are pulled once a month into `metrics_monthly` by three n8n workflows (Client Metrics, for Google
  profiles, for GA4 and for Google Ads), on the 5th. The page always shows the newest month those pulls have delivered.
- **Who sees numbers:** clients paying more than $50 a month, the same rule as the emailed monthly report.
  To change it, edit the one line in `portal_results`.
- **A section only shows when it is connected:** the client has a GA4 property (`ga4_properties.client_id`)
  or a Google profile we can read (`gbp_locations.client_id`) with a number in one of the last 3 months.
  Otherwise that section keeps its "Coming soon" row. A client whose tracking stopped is never shown a run
  of zeros.
- **Comparisons** are the latest 3 months against the same 3 months a year earlier, in plain words, good
  news or bad. Under a full year of numbers there is no comparison. From almost nothing, the page says
  "Up from 6" with no percentage.
- **Reviews** come from `portal_results_reviews(client_id)`. They show for clients whose full review list we hold
  (their profile is in our Google Business Profile account) and whom the weekly sweep has checked in the last
  15 days. A review counts in the month it was written. A new month appears after the first Monday sweep that
  follows it. The total is worked back from today's count on Google, so the graph ends on the number the client
  sees there.
- **New reviews each month is a bar graph** (a month stands on its own, and a month with none is a real zero);
  the running total stays a line. Both are drawn by `lineChart`; `bars: true` picks bars.
- **A word on the last three months.** `portal_results_reviews` also returns `last_13_weeks`, the number of
  reviews written in the last 91 days. With none, the reviews card shows a nudge with their review link
  ("Copy review link", and "Send a review request" with a marketing hub). With 13 or more (one a week), it says
  "Keep up the great work!" Anything between says nothing.
- **Replies.** Each review says "You replied", or offers "Reply now" (to `https://business.google.com/reviews`,
  where a signed-in owner answers reviews; `REPLY_URL` at the top of the page's script). `portal_reviews` sends
  `replied` as true for a review with a reply, false for one from the last 12 months that Google's full list
  confirms has none, and leaves it out otherwise (older reviews, and ones we cannot check), in which case the
  page says nothing. Replies are read in the Monday sweep, so a reply written today shows
  from the next Monday. `ingest_gbp_api_reviews` compares every review with what Google returns each week and
  updates the reply, words, name and stars when any differ, including reviews first saved through Places.
- **Every review counts once, and only while it is on Google.** The same review can be saved twice (once from
  the Google Business Profile API, once from Google Places). `client_google_reviews(client_id)` returns one row
  per review, and everything the portal shows or counts about reviews reads from it. A review that Google no
  longer lists (deleted by the reviewer, or removed by Google) is marked `gone_at` by the Monday sweep and left
  out; nothing is deleted, and the mark comes off if the review returns. The sweep only marks when it was
  handed the whole list (as many reviews as Google says the profile has).
- **Who's reviewed you** (a card of its own, after the summary) lists who wrote each review, the stars, when,
  and "You replied" or "Not replied yet" with "Reply now". Reviews waiting for a reply come first, then the
  rest, newest first. Five show to start, then ten more at a time. The reviews' words are not repeated in the
  list ("What people are saying about you" is the read on those). It comes from `portal_reviews(code)`
  through `view=reviews`, asked for after the page is up; if that call fails the graphs stay and a line says so.
- **Low ratings.** When a review from the last three months has 3 stars or fewer, a note above the summary
  says how many, from whom, and links to where they reply.
- **The AI Receptionist** numbers come from `portal_results_receptionist(client_id)`, and everything the portal
  shows or counts about calls reads from `client_receptionist_calls(client_id)`: one row per call, with its
  kind, whether it is a hot lead, its summary, and whether it came outside business hours.
  - A call's kind comes from the type the receptionist's workflow gives it: Lead and Hot Lead are "new
    leads", Existing Customer is "existing customers", Hang-Up and Likely Spam are "spam and hang-ups", and
    everything else is "other callers". Rows with no transcript and no summary are not calls and are left out.
  - HMP's own test calls are left out: a contact with an HMP email, a call that names HMP, and any other call
    from one of those phone numbers.
  - "Leads" counts people: a caller who rings three times in a month is one lead. The four kinds add up to
    the calls answered.
  - **Business hours are Monday to Friday, 9am to 5pm, for everyone for now**, in the client's own time zone.
    We hold no time zone per client, so `client_time_zone(client_id)` reads the state from `clients.city`
    ("Springfield, IL, USA") and falls back to Central. "Calls after hours" counts every real caller (new
    leads, existing customers and other callers), not spam or hang-ups, and the graph's heading says so. To give
    clients their own hours later, change the last line of `client_receptionist_calls`.
  - Months are complete months in the client's time zone, starting with their first call, so the graphs are
    short until the service has run a while. The section shows once there is a call in one of the last three
    complete months.
  - Calls answered by kind is a stacked bar graph (`stackChart`) with a legend, and under it each kind's
    share of all calls answered; the other two are bars.
- **The ads sections** come from `portal_results_ads(client_id)`, sent as `lsa` and `retargeting` in the same
  numbers call. Nothing else is asked for, and a client who runs neither kind of ad sees neither section.
  - **Which ad accounts are a client's** is the `ads_accounts` table: every account under the HMP Google Ads
    manager account, with the `client_id` it belongs to. A client can have several (one for Local Services Ads,
    one for display ads); their numbers are added together. The monthly pull fills `client_id` from the Customer
    ID on the client's record (`clients.ga_customer_id`, which can hold more than one), else from an exact
    business-name match. A link that exists is never overwritten.
  - **`select * from ads_accounts_review;`** lists what a person needs to look at: an account matched to no
    client, a Customer ID on a client that is not under our manager account, and a Customer ID that belongs to
    another client's account. To link an account by hand:
    `update ads_accounts set client_id = <client id>, matched_by = 'manual' where customer_id = '<10 digits>';`
    To leave an account out for good (a duplicate, "Do Not Use"): `update ads_accounts set ignored = true ...`.
    Accounts whose name says do not use, delete, duplicate or cancelled are ignored from the start.
  - **Local Services Ads** means the old Local Services campaigns plus the "Performance Max with pay-per-lead
    goals" campaigns Google began moving them into in August 2026. Both are saved as `lsa_*`, so a client's graph
    carries straight through their move.
  - **Leads** are Google's own lead records. The leads Google charged for are split into phone calls, messages and
    bookings; the ones it did not charge for are the "Not charged" band. **What a lead cost** is that month's
    spend divided by the leads charged for; a month with no charged lead has no cost per lead.
  - **Calls answered** counts a customer's call as answered when it lasted 30 seconds or more, which matches
    Google's "connected calls". Google keeps call lengths for about a year, so older months have no call numbers.
  - **People who saw them** is Google's count of different people for that month alone. The same person can be
    in several months, so months are never added together.
  - **Spend is shown for both kinds of ad**, in the currency of the client's Google Ads account ($, or CA$ for a
    Canadian account).
  - A section shows while its ads ran in one of the last three months, and its graphs start with the first month
    they ran. A client whose Local Services Ads are on the page is not shown the "Need leads right away?" tip.
- **Recent leads** and **What callers are asking for** come from `portal_calls(code)` through `view=calls`, asked
  for after the page is up. A lead is one line (the caller's name, the date, "Hot lead", "After hours"); the
  call summary opens on a tap. The card says how many leads it covers and since when. **No phone numbers and no transcripts are sent to the page.** The summaries can still
  hold what a caller said about themselves (an address, for one), so this part is for the client's eyes only,
  like the rest of their portal link.
- **What callers are asking for** is written by the `portal-call-themes` function (Claude) and saved in
  `client_call_themes`: a one or two sentence summary and up to six kinds of work with how many calls ask for
  each. It reads the summaries of real calls (leads and existing customers), never spam or hang-ups. There are
  no quotes, because what we hold is a summary of each call, not the caller's words.
  - **It refreshes once a month.** The `portal-call-themes` cron job calls it every hour on the 1st to the 3rd;
    each run takes the clients that are due and does nothing when nobody is. `select * from call_themes_due(50);`
    lists who is next: 10 real calls and no summary yet, or a summary written before this month began with a
    different number of real calls since.
- **What people are saying about you** is written by the `portal-review-themes` function (Claude) and saved in
  `client_review_themes`: a one or two sentence summary, up to five things customers praise with how many
  reviews say each, and up to two problems that at least two reviews raise. Each theme has one quote and the
  reviewer's name. A quote is only kept if it is found word for word in one of that client's reviews, and the
  name is taken from that review, so nothing a customer did not write is ever shown as a quote.
  "About 39 reviews say this" is the summary's own reading of how many reviews say a thing, so it is given as
  "about". The bar beside each theme shows the same count against the most-said theme.
  - Write or refresh one client's summary now: call the function with `{"client_id": <id>}`.
  - `select * from review_themes_due(50);` lists who is next. A client is due with no summary yet, or when
    theirs was written before this month began and the number of reviews with words has changed. Failed
    attempts retry 6 hours apart, three times, then wait 30 days.
  - **On hold until the portal goes live.** No cron job calls it yet, so only the test client has a summary.
    When it is switched on it should run like `portal-call-themes`: hourly on the 1st to the 3rd of the month.
  - Until a client's summary exists, their page shows the review list without it.
- **More we can do for you** (after the three ways to get more out of their marketing) lists the services a
  client does not have: the AI Receptionist, and a higher plan for a client below the page-request fee. Each
  links to Your services, the one place that lays out what a plan or add-on includes, what it costs today
  and how to ask about it.
- Graphs are drawn by the page as plain SVG (no chart library). Hovering, tapping or the arrow keys read out
  any month, and each section has a "See the numbers" table with every month.
- If the numbers cannot be loaded, the rest of the page still shows, with "Try again".
- **Home's "Your results" card** shows a small trend for each thing the client has numbers for: visits from
  search since they started with us, with the comparison line (or, with no website numbers, how often their Google profile
  was seen); their Google reviews over the years with their rating and count today; and, with an AI
  Receptionist, their leads a month since their first call. It loads after the rest of Home; with no numbers,
  or if that call fails, the card keeps its general wording.
- The reading of the numbers (which months count, the comparison wording) lives once, in `assets/portal.js`,
  and both pages use it.
- To see what a client would get without their link: `select portal_results_numbers(<client id>);`

### Setup pages for existing clients

The Your business page can run as a "setup" page for an existing client. It is a row in
`onboarding_profiles` with `kind = 'setup'` and a `setup` column; inserting it with `status = 'queued'`
has the research draft two questions for each service on their site. A setup page never locks the
client's portal, and a profile with `active = false` is kept but never shown.

    {"services": ["Drywall Repair", "Light Plumbing"],   -- the service pages on their site, by their names
     "parts": ["faqs"]}                                  -- what the page is for

- `"parts": ["faqs"]` is an **FAQ check**, with no prices and no photos: the general questions for every
  client, and for a client on a higher plan every service's drafted questions as well. The client fixes
  answers, leaves questions off, adds their own and sends.
- `"extra_questions"` (optional) adds questions drafted for this one client, shown ahead of the standard ones:
  `[{"key": "warranty", "question": "Do you guarantee your work?", "options": [], "hint": ""}]`. Their drafted
  answers go in `research.common_faqs` with the same key (`"warranty |  | Yes. ..."`). Keys are lower case
  letters, numbers and `_`, and must not repeat a `standard_faqs` key.
- `"service_faqs": false` (optional) asks a client on a higher plan the general questions only: no questions per
  service, and the pages say "Answer your FAQs", not "Review your drafted FAQs".
- `"draft_reset_at"` (optional, milliseconds) starts the page over: set it to now and `draft` to null, and progress
  saved earlier on any device is dropped too. Use it to clear test answers before a client gets their link.
- On Home, a checklist item whose key is in `parts` shows a button to that page instead of "how to
  send it" (today: `faqs`).
- When the client sends it, the keys in `parts` move from `need` to `done` in their `portal_checklists`
  row, so the item ticks itself.
- **The team hears about it in ClickUp.** The moment a client sends their FAQs, a trigger on `onboarding_profiles`
  calls the `portal-faqs-clickup` function, which makes one task in Website Updates with every question and answer
  they approved, due in 4 days. It is left unassigned: the n8n workflow "Website Updates - Brief Builder" writes the
  brief and assigns whoever covers updates (its designer list). A cron job (`portal-faqs-clickup`, every 10 minutes)
  retries anything that did not get a task, and a reference line in the task stops a retry making a second one.
  `clickup_task_id` and `clickup_note` on the profile say what happened. New clients' onboarding answers do not go this way.
- Without `parts` the page is the full prices, questions and photos flow, one service at a time.

### Your business for existing clients: everything we know

A client who was already with us (no new-client sign-off in progress) lands on a read-only profile of their
business, built by `portal_profile(client_id)` and sent as `profile` by `portal_business`:

| Section | Where it comes from |
|---|---|
| The basics | `clients`: name, owner, phone, email, city, website, client since |
| What you do | one list of services (`portal_service_names`), and for each one what we know about it, its starting price, its photo and its page (see below) |
| Where you work | towns and counties we looked up, else `clients.service_area`; each town says whether it has a city page |
| Your reputation | `clients.gbp_rating` and `gbp_review_count`, plus the other review source we looked up |
| Your brand | Colors and fonts from `client_brand` (read from their live website); `clients.slogan`, `bio`; what sets them apart |
| The expert behind your work | `clients.owner_bio` (shown only once authorship is set up), license and insurance from their intake answers, published post count |
| Your FAQs | what we drafted for them, with one button into the review |
| Where you're listed online | Google, Yelp, Facebook, Instagram and the other profiles we found (https links only) |

- A section with nothing in it is left out, so a client we know little about gets a short page.
- Services that still need a photo come first, with the same uploader as Home (`photos_need` in the profile).
- Nothing else is edited in place. The drafted FAQs open at `/business/?k=<code>#review`, which is the existing
  review screen with a "Back to your business" link. Home's "Review your drafted FAQs" button goes there.
- Only the fields `portal_profile` builds leave the database: no billing, plan, health scores, internal
  summaries, sales-call notes or team-only research.
- A new client still gets the one-sitting sign-off first; their page is unchanged.
- **FAQs for each service are parked** (Dec 23): every client gets the FAQs for the whole business only, whatever
  their plan. One switch in the database, `portal_service_faqs_on()`, read by `portal_business` (`pro`) and
  `portal_profile`. Make it return true to bring service FAQs back for clients on the higher plan. The research
  still drafts them, so nothing has to be redone.

#### What you do: what we have for each service, and what is missing

Each service is a row: its name, one line of what we know about it ("Interior doors only"), then a box for each
thing we can have for it, ticked when we do. Each column's title has a question mark: hovering, focusing or
tapping it says what that thing is for and the one way to send it (plain text, no links). There are no totals;
the boxes are the at-a-glance view.

| Column | Ticked when | Not ticked |
|---|---|---|
| Pricing | they gave us one on Your business (`answers.service_details.<service>.smallest_job`, a number), else their website shows one | "Not yet" (they reply to any email with one number per service) |
| Photo | the service is in `portal_checklists.items.photos_have`. The column shows only for clients with a checklist row | "Add" (goes to the uploader at the top) when it is in `photos_need`, else "Not yet" |
| Service page | their website has a page about that service. The column shows only for clients whose plan includes pages (the page-request rule) and whose website we could read | "Request" opens the page request form |

- **One list of services.** `portal_service_names(client_id)` is the only definition of a client's services: the
  ones we looked up (or the list on their record, where a name with a comma stays whole), plus any service we
  track a photo for that is not on it yet. Home's photo step and Your business therefore always agree: a service
  can not be asked for a photo without being listed. To add or rename a service, change it where the list comes
  from and in the photo lists with the same spelling.
- **The lines, pages, prices and city pages** are written by the `portal-service-notes` function into
  `client_service_notes` (one row per client). It reads the client's own words (what they signed off, emails
  that mention a service, the sales call), their project posts and their website (through the site's own
  WordPress feed, `/wp-json/wp/v2/pages`), and keeps evidence only: a service with nothing specific on file has
  no line ("No details on file yet"), a page counts only if its title is really on their site, and a price only if
  it is in the site's text. City pages are found by title ("Ceres Handyman Service").
- **When it runs.** Every 15 minutes for whoever is due (`service_notes_due`): a client with a portal link and
  nothing written yet, everyone at the start of each month, and anyone whose service list changed. Nothing to set
  up per client. Until it has run for a client (`services_checked` in the profile), their page lists the services
  as before and claims nothing. Do one client now:
  `select net.http_post(url := <project url> || '/functions/v1/portal-service-notes', headers := <the cron secret header>, body := '{"client_id": 62}');`
- **Fixing a line.** The team's wording wins and is never rewritten:
  `update client_service_notes set overrides = overrides || '{"Doors": "Interior doors only"}' where client_id = 62;`
  An empty string hides that service's line.
- **See what a client gets:** `select portal_profile(<client id>) -> 'services';` and
  `select notes, pages, prices, towns, evidence, error from client_service_notes where client_id = <client id>;`

### Your brand: their colors and fonts, like a brand guide

Clients are never shown our internal design name ("Design F"). Your brand shows what they care about: how they
look (their colors and fonts) and how they sound (slogan, what sets them apart, their story).

- **Where colors and fonts come from.** The `portal-brand` function opens the home page of the client's website,
  finds the site's own style settings (the Elementor kit every HMP site is built on) and reads the named colors
  (main, second, accent, text) and the fonts used for headlines and body text. It saves them in `client_brand`
  (one row per client). No AI is involved: what is saved is exactly what the website uses, so a color left over
  from a template shows here too, the same as it does on their site.
- **What the page shows.** Up to three swatches (main, second, accent) with their color codes; the text color is
  kept in the table but not shown. The same color under two names is shown once. Each font is named, and shown
  in its own letters when it is a Google font. If headlines and body text use one font, it is shown once.
- **Nothing is guessed.** A website that could not be read, is not built on Elementor, or still has the builder's
  stock palette shows no colors, and the rest of the section stands. Only plain hex colors and plain font names
  are saved, and the page checks them again before showing them.
- **Who is read, and when.** `brand_due()` lists clients with a portal link and a website who have nothing read
  yet, and everyone again at the start of each month. A failed attempt keeps what they already have and is
  retried 6 hours later, three times, then left for 30 days.
- **Fixing a client's colors or fonts by hand.** The team's version wins and is never rewritten:
  `update client_brand set overrides = '{"colors":[{"role":"primary","hex":"#B01818"},{"role":"secondary","hex":"#1E384B"}]}' where client_id = 62;`
  Fonts work the same way: `{"fonts":{"heading":{"family":"Barlow","google":true},"body":{"family":"Barlow","google":true}}}`.
  `overrides = '{}'` goes back to what the website says.
- **Read one client now:** post `{"client_id": 62}` to the `portal-brand` function (with the cron secret).
- **See what a client gets:** `select portal_profile(<client id>) -> 'brand';` and
  `select colors, fonts, evidence, error, read_at from client_brand where client_id = <client id>;`
- **The schedule.** The function is run by a pg_cron job named `portal-brand`, every 15 minutes, only when
  someone is due. Check it exists with `select jobname, schedule from cron.job where jobname = 'portal-brand';`
  If it does not, new portal clients are not read and nobody is re-read each month until it is created:

      select cron.schedule('portal-brand', '13-59/15 * * * *', $c$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name = 'hmp_growth_project_url') || '/functions/v1/portal-brand',
          headers := jsonb_build_object('Content-Type', 'application/json',
            'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'hmp_growth_cron_secret')),
          body := '{}'::jsonb, timeout_milliseconds := 140000)
         where exists (select 1 from public.brand_due(1));
      $c$);

### The resource hub on Home

The hub lists what is in the `resources` table (active rows with an https link): guides and tools first,
then articles, videos and podcast episodes, newest first. Nothing is copied; add or retire a resource
there and the hub follows.

- **Topics to browse** come from `resource_groups`: a resource is in a group when one of its topics
  matches the group's pattern, or its type is one of the group's types.
- **"For you right now"** is up to six: first the resources tied to what we still need from that client
  (`portal_requirements.resource_id`, shown as "Helps with: ..."), then the standing picks in
  `resource_picks`, each with its own line of why.
- **Search** looks across every resource's title, full summary and topic words, whatever topic is open.
  A typed word matches the start of a word ("pric" finds "pricing"), and title matches are listed first.
- **Suggested searches** ("Other handymen ask us about") come from `resource_searches`: `label` is what
  the client sees, `query` is what goes in the search box, `sort_order` is most-asked first. The first
  eight show, the rest sit behind "More ideas". An idea that finds nothing is not shown, so a row can be
  added before its resource exists and it appears once the resource does. To add one:
  `insert into resource_searches (query, label, sort_order) values ('warranty', 'Offering a warranty', 270);`
- The hub loads after the rest of Home, so if it fails the page still works.

## Checking a change before it goes live

```
npm install        # once
npm run check      # page tests, then the accessibility and layout check
```

- `npm test` runs the page tests in `tests/` (Home and Results, Your business, Project posts). They load each
  page with sample data and check what a client would see, including that nothing a client types or we look
  up is ever treated as code.
- `npm run a11y` opens every page in Chrome at desktop and phone widths and fails on any accessibility
  finding (WCAG 2.2 AA via axe-core), sideways scrolling, tap targets under 24px, form fields under 16px,
  a missing skip link or a missing main heading. It needs Chrome; set `CHROME=/path/to/chrome` if yours is
  not at `/usr/bin/google-chrome`.
- GitHub runs both on every push (`.github/workflows/checks.yml`). The site still publishes if they fail,
  so treat a red run as "fix or revert now".
- The sample data in `tests/data/` is made up. Never put a real client's link code, name or email in this
  repo: it is public.

Standards the pages are held to: text and controls meet AA contrast, everything works by keyboard with a
visible focus ring, a "Skip to content" link comes first, every request gives up after 20 seconds and
offers "Try again", and no page loads a script from anywhere but this site.

## After changing anything in `assets/`

Run `python3 stamp.py` before committing. It stamps the stylesheet and script links on every page with
a fingerprint of the file (`/assets/portal.css?v=...`), so a browser that has the old copy saved fetches
the new one. Without it, a client can see a new page with the old look for a while.

## Where the data comes from (Supabase functions)

- `portal`: `?k=<code>&view=home` for Home, `?k=<code>&view=resources` for the resource hub, `?k=<code>&view=results` for the monthly numbers, `?k=<code>&view=reviews` for the review list and what customers say, `?k=<code>&view=calls` for the AI Receptionist leads and what callers ask for, `?k=<code>` for Project posts.
- `portal-review-themes`: writes "What people are saying about you" from a client's reviews (not called by any page).
- `portal-call-themes`: writes "What callers are asking for" from a client's AI Receptionist calls (not called by any page).
- `portal-service-notes`: writes what we know about each of a client's services, and finds their service pages, city pages and starting prices on their website (not called by any page).
- `portal-brand`: reads the colors and fonts a client's website is built from (no AI) into `client_brand`, for Your brand.
- `onboarding`: everything on Your business (read, send, saved progress, uploads and which service a photo shows).
- `portal-hub-check`: once a day, finds which higher-plan clients have a marketing hub (not called by any page).
- `onboarding-photos`: finds photos on a new client's current website (started by the database when their
  research is ready, with an hourly safety net; it is not called by any page).

## Giving an existing client a link (in Supabase)

    insert into portal_links (client_id) values (<client id>);
    select token from portal_links where client_id = <client id>;

Switch a link off: `update portal_links set revoked_at = now() where client_id = <client id>;`

`portal_links.view_count` and `last_viewed_at` count every load, the team's included. For the client's own visits, see below.

### Who has a portal, who was sent it, and who opened it

On each client's card in ClickUp (Delivery > Accounts > Account Dashboard):

| Field | Who fills it in |
|---|---|
| Portal link | `portal-tracking`, within 10 minutes of the `portal_links` row being made. Cleared when the link is switched off |
| Portal sent | Whoever sends the link picks the date |
| Portal last opened | `portal-tracking`, within 10 minutes of the client's visit |

Two views on that list: "Portal: ready to send" (a link, no sent date) and "Portal: sent, not opened".

- **Our own visits don't count** from a browser that has opened `https://portal.handymanmarketingpros.com/?team=1` once.
  Each person does it once per browser. `?team=0` undoes it.
- Every page loads `assets/portal-visit.js`, which reports the visit to the `portal-tracking` function
  (`client_last_opened_at`, `client_first_opened_at`, `client_opens` on `portal_links`).
- `portal_cards_due()` compares what each card should show with what was last put there, and the `portal-tracking`
  cron job sends the differences. A card that failed is tried again after an hour; `card_note` says why.

## Changing a page

Edit its file and push to `main`. GitHub Pages publishes it within a minute or two.
