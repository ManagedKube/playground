import type { Env } from "./env";
import { run } from "./run";

export default {
  async scheduled(controller, env) {
    await run(env, controller.scheduledTime);
  },
} satisfies ExportedHandler<Env>;
