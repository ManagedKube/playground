# nellis-search (Cloudflare Worker)

Each morning, searches nellisauction.com for the items on the Christie, Gar and
Geo lists and sends a Slack message to that person's channel for each item that
is available. It replaces the scheduled runs of `../search_for_items`.

- Starts at 4:00 a.m. Pacific and does one search per minute.
- A failed search (CAPTCHA, error page, Slack failure) goes to the back of the
  queue and is tried up to 3 times.
- Anything still unchecked is listed in a Slack message to its owner, when the
  queue is finished or at 5:55 a.m.
- The day's queue and results are kept for 14 days in the D1 database
  `nellis-search-db`.

## Change a list

Edit `../search_for_items/items_to_search_for_<name>.txt`, one search per line.
Merging to `main` deploys it, and it applies from the next morning (or at once if
that day's run has not started). The 4:00-5:55 window fits about 110 searches,
fewer if many need retries.

## Deploy

Pushing changes in this folder, or to those lists, to `main` runs
`.github/workflows/nellis-cloudflare-deploy.yml`, which applies the D1
migrations, deploys the Worker and sets its secret.

| GitHub Actions secret | Description |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token with Workers Scripts and D1 edit permissions. |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID. |
| `SLACK_BOT_TOKEN` | Slack bot token. |

The Slack channels are in `wrangler.jsonc`.

## Check it

In the Cloudflare dashboard open Workers & Pages > `nellis-search`. Each search
logs `Search done: {...}`, and a failed one is an error. To see a day's results,
run this in the D1 console for `nellis-search-db`:

    SELECT run_date, owner, SUM(done) AS checked, COUNT(*) AS total
    FROM searches GROUP BY run_date, owner ORDER BY run_date DESC;

If the Worker stops running altogether, nothing alerts you.

## Local checks

Needs Node 22.

    npm ci
    npm run lint
    npm run typecheck
    npm run test:unit

After changing `src/db/schema.ts`, run `npm run db:generate`.
