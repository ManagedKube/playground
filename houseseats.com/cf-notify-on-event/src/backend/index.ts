import type { Env } from "./env";
import { notify } from "./notify";

// Throwing marks the invocation as failed in the Cloudflare dashboard.
export default {
  async scheduled(_controller, env) {
    console.log(`Search done: ${JSON.stringify(await notify(env))}`);
  },
} satisfies ExportedHandler<Env>;
