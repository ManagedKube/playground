import type { Env } from "./env";
import { fetchShows } from "./houseseats";

// Connectivity test only: log in, count the shows, write the result to the logs.
// No state and no Slack messages yet.
export default {
  async scheduled(_controller, env) {
    const { shows, ...result } = await fetchShows(env);
    const summary = JSON.stringify({ ...result, showCount: shows.length });

    // Throwing marks the invocation as failed in the Cloudflare dashboard.
    if (shows.length === 0) throw new Error(`No shows found: ${summary}`);
    console.log(`Shows found: ${summary}`);
  },
} satisfies ExportedHandler<Env>;
