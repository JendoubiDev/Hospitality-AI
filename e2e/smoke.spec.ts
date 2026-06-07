import { test, expect } from "@playwright/test";

const E2E_HOTEL = "e0000000-0000-0000-0000-0000000000a1";

test("booking widget renders for the seeded property", async ({ page }) => {
  await page.goto(`/book/${E2E_HOTEL}`);
  // DateStep heading
  await expect(page.getByText(/select your dates/i).first()).toBeVisible({ timeout: 15_000 });
  // Continue CTA (may include price suffix "Continue · From …" or plain "Continue")
  await expect(
    page.getByRole("button", { name: /continue/i }).first()
  ).toBeVisible({ timeout: 15_000 });
});
