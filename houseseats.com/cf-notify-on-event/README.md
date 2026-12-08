# houseseats-notify (Cloudflare Worker)

Step 1 of moving `../notify-on-event` to Cloudflare: every 5 minutes, log in and
count the shows. It keeps no state and sends no Slack messages. The Python job
stays in charge of alerts.

## Deploy

Pushing changes in this folder to `main` runs
`.github/workflows/houseseats-cloudflare-deploy.yml`.

GitHub Actions secrets:

| Secret | Description |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token with Workers Scripts edit permission (D1 edit too, for the next step). |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID. |
| `HOUSESEAT_USERNAME` | houseseats.com login. |
| `HOUSESEAT_PASSWORD` | houseseats.com password. |

## Check the result

In the Cloudflare dashboard open Workers & Pages > `houseseats-notify`:

- Logs: `Shows found: {...}` with a non-zero `showCount` means it works.
  `No shows found` means the login failed or the site refused the request.
- CPU time per invocation must stay under the free plan's 10 ms.

## Local checks

    npm ci
    npm run lint
    npm run typecheck
    npm run test:unit
