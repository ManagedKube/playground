import { ITEMS } from "./items";
import { search } from "./nellis";

const INTERVAL_MS = 5 * 60_000;

// Test version: does nellisauction.com answer a Worker, and at what CPU cost?
// Each run does the next search in the lists. Throwing marks the invocation as
// failed in the Cloudflare dashboard.
export default {
  async scheduled(controller) {
    const item = ITEMS[Math.floor(controller.scheduledTime / INTERVAL_MS) % ITEMS.length];
    const result = await search(item);
    const line = JSON.stringify({ item, ...result });
    if (result.outcome !== "ok") throw new Error(`Search failed: ${line}`);
    console.log(`Search done: ${line}`);
  },
} satisfies ExportedHandler;
