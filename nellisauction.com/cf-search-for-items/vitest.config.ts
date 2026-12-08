import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const migrations = await readD1Migrations(path.join(import.meta.dirname, "drizzle"));

  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: { TEST_MIGRATIONS: migrations, SLACK_BOT_TOKEN: "test-slack-token" },
        },
      }),
    ],
    test: {
      include: ["src/tests/**/*.test.ts"],
      setupFiles: ["./src/tests/apply-migrations.ts"],
    },
  };
});
