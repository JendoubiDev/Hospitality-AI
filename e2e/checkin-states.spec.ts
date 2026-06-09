import { test, expect } from "@playwright/test";
import {
  seedStayBooking,
  guideToken,
  startCheckin,
  seedCompanionGuest,
  markPrecheckinComplete,
  seedComplianceSubmission,
  gotoGuestDoc,
  completeGuestDoc,
  fillVerify,
  consent,
  waitForSuccess,
} from "./helpers/checkin-flow";
import { dbQuery } from "./helpers/db";

/**
 * Check-in STATE scenarios (Wave 2, Task 5):
 *  1. Companion self-service upload via /guest-doc/[token]
 *  2. Edit after pre-check-in (no duplicate booking_guests row)
 *  3. Compliance lock (manifest edit unavailable)
 *
 * The companion page + the edit re-submit drive the camera/selfie wizard, both
 * of which are RequirePhone-gated (desktop renders a phone-handoff QR), so they
 * run on the MOBILE project only. The compliance-lock card renders BEFORE the
 * RequirePhone wrapper (early return in the wizard page), so it runs on both.
 */
test.describe("check-in states", () => {
  test("companion upload → extracted_fields + document_id persisted on the companion row", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === "desktop",
      "guest-doc page is phone-only (RequirePhone QR gate on desktop)",
    );

    // 2-adult booking so the booker + one companion are expected.
    const { id } = await seedStayBooking({ adults: 2 });
    const { guestId, token } = await seedCompanionGuest(id);

    await gotoGuestDoc(page, token);
    await completeGuestDoc(page);

    // /extract persisted the OCR snapshot + uploaded-doc FK on the companion's
    // own row (keyed by guestId, not the booker's).
    const rows = await dbQuery<{
      extracted_fields: unknown;
      document_id: string | null;
      ai_verification_status: string;
    }>(
      `select extracted_fields, document_id, ai_verification_status
       from booking_guests where id = $1`,
      [guestId],
    );
    expect(rows.length).toBe(1);
    expect(rows[0].extracted_fields).toBeTruthy();
    expect(rows[0].document_id).toBeTruthy();
    // No Didit key → liveness null → not auto-verified → host review.
    expect(rows[0].ai_verification_status).toBe("manual_review");
  });

  test("edit after pre-check-in → re-submit updates in place, no duplicate row", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === "desktop",
      "edit re-submit drives the wizard (RequirePhone QR gate on desktop)",
    );

    const { id } = await seedStayBooking();
    // A booker row already persisted from the first pass + precheckin marker.
    await dbQuery(
      `insert into booking_guests
         (booking_id, full_name, first_name, last_name, birth_date,
          nationality, residence_country, birth_place_country, sex,
          doc_type, doc_number, doc_issuing_country, is_minor)
       values ($1, 'E2E DOCUMENT', 'E2E', 'DOCUMENT', '1990-01-01',
               'IT', 'IT', 'IT', 'M', 'passport', 'E2E1234567', 'IT', false)`,
      [id],
    );
    await markPrecheckinComplete(id);

    const token = guideToken(id);
    await startCheckin(page, id, token, { expectUpload: false });

    // Edit entry: the "already completed" summary, not a fresh upload step.
    await expect(
      page.getByRole("heading", { name: /check-in completed/i }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/registered guests/i)).toBeVisible();

    const before = await dbQuery<{ n: string }>(
      `select count(*)::text as n from booking_guests where booking_id = $1`,
      [id],
    );
    expect(before[0].n).toBe("1");

    // Enter the wizard pre-filled at the verify step.
    await page.getByRole("button", { name: /edit my details/i }).click();
    // Verify step arrives pre-filled with the persisted booker data.
    await fillVerify(page);
    await consent(page);
    await waitForSuccess(page);

    // The manifest PATCH upserts the existing row (unique on
    // booking_id+lower(full_name)+birth_date) — no second row created.
    const after = await dbQuery<{ n: string }>(
      `select count(*)::text as n from booking_guests where booking_id = $1`,
      [id],
    );
    expect(after[0].n).toBe("1");
  });

  test("compliance lock → locked card shown, manifest edit unavailable", async ({
    page,
  }) => {
    const { id } = await seedStayBooking();
    await seedComplianceSubmission(id);

    const token = guideToken(id);
    await startCheckin(page, id, token, { expectUpload: false });

    // The wizard renders the locked card (data.complianceLocked === true).
    await expect(
      page.getByRole("heading", { name: /check-in already submitted/i }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText(/registered with the authorities/i),
    ).toBeVisible();

    // The doc-upload step never mounts — no docType selector, no Continue.
    await expect(page.locator("#docType")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^continue$/i }),
    ).toHaveCount(0);
  });
});
