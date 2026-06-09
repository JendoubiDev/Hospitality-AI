import { test, expect } from "@playwright/test";
import { dbQuery } from "./helpers/db";
import { MGR_ROOM, MGR_PROPERTY, seedManagerBooking } from "./helpers/manager";

test.describe("manager core", () => {
  // ── Scenario 1: login → home shows the owned property ──
  // The session is provided by the `setup` project's storageState. The owned
  // property name renders in the sidebar PropertySwitcher trigger (sourced from
  // /api/property → usePlan().propertyName), proving session + ownership scope.
  test("login → home shows the owned property", async ({ page }) => {
    await page.goto("/manager/home");
    await expect(page).toHaveURL(/\/manager\/home/);
    await expect(page.getByText("E2E Manager Hotel").first()).toBeVisible({ timeout: 15_000 });
  });

  // ── Scenario 2: unauthenticated → redirected to /login ──
  // A fresh context with NO storageState hits the middleware guard
  // (src/lib/supabase/middleware.ts) which redirects /manager/* → /login.
  test("unauthenticated → redirected to /login", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const p = await ctx.newPage();
    await p.goto("/manager/bookings");
    await expect(p).toHaveURL(/\/login/, { timeout: 15_000 });
    await ctx.close();
  });
});
