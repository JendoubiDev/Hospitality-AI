import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: [
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
          ],
        },
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["Pixel 5"], // 393px — chromium-backed mobile viewport, Bedly is mobile-first
        launchOptions: {
          args: [
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
          ],
        },
      },
    },
  ],
  // Readiness probe: NOT /api/health — that route returns 503 ("degraded")
  // whenever optional integrations (twilio/resend/anthropic/slack/vapid/cron…)
  // are unset, which they always are in CI. Playwright's webServer waits for a
  // 2xx, so /api/health would hang the run forever. Instead we hit the seeded
  // /book/<E2E Hotel id> page: it's a pure client shell that returns 200 the
  // moment `next start` is serving (no server-side data fetch), regardless of
  // integration env. The DB is already seeded before the server boots, but we
  // don't even depend on that here.
  webServer: process.env.CI
    ? {
        command: "pnpm start",
        url: "http://localhost:3000/book/e0000000-0000-4000-8000-0000000000a1",
        reuseExistingServer: false,
        timeout: 120_000,
      }
    : undefined,
});
