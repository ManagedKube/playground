# nellis-search (Cloudflare Worker)

**Test version.** Every 5 minutes it runs one search from the Christie, Gar and
Geo lists in `../search_for_items` and logs the result. It sends nothing to
Slack. The GitHub Actions workflows still do the real searches.

It answers two questions before the full version is built:

- Does nellisauction.com answer requests from Cloudflare, or send a CAPTCHA?
- Is the CPU time within the Workers Free limit of 10 ms?

## Check it

In the Cloudflare dashboard open Workers & Pages > `nellis-search`.

- Logs: a good run logs `Search done: {...}`. A failed one is an error starting
  `Search failed:` with `outcome` `captcha` or `unrecognized`.
- Metrics: CPU time and the number of errors.

## Deploy

Pushing changes in this folder, or to the item lists, to `main` runs
`.github/workflows/nellis-cloudflare-deploy.yml`. It needs the GitHub Actions
secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## Local checks

Needs Node 22.

    npm ci
    npm run lint
    npm run typecheck
    npm run test:unit
