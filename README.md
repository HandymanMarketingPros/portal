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
Project posts and Results send them to Your business, where the other menu items show a padlock.
Sending their setup unlocks everything. Someone who was already a client well before the order, or
who has no onboarding page at all, is never locked.

To unlock a client by hand (for example, they onboarded by phone):
`update onboarding_profiles set submitted_at = now(), status = 'submitted' where token = '<code>';`

## Pages

| Page | Address | File | Status |
| --- | --- | --- | --- |
| Home | `/` | `index.html` | Live: needed first, project posts, links, billing. A client with a row in `portal_checklists` gets their own check-marked list; for everyone else the checklist, "still need from you" list and resource hub say "Coming soon". |
| Your business | `/business/` | `business/index.html` | Live for clients who ordered after the new onboarding started. "Coming soon" for everyone else. |
| Project posts | `/posts/` | `posts/index.html` | Live. |
| Results | `/results/` | `results/index.html` | Live as the "first months" page (what to expect, what speeds it up). The monthly numbers say "Coming soon". |

`onboarding/index.html` only forwards old `/onboarding/` links to `/business/`.

Every page follows the dashboard mockup section by section. A section with real data behind it works;
a section that is not connected yet keeps its place in the layout and says "Coming soon". No page
shows sample numbers.

`assets/portal.css` and `assets/portal.js` hold the shared look and menu for Home and Results. The
Project posts and Your business pages carry their own copy of the same styles.

### Your business (onboarding: "We did our homework")

When an order arrives, the HMP Brain looks the business up and saves what it found. Until the client
sends it, this page is their punch list: they sign off each card ("Looks right") or fix it, the card
moves to "Already taken care of" in the side column, a progress bar tracks how far they are, and "Send
to my build team" unlocks when every card is signed off. There is no menu on it, so they finish in one
sitting; until they send it, the menu shows the other pages with a padlock. Their answers are saved to
`onboarding_profiles.answers`. Uploaded logos, photos and insurance certificates go to the private
`onboarding-uploads` storage bucket and are listed in `onboarding_files` (service photos carry the
service name in `label`).

After they send it, the page shows what they signed off, read-only, with the portal menu.

- The services a client can pick come from the `onboarding_services` table.
- The four site designs and their example links are the `DESIGNS` list at the top of the page's script.
- The standing "things only you know" questions are the first four entries of `GAPS` in `setup()`.
- A page can be sent once. To let a client send again: `update onboarding_profiles set submitted_at = null, status = 'ready' where token = '<code>';`

### A checklist on Home for one client

A client can be given a plain checklist on Home: ticked boxes for what we have, empty boxes for what
we still need. Nothing to fill in; they send things by email. It is one row in `portal_checklists`,
keyed by the client's id, with an `items` column like this:

    {"done": ["Hero photo", "Google Business Profile access"],          -- ticked
     "need": ["Pricing: a \"Starting at\" minimum price for each service"], -- empty box; text before ": " is the title, the rest is the note
     "photos_have": ["Light Plumbing"],                                  -- services we have real photos for (ticked)
     "photos_need": ["Drywall Repair"]}                                  -- services we still need photos for (empty box)

When something comes in, move it from `need` to `done` (or from `photos_need` to `photos_have`) and
the page follows. The service photos count as one item on the progress bar. Delete the row and the
client's Home goes back to the general page.

### Setup pages (parked)

The Your business page can also run as a "setup" page for an existing client: the prices, questions
and photos flow for the services already on their site. It is a row in `onboarding_profiles` with
`kind = 'setup'` and a `setup` column of `{"services": [...]}`; inserting it with `status = 'queued'`
drafts two questions per service. No client has one switched on: a profile with `active = false` is
kept in the database but never shown. A setup page never locks the client's portal.

## After changing anything in `assets/`

Run `python3 stamp.py` before committing. It stamps the stylesheet and script links on every page with
a fingerprint of the file (`/assets/portal.css?v=...`), so a browser that has the old copy saved fetches
the new one. Without it, a client can see a new page with the old look for a while.

## Where the data comes from (Supabase functions)

- `portal`: `?k=<code>&view=home` for Home, `?k=<code>` for Project posts.
- `onboarding`: everything on Your business (read, send, uploads).

## Giving an existing client a link (in Supabase)

    insert into portal_links (client_id) values (<client id>);
    select token from portal_links where client_id = <client id>;

Switch a link off: `update portal_links set revoked_at = now() where client_id = <client id>;`

`portal_links.view_count` and `last_viewed_at` show whether a client has opened their portal.

## Changing a page

Edit its file and push to `main`. GitHub Pages publishes it within a minute or two.
