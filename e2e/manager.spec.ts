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

  // ── Scenario 3: manual booking creation persists + appears in the list ──
  // Dates are prefilled via the ?checkIn=&checkOut= query params the form
  // reads from searchParams (avoids driving the calendar popover 400+ days
  // out). Room is the Radix Select; total auto-fills from room price × nights.
  // POST /api/bookings/manual creates a guest-by-email + booking on MGR_ROOM.
  test("manual booking creation persists + appears in the list", async ({ page }) => {
    const email = `e2e-mgr-${Date.now()}@test.bedly.io`;
    const guestName = `Mgr Tester ${Date.now()}`;
    // Far-future window so it can't collide with any other fixture's dates.
    const inDate = new Date();
    inDate.setDate(inDate.getDate() + 420);
    const outDate = new Date(inDate);
    outDate.setDate(outDate.getDate() + 2);
    const iso = (d: Date) => d.toISOString().slice(0, 10);

    await page.goto(`/manager/bookings/new?checkIn=${iso(inDate)}&checkOut=${iso(outDate)}`);

    // Room — Radix Select: click trigger, then the room option.
    await page.locator("#room").click();
    await page.getByRole("option", { name: /E2E Manager Room/ }).click();

    await page.locator("#guestName").fill(guestName);
    await page.locator("#guestEmail").fill(email);
    await page.locator("#adults").fill("2");

    // total auto-fills (room price × nights) once room+dates are set; assert it
    // is non-empty before submit so we don't post total=0.
    await expect(page.locator("#total")).not.toHaveValue("");

    await page.getByRole("button", { name: /Create booking|Crea prenotazione/i }).click();

    // Form redirects to /manager/bookings on success.
    await expect(page).toHaveURL(/\/manager\/bookings(\?|$)/, { timeout: 15_000 });

    // DB assert: the booking persisted on MGR_ROOM with the typed email + adults=2.
    const rows = await dbQuery<{ adults: number; email: string; status: string }>(
      `select b.adults, g.email, b.status
         from bookings b join guests g on g.id = b.guest_id
        where b.room_id = $1 and g.email = $2
        order by b.created_at desc limit 1`,
      [MGR_ROOM, email],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ adults: 2, email });

    // It appears in the list (guest name is rendered per row).
    await expect(page.getByText(guestName).first()).toBeVisible({ timeout: 15_000 });
  });

  // ── Scenario 4: confirm a booking action transitions its status ──
  // The booking detail page's primary action for a CONFIRMED booking is
  // "Check In Guest" (src/app/manager/bookings/[id]/page.tsx primaryAction).
  // There is no separate "Confirm" control on the detail page, so we seed a
  // confirmed booking and drive confirmed → checked-in via the checkInGuest
  // server action, asserting the DB transition.
  test("booking action transitions status (confirmed → checked-in)", async ({ page }) => {
    const { id } = await seedManagerBooking({ status: "confirmed" });
    await page.goto(`/manager/bookings/${id}`);

    // Primary action button (sticky header) opens the confirm dialog.
    await page.getByRole("button", { name: /Check In Guest/i }).first().click();
    // Dialog's confirm button (also labelled "Check In Guest") fires the action.
    await page.getByRole("button", { name: /Check In Guest/i }).last().click();

    // Success redirects back to the list.
    await expect(page).toHaveURL(/\/manager\/bookings(\?|$)/, { timeout: 15_000 });

    const rows = await dbQuery<{ status: string }>(
      `select status from bookings where id = $1`,
      [id],
    );
    expect(rows[0].status).toBe("checked-in");
  });

  // ── Scenario 5: property settings save persists + survives reload ──
  // The house-rules field lives in the collapsible Operations <details>
  // section (settings/property/page.tsx); we expand it, edit to a unique
  // marker, Save (StickySaveBar → PUT /api/property writes settings.houseRules),
  // then reload and assert the marker persists in the UI AND in the DB.
  test("property settings save persists and survives reload", async ({ page }) => {
    const marker = `E2E rules ${Date.now()}`;
    await page.goto("/manager/settings/property");

    // Expand the Operations section (its <details> is collapsed by default).
    const houseRules = page.locator("#house-rules");
    if (!(await houseRules.isVisible())) {
      await page.locator("summary").filter({ hasText: "Operations" }).click();
    }
    await expect(houseRules).toBeVisible({ timeout: 10_000 });

    await houseRules.fill(marker);

    // The StickySaveBar appears once the form is dirty; click its Save button.
    await page.getByRole("button", { name: /Save Changes|Salva modifiche/i }).click();
    // Wait for the success toast before reloading.
    await expect(page.getByText(/Settings saved|Impostazioni salvate/i)).toBeVisible({ timeout: 15_000 });

    // DB assert.
    const rows = await dbQuery<{ hr: string }>(
      `select settings->>'houseRules' as hr from properties where id = $1`,
      [MGR_PROPERTY],
    );
    expect(rows[0].hr).toBe(marker);

    // UI persistence across reload.
    await page.reload();
    const houseRulesAfter = page.locator("#house-rules");
    if (!(await houseRulesAfter.isVisible())) {
      await page.locator("summary").filter({ hasText: "Operations" }).click();
    }
    await expect(houseRulesAfter).toHaveValue(marker, { timeout: 15_000 });
  });

  // ── Scenario 6: bookings list shows seeded bookings; status filter narrows ──
  // The list renders the guest name per row (not booking_ref), so we seed two
  // bookings with distinct guest names. The ListPageToolbar status filter is a
  // Radix Select; selecting "Confirmed" filters the body to confirmed rows.
  test("bookings list shows seeded bookings and the status filter narrows them", async ({ page }) => {
    const stamp = Date.now();
    const pendingName = `Pending Guest ${stamp}`;
    const confirmedName = `Confirmed Guest ${stamp}`;
    // Explicit, distinct dates so the two seeds never share a check-in day
    // (the default random spread could collide → identical dates on one room).
    await seedManagerBooking({ status: "pending", guestName: pendingName, checkInDays: 410 });
    await seedManagerBooking({ status: "confirmed", guestName: confirmedName, checkInDays: 440 });

    await page.goto("/manager/bookings");

    // Both seeded bookings appear under the default "All" filter.
    await expect(page.getByText(pendingName).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(confirmedName).first()).toBeVisible();

    // Apply the "Confirmed" status filter via the toolbar Select.
    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: "Confirmed", exact: true }).click();

    // The confirmed row remains; the pending row is filtered out.
    await expect(page.getByText(confirmedName).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(pendingName)).toHaveCount(0);
  });
});
