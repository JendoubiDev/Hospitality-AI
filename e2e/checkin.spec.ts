import { test, expect } from "@playwright/test";
import {
  seedStayBooking,
  guideToken,
  startCheckin,
  gotoPortal,
  uploadDoc,
  captureSelfie,
  fillVerify,
  consent,
  waitForSuccess,
} from "./helpers/checkin-flow";
import { dbQuery } from "./helpers/db";

/**
 * Stay portal / check-in wizard E2E.
 *
 * The wizard at /stay/[id]/check-in is gated by RequirePhone: on a desktop
 * viewport (wide + fine pointer) it renders a phone-handoff QR instead of the
 * wizard — by design, the guest CANNOT complete check-in on a laptop. So the
 * two wizard-driving scenarios run on the MOBILE project only (Pixel 5 — touch
 * + 393px → wizard renders). The bad-token scenario hits the portal landing
 * page (no RequirePhone gate) and runs on both projects.
 */
test.describe("stay portal / check-in wizard", () => {
  test("single-guest happy path → manifest persisted, precheckin set", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === "desktop",
      "wizard is phone-only (RequirePhone QR gate on desktop)",
    );

    const { id } = await seedStayBooking();
    const token = guideToken(id);

    await startCheckin(page, id, token);
    await uploadDoc(page);
    await captureSelfie(page);
    // Verify step shows the canned OCR prefill ("E2E"/"DOCUMENT"); fillVerify
    // asserts that and completes the one extraction can't supply (residence).
    await fillVerify(page);
    await consent(page);
    await waitForSuccess(page);

    // booking_guests row exists with the extraction snapshot persisted.
    const bg = await dbQuery<{ extracted_fields: unknown }>(
      `select extracted_fields from booking_guests where booking_id = $1`,
      [id],
    );
    expect(bg.length).toBeGreaterThanOrEqual(1);
    expect(bg[0].extracted_fields).toBeTruthy();

    // bookings.precheckin_completed_at stamped by the final manifest PATCH.
    const bk = await dbQuery<{ precheckin_completed_at: string | null }>(
      `select precheckin_completed_at from bookings where id = $1`,
      [id],
    );
    expect(bk[0].precheckin_completed_at).toBeTruthy();
  });

  test("no Didit key → guest awaits host review (face_verified not true)", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === "desktop",
      "wizard is phone-only (RequirePhone QR gate on desktop)",
    );

    const { id } = await seedStayBooking();
    const token = guideToken(id);

    await startCheckin(page, id, token);
    await uploadDoc(page);
    await captureSelfie(page);
    await fillVerify(page);
    await consent(page);
    await waitForSuccess(page);

    // DIDIT_API_KEY is unset → liveness soft-fails to null → face_verified is
    // never auto-set to true. The guest stays in the host review queue.
    const bg = await dbQuery<{ face_verified: boolean | null }>(
      `select face_verified from booking_guests where booking_id = $1`,
      [id],
    );
    expect(bg.length).toBeGreaterThanOrEqual(1);
    expect(bg[0].face_verified).not.toBe(true);
  });

  test("invalid token → portal shows an error, no booking data", async ({
    page,
  }) => {
    const { id, ref } = await seedStayBooking();

    await gotoPortal(page, id, "0.deadbeef");

    // Portal error card: "Guide not found" / "This link may be expired or invalid."
    await expect(page.getByText(/guide not found/i)).toBeVisible({
      timeout: 15_000,
    });
    // The real booking ref must never leak on a bad-token render.
    await expect(page.getByText(ref)).toHaveCount(0);
  });
});
