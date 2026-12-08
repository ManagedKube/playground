import type { Env } from "./env";

const TIMEOUT_MS = 10_000;

export async function sendToSlack(env: Env, channel: string, text: string): Promise<void> {
  if (!env.SLACK_BOT_TOKEN || !channel) {
    throw new Error("SLACK_BOT_TOKEN and the Slack channel must be set");
  }

  const response = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.SLACK_BOT_TOKEN}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({ channel, text }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  // Slack reports most failures with HTTP 200 and ok: false.
  const result = await response.json<{ ok: boolean; error?: string }>();
  if (!result.ok) throw new Error(`Slack message failed: ${result.error}`);
}
