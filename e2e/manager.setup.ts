import { test as setup, expect } from "@playwright/test";

const AUTH_FILE = "e2e/.auth/manager.json";

setup("authenticate as host via demo-login", async ({ page, baseURL }) => {
  // The app's real session path: demo-login mints + verifies a magiclink OTP
  // server-side and sets sb-* cookies on the response. Use the page's request
  // context (shares the browser context cookie jar) so the cookies land in the
  // context we then save as storageState.
  // The middleware (src/proxy.ts) enforces a CSRF same-origin check on all
  // mutating /api/* requests: an absent/foreign Origin → 403. page.request.post
  // doesn't attach an Origin by default (it's an API context, not a page fetch),
  // so we set it explicitly to baseURL, which is in the allowed-origins list.
  const res = await page.request.post(`${baseURL}/api/auth/demo-login`, {
    headers: { Origin: baseURL ?? "http://localhost:3000" },
    data: { email: "e2e-host@test.bedly.io", code: "123456" },
  });
  expect(
    res.ok(),
    `demo-login failed: ${res.status()} ${await res.text()}`,
  ).toBeTruthy();

  // Sanity: the session works — /manager/home loads (not redirected to /login).
  await page.goto("/manager/home");
  await expect(page).toHaveURL(/\/manager\/home/, { timeout: 15_000 });

  // Suppress first-run overlays that would intercept pointer events in the
  // manager specs: the 4-slide WelcomeTour (localStorage "bedly-welcome-seen",
  // src/components/manager/WelcomeTour.tsx) and the home onboarding checklist
  // (localStorage "onboarding-dismissed", src/app/manager/home/page.tsx). Both
  // are localStorage-gated and otherwise reappear on every fresh storageState.
  await page.evaluate(() => {
    localStorage.setItem("bedly-welcome-seen", "true");
    localStorage.setItem("onboarding-dismissed", "true");
  });

  await page.context().storageState({ path: AUTH_FILE });
});
