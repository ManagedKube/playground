# houseseats-notify (Cloudflare Worker)

Every minute, logs in to houseseats.com and sends a Slack message for each show
that is new since the last search and not in `items_to_exclude.txt`. It replaces
the scheduled run of `../notify-on-event`.

- The shows seen on the last search are kept in the D1 database
  `houseseats-notify-db`. A show that leaves and comes back alerts again.
- If no shows come back (failed login, error page) or Slack fails, the saved
  state is left alone.

## Change the exclude list

Edit `items_to_exclude.txt` in **this folder** (not the one in
`../notify-on-event`): one regular expression per line, in lowercase. Merging to
`main` deploys it.

## Deploy

Pushing changes in this folder to `main` runs
`.github/workflows/houseseats-cloudflare-deploy.yml`, which applies the D1
migrations, deploys the Worker and sets its secrets.

| GitHub Actions secret | Description |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token with Workers Scripts and D1 edit permissions. |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID. |
| `HOUSESEAT_USERNAME` | houseseats.com login. |
| `HOUSESEAT_PASSWORD` | houseseats.com password. |
| `SLACK_BOT_TOKEN` | Slack bot token. |

The Slack channel is `SLACK_CHANNEL` in `wrangler.jsonc`.

## Check it

In the Cloudflare dashboard open Workers & Pages > `houseseats-notify`. Each run
logs `Search done: {...}`. Failed runs show as errors. Nothing alerts you if the
Worker stops working, so check after any change.

## Local checks

    npm ci
    npm run lint
    npm run typecheck
    npm run test:unit

After changing `src/db/schema.ts`, run `npm run db:generate`.
