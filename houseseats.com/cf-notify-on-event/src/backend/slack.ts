import type { Env } from "./env";
import type { Show } from "./houseseats";

const SHOWS_PER_MESSAGE = 20;
const TIMEOUT_MS = 15_000;

function formatShow({ id, name }: Show): string {
  const label = name.replaceAll("&#039;", "'");
  return `*[Houseseat v3]* Search found: <https://lv.houseseats.com/member/tickets/view/?showid=${id}|${label}>`;
}

export async function sendToSlack(env: Env, shows: Show[]): Promise<void> {
  if (!env.SLACK_BOT_TOKEN || !env.SLACK_CHANNEL) {
    throw new Error("SLACK_BOT_TOKEN and SLACK_CHANNEL must be set");
  }

  for (let i = 0; i < shows.length; i += SHOWS_PER_MESSAGE) {
    const response = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.SLACK_BOT_TOKEN}`,
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({
        channel: env.SLACK_CHANNEL,
        text: shows.slice(i, i + SHOWS_PER_MESSAGE).map(formatShow).join("\n"),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    // Slack reports most failures with HTTP 200 and ok: false.
    const result = await response.json<{ ok: boolean; error?: string }>();
    if (!result.ok) throw new Error(`Slack message failed: ${result.error}`);
  }
}
