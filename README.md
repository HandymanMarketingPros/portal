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

## Changing the page

Edit `index.html` and push to `main`. GitHub Pages publishes it within a minute or two.
