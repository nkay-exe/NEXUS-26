import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": src } },
  test: {
    projects: [
      {
        resolve: { alias: { "@": src } },
        test: { name: "unit", include: ["src/**/*.test.ts"], environment: "node" },
      },
      {
        resolve: { alias: { "@": src } },
        test: {
          name: "db",
          include: ["supabase/tests/db/**/*.test.ts"],
          environment: "node",
          // All database suites share one test database, so run them one at a time.
          fileParallelism: false,
          hookTimeout: 60_000,
        },
      },
      {
        resolve: { alias: { "@": src } },
        test: {
          name: "integration",
          include: ["supabase/tests/integration/**/*.test.ts"],
          environment: "node",
          fileParallelism: false,
          hookTimeout: 60_000,
          testTimeout: 30_000,
        },
      },
    ],
  },
});
