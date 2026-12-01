# HMP client portal

The page clients see at https://portal.handymanmarketingpros.com/

## What is here

- `index.html`: the Project posts page. One file, no build step.
- `CNAME`: tells GitHub Pages to serve this repository at portal.handymanmarketingpros.com.
- `robots.txt`: asks search engines to stay out.
- `.nojekyll`: tells GitHub Pages to serve the files as they are.

## How it works

A client opens their private link:

    https://portal.handymanmarketingpros.com/?k=<their 64-character code>

The page sends that code to the `portal` function in the HMP Brain (Supabase), which returns
that one client's project posts. The page holds no keys and reads no tables. A missing, wrong
or switched-off code shows a "This link isn't working" message and no data.

## Giving a client a link (in Supabase)

    insert into portal_links (client_id) values (<client id>);
    select token from portal_links where client_id = <client id>;

Switch a link off: `update portal_links set revoked_at = now() where client_id = <client id>;`

Replace a leaked link: delete the client's row from `portal_links` and insert it again.

`portal_links.view_count` and `last_viewed_at` show whether a client has opened their page.

## Onboarding page ("We did our homework")

`onboarding/index.html` is the page a new client opens once, in place of the old onboarding form.
Their link is:

    https://portal.handymanmarketingpros.com/onboarding/?k=<64-character code from onboarding_profiles.token>

When an order arrives, the HMP Brain looks the business up and saves what it found. The page shows
that as a punch list: the owner signs off each card ("Looks right") or fixes it, a tape measure
tracks progress, and "Send to my build team" unlocks when every card is signed off. Their answers
are saved to `onboarding_profiles.answers`. Uploaded logos, photos and insurance certificates go to
the private `onboarding-uploads` storage bucket and are listed in `onboarding_files` (service photos
carry the service name in `label`).

- The services a client can pick come from the `onboarding_services` table.
- The four site designs and their example links are the `DESIGNS` list at the top of the page's script.
- The standing "things only you know" questions are the first four entries of `GAPS` in `setup()`.
- A page can be sent once. To let a client send again: `update onboarding_profiles set submitted_at = null, status = 'ready' where token = '<code>';`

## Changing the page

Edit `index.html` or `onboarding/index.html` and push to `main`. GitHub Pages publishes it within a minute or two.
