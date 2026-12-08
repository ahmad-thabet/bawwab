import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests (plan v0.2.0): run against a production build
 * (`pnpm start`) with the CI Postgres service. The app must be built
 * first (`pnpm build`); Playwright starts the server itself.
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3100",
  },
  webServer: {
    command: "pnpm start",
    url: "http://localhost:3100/api/health",
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
    env: {
      PORT: "3100",
      AUTH_SECRET: process.env.AUTH_SECRET ?? "e2e-secret-e2e-secret-e2e-secret",
      APP_URL: process.env.APP_URL ?? "http://localhost:3100",
    },
  },
});
