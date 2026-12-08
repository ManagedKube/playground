import path from "node:path";
import { defineWorkersConfig, readD1Migrations } from "@cloudflare/vitest-pool-workers/config";

export default defineWorkersConfig(async () => {
  const migrations = await readD1Migrations(path.join(__dirname, "drizzle"));

  return {
    test: {
      include: ["src/tests/**/*.test.ts"],
      setupFiles: ["./src/tests/apply-migrations.ts"],
      poolOptions: {
        workers: {
          wrangler: { configPath: "./wrangler.jsonc" },
          miniflare: {
            bindings: {
              TEST_MIGRATIONS: migrations,
              HOUSESEAT_USERNAME: "test-user",
              HOUSESEAT_PASSWORD: "test-password",
              SLACK_BOT_TOKEN: "test-slack-token",
            },
          },
        },
      },
    },
  };
});
