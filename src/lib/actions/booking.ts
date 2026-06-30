"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { findOrCreateGuest } from "@/lib/data/guests";
import { enqueueEmail } from "@/lib/email/outbox";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyByRoomId } from "@/lib/supabase/get-property-id";
import { composeStayTerms } from "@/lib/agreements/compose-terms";
import { describePolicy } from "@/lib/cancellation-policy";
import { readPolicy } from "@/lib/cancellation-policy";
import { readPaymentPolicy, calculateSplit } from "@/lib/payment-policy";
import { readBankTransfer } from "@/lib/bank-transfer";
import { calcExtraPrice } from "@/lib/pricing/extras";
import { readCityTaxConfig, calcCityTax } from "@/lib/pricing/city-tax";
import { isWithinBookingWindow } from "@/lib/booking-window";
import { calculateRoomTotal } from "@/lib/pricing/booking-total";
import { nightsBetween } from "@/lib/utils/nights";
import { createEmailVerification } from "@/lib/email-verification";
import { notifyHostNewBooking } from "@/lib/push/notify-host";
import { computeLateCheckinFee } from "@/lib/types/late-checkin";
import type { LateCheckinTier } from "@/lib/types/late-checkin";
import { createBookingGuests } from "@/lib/booking-guests/db";
import { isTwilioVerifyConfigured } from "@/lib/twilio";
import type { BookingGuestInput } from "@/lib/booking-guests/types";
import { generateGuideToken } from "@/lib/guide-token";
import { normalizeCurrency, formatMoney } from "@/lib/currency";

export async function submitBooking(data: {
  room_id: string;
  check_in: string;
  check_out: string;
  guest: {
    name: string;
    email: string;
    phone: string;
    marketingConsent?: boolean;
    // #195 — booker's identity for TULPS Art. 109 manifest. Optional
    // here because mid-rollout clients may not send them yet; we
    // inline-skip manifest creation when the booker hasn't filled them.
    birthDate?: string;
    nationality?: string;
  };
  extras: Array<{ id: string; name: string; price: number }>;
  total: number;
  payMethod: string;
  group_ref?: string;
  adults?: number;
  children?: number;
  children_under_age_count?: number;
  expected_arrival_time?: string; // HH:MM
  late_checkin_fee?: number;
  // #195 — additional party members beyond the booker
  additional_guests?: Array<{
    fullName: string;
    // v2 split-name (migration 073)
    firstName?: string;
    lastName?: string;
    birthDate: string;
    nationality: string;
    email?: string;
    isMinor: boolean;
    parentRef?: string;
    // Migration 073 compliance fields
    sex?: "M" | "F";
    birthPlaceCountry?: string;
    residenceCountry?: string;
    docType?: "passport" | "identity_card" | "drivers_license" | "residence_permit";
    docNumber?: string;
    docIssuingCountry?: string;
  }>;
  // Stay-terms acceptance (widget-only path).
  terms_accepted?: boolean;
  // Conditional OTP (spec 2026-06-06): pay option picked in ReviewStep +
  // client-observed Twilio outage. See unpaid-booking gate below.
  pay_option?: "now" | "at_property" | "bank_transfer";
  otp_unavailable?: boolean;
  client_locale?: "en" | "it" | "de" | "fr";
  client_ip?: string;
  client_user_agent?: string;
}) {
  // Resolve the property via the room_id the widget submitted — this is the
  // canonical public path (guest widget has no session). The old getProperty()
  // required an authenticated host and threw for guest bookings, which the
  // widget masked with a client-generated booking ref. Now we fail loud here
  // instead of letting a phantom ref be minted downstream.
  const property = await getPropertyByRoomId(data.room_id);
  if (!property) {
    throw new Error("Unable to find the property for this booking. Please try again.");
  }

  // Per-property booking-window cap (migration 075). Zod already enforces
  // the global 540-day ceiling; this catches the host-tightened override
  // (e.g. property set to 180 days). Reject before booking creation so the
  // guest sees a clear error instead of a confirmed reservation outside
  // the host's commitment window.
  if (!isWithinBookingWindow(data.check_in, property.max_booking_window_days)) {
    const cap = property.max_booking_window_days ?? 540;
    throw new Error(
      `This property only accepts bookings up to ${cap} days in advance.`,
    );
  }

  // Payment-channel gate (#48). The widget's Stripe checkout step silently
  // falls through to a fake confirmation when Stripe returns no URL (i.e.
  // property has no Connect account). Without this guard, a pre-Connect host
  // accumulates pending bookings they can never collect on. Refuse the write
  // at the server layer so no client (widget, curl, malicious replay) can
  // create a booking on a property that has no way to receive payment.
  const bank = readBankTransfer(property.settings);
  const canCharge = property.stripe_charges_enabled === true;
  const canPayAtProperty = property.settings.allow_pay_at_property === true;
  const canBankTransfer = bank.enabled === true;
  if (!canCharge && !canPayAtProperty && !canBankTransfer) {
    throw new Error(
      "This property is not accepting online bookings yet. The host needs to finish their payment setup. Please contact them directly."
    );
  }

  // If the guest is paying online ('card') but the property has no Stripe,
  // reject early rather than letting the widget mint a fake confirmation on
  // Stripe failure. The widget always sends payMethod="card" (the real method
  // is collected downstream by Stripe Checkout), so we must read pay_option to
  // tell an online checkout from an unpaid reservation — pay-at-property and
  // bank-transfer paths stay allowed when their flags are on. Treating a bare
  // "card" + missing pay_option as online preserves the pre-conditional-OTP
  // behaviour for older widget bundles / manual bookings.
  const isOnlinePayment = data.pay_option == null || data.pay_option === "now";
  if (isOnlinePayment && data.payMethod === "card" && !canCharge) {
    throw new Error(
      "Online card payment isn't available for this property yet. Please choose pay-at-property or bank transfer if offered."
    );
  }

  // Per-channel availability gate. The combined gate above only rejects when
  // ALL channels are off; a tampered or legacy client could still send
  // pay_option="at_property" to a property that has Stripe on but pay-at-
  // property off (or bank_transfer off) and slip an unpaid hold past the host's
  // chosen channels. Reject the specific unpaid channel when its flag is off.
  if (data.pay_option === "at_property" && !canPayAtProperty) {
    throw new Error("Pay-at-property isn't available for this property.");
  }
  if (data.pay_option === "bank_transfer" && !canBankTransfer) {
    throw new Error("Bank transfer isn't available for this property.");
  }

  // H-12: Wrap the rest of the flow in try/catch so a booking creation failure
  // after a guest upsert is logged and returns a proper error response
  // rather than throwing an unhandled rejection.
  let guest: Awaited<ReturnType<typeof findOrCreateGuest>>;
  try {
    guest = await findOrCreateGuest(data.guest);
  } catch (err) {
    console.error("[submitBooking] Failed to resolve guest:", err);
    throw new Error("Unable to process guest information. Please try again.");
  }

  // Snapshot the property's cancellation + payment policies onto the booking so
  // future policy changes don't retroactively alter this guest's terms.
  const cancellationSnapshot = readPolicy(property.settings as Record<string, unknown>);
  const paymentPolicy = readPaymentPolicy(property.settings as Record<string, unknown>);

  const supabaseAdmin = createAdminClient();

  // Conditional-OTP gate (spec 2026-06-06): an unpaid booking (pay at
  // property / bank transfer) blocks calendar dates with zero money down, so
  // it requires a verified phone — for ALL plans. Pay-now bookings are
  // exempt: Stripe SCA/3DS already strong-authenticates the payer.
  // Defense in depth: the widget gates the confirm button client-side; this
  // server check stops direct API calls from bypassing it.
  // Fallback: if Twilio is unconfigured or the client saw the send endpoint
  // 503 (outage), we do NOT block the funnel — the booking proceeds and the
  // email-verification cascade below keeps it `pending` until the guest
  // clicks the magic link (pre-2026-06 behaviour, so a forged
  // otp_unavailable flag gains nothing beyond the old status quo).
  // Runs before the submit_booking RPC, so an unverified guest never gets a row.
  // #315: findOrCreateGuest now lowercases the email (as the verify/* routes
  // already did), so a guest is never split across case variants and
  // `guest.phone_verified` here reflects the canonical row directly — the old
  // case-split "heal" re-query is gone.
  const unpaidOption = data.pay_option === "at_property" || data.pay_option === "bank_transfer";
  if (unpaidOption && !guest.phone_verified && isTwilioVerifyConfigured() && !data.otp_unavailable) {
    throw new Error(
      "Phone verification is required to reserve without upfront payment. Please verify your phone number and try again.",
    );
  }

  // Server-side price recalculation — never trust client-supplied total.
  // Pull the full pricing-tier shape so calculateRoomTotal can apply
  // surcharges (#tiered-pricing). Existing rooms with NULL fields fall
  // back to flat price × nights.
  const { data: room } = await supabaseAdmin
    .from("rooms")
    .select("price, max_guests, base_guests, extra_adult_fee, child_fee, child_free_under_age, weekend_price, weekend_days, room_rate_periods(id, start_date, end_date, nightly_price, weekend_price, recurring_yearly)")
    .eq("id", data.room_id)
    .single();

  // #171 — Server-side late check-in fee validation.
  // Re-derive the fee from the property's tiers and reject if the client
  // submitted a mismatched value (same defence-in-depth pattern as price).
  const propertyTiers = (property as { late_checkin_tiers?: LateCheckinTier[] | null }).late_checkin_tiers ?? null;
  let verifiedLateCheckinFee: number | null = null;
  if (propertyTiers && propertyTiers.length > 0 && data.expected_arrival_time) {
    verifiedLateCheckinFee = computeLateCheckinFee(propertyTiers, data.expected_arrival_time);
    const clientFee = data.late_checkin_fee ?? 0;
    const serverFee = verifiedLateCheckinFee ?? 0;
    if (clientFee !== serverFee) {
      const cur = normalizeCurrency(property.currency);
      throw new Error(
        `Late check-in fee mismatch (client: ${formatMoney(clientFee, cur)}, server: ${formatMoney(serverFee, cur)}). Please refresh and try again.`
      );
    }
  }

  // #85 — server enforces party size against the room's max_guests so a
  // tampered widget client can't book past capacity. Zod caps each counter
  // at 20 individually, but the SUM is the actual constraint.
  const adults = data.adults ?? 2;
  const children = data.children ?? 0;
  const childrenUnderAgeCount = data.children_under_age_count ?? 0;
  if (room?.max_guests && (adults + children) > room.max_guests) {
    throw new Error(`Too many guests for this room (max ${room.max_guests})`);
  }

  const nights = nightsBetween(data.check_in, data.check_out);
  const roomBreakdown = calculateRoomTotal(
    {
      price: room?.price || 0,
      base_guests: room?.base_guests,
      extra_adult_fee: room?.extra_adult_fee,
      child_fee: room?.child_fee,
      child_free_under_age: room?.child_free_under_age,
      weekend_price: (room as Record<string, unknown> | null)?.weekend_price as number | null | undefined,
      weekend_days: (room as Record<string, unknown> | null)?.weekend_days as number[] | null | undefined,
      rate_periods: ((room as Record<string, unknown> | null)?.room_rate_periods as Array<{ id: string; start_date: string; end_date: string; nightly_price: number; weekend_price: number | null; recurring_yearly: boolean }> | null) ?? undefined,
    },
    { adults, children, children_under_age_count: childrenUnderAgeCount },
    nights,
    { checkIn: data.check_in, checkOut: data.check_out }
  );
  const roomTotal = roomBreakdown.total;

  let extrasTotal = 0;
  if (data.extras.length > 0) {
    const extraIds = data.extras.map((e) => e.id);
    const { data: dbExtras } = await supabaseAdmin
      .from("extras")
      .select("id, price, unit")
      .in("id", extraIds);
    extrasTotal = (dbExtras || []).reduce(
      (sum, e) => sum + calcExtraPrice({ price: e.price || 0, unit: e.unit }, nights),
      0
    );
  }

  const lateCheckinFeeAmount = verifiedLateCheckinFee ?? 0;
  const serverTotal = roomTotal + extrasTotal + lateCheckinFeeAmount;

  // City tax (Kurtaxe / tassa di soggiorno) — computed server-side from the
  // property's own DB-loaded settings (never a client-supplied value) so the
  // server is the source of truth for what gets charged. The widget's
  // ReviewStep computes the same grandTotal via the same pure module + the
  // same adults/children/nights, so client and server agree by construction.
  // collect="online" → the tax is money the guest pays now, folded into the
  // charged total (and into the Stripe line item in Task 7). collect="onsite"
  // → excluded from the total (due at arrival), but still snapshotted.
  const cityTaxConfig = readCityTaxConfig(property?.settings);
  const cityTaxAmount = cityTaxConfig
    ? calcCityTax(cityTaxConfig, { adults, children }, nights)
    : null;
  const chargedTotal =
    serverTotal +
    (cityTaxConfig?.collect === "online" && cityTaxAmount ? cityTaxAmount : 0);

  // Compute deposit/balance split based on the property's payment policy.
  const split = calculateSplit(paymentPolicy, chargedTotal, data.check_in);

  // Atomically create the booking + payment schedule in one transaction.
  // submit_booking() returns { booking_id, booking_ref } or throws on overlap/payment failure.
  let bookingId: string;
  let bookingRef: string;
  try {
    const { data: rpcResult, error: rpcError } = await supabaseAdmin.rpc("submit_booking", {
      p_room_id: data.room_id,
      p_guest_id: guest.id,
      p_check_in: data.check_in,
      p_check_out: data.check_out,
      p_total: chargedTotal,
      p_extras: data.extras,
      p_has_balance: split.has_balance,
      p_deposit_amount: split.deposit_amount,
      p_balance_amount: split.balance_amount,
      p_balance_due_at: split.balance_due_at?.toISOString() ?? null,
      p_payment_policy_snapshot: paymentPolicy,
      p_cancellation_policy_snapshot: cancellationSnapshot,
      p_pay_method: data.payMethod,
      p_adults: adults,
      p_children: children,
      p_children_under_age_count: childrenUnderAgeCount,
      p_city_tax_amount: cityTaxAmount,
      p_city_tax_collect: cityTaxAmount != null ? cityTaxConfig!.collect : null,
    });
    if (rpcError) {
      // 23P01 = exclusion_violation (overlap constraint on room + dates)
      if ((rpcError as { code?: string }).code === "23P01") {
        throw new Error("Those dates were just booked. Please pick different dates.");
      }
      console.error("[submitBooking] submit_booking RPC failed:", rpcError);
      throw new Error("Unable to create booking. The room may no longer be available.");
    }
    const result = rpcResult as { booking_id: string; booking_ref: string };
    bookingId = result.booking_id;
    bookingRef = result.booking_ref;
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error("Unable to create booking. Please try again.");
  }

  // Persist late check-in fields when present.
  if (data.expected_arrival_time || lateCheckinFeeAmount > 0) {
    const { error: arrivalUpdateError } = await supabaseAdmin
      .from("bookings")
      .update({
        expected_arrival_time: data.expected_arrival_time ?? null,
        late_checkin_fee: lateCheckinFeeAmount > 0 ? lateCheckinFeeAmount : null,
      })
      .eq("id", bookingId);
    if (arrivalUpdateError) {
      console.error("[submitBooking] Failed to persist arrival time for booking", bookingRef, arrivalUpdateError);
    }
  }

  // #195 — Persist the per-booking guest manifest. Booker first, then
  // any additional guests sent by the widget. Strict validation here:
  // the manifest count MUST match adults + children declared on the
  // booking. Soft-fail (log + continue) preserves booking creation —
  // the host can re-issue the manifest from the dashboard if anything
  // goes sideways.
  if (data.guest.birthDate && data.guest.nationality) {
    const declaredHeadcount = adults + children;
    const additionalCount = data.additional_guests?.length ?? 0;
    const manifestCount = 1 + additionalCount; // booker + others
    if (manifestCount !== declaredHeadcount) {
      console.error(
        "[submitBooking] Manifest count mismatch — booker+additional=%d, adults+children=%d",
        manifestCount,
        declaredHeadcount,
      );
      // Don't throw: we still create the booking. The host sees the
      // mismatch in the dashboard and can backfill / fix.
    }

    const manifest: BookingGuestInput[] = [
      {
        fullName: data.guest.name,
        birthDate: data.guest.birthDate,
        nationality: data.guest.nationality,
        email: data.guest.email,
      },
      ...(data.additional_guests ?? []).map((g, i) => ({
        fullName: g.fullName,
        firstName: g.firstName,
        lastName: g.lastName,
        birthDate: g.birthDate,
        nationality: g.nationality,
        email: g.isMinor ? undefined : g.email,
        // parentRef "self" → index 0 (the booker), "{n}" → index n+1
        // (1-based offset because booker is at index 0)
        parentGuestId:
          g.parentRef === "self"
            ? "0"
            : g.parentRef
              ? String(parseInt(g.parentRef, 10) + 1)
              : undefined,
        // Migration 073 compliance fields — pass through unchanged
        sex: g.sex,
        birthPlaceCountry: g.birthPlaceCountry,
        residenceCountry: g.residenceCountry,
        docType: g.docType,
        docNumber: g.docNumber,
        docIssuingCountry: g.docIssuingCountry,
      })),
    ];

    const { error: manifestErr } = await createBookingGuests({
      bookingId,
      guests: manifest,
      checkInDate: data.check_in,
    });
    if (manifestErr) {
      console.error("[submitBooking] manifest creation failed:", manifestErr);
    }
    // No per-adult email here. The legal flow (epic #216) is now:
    //   booker confirmation → portal link → manifest text fields →
    //   cron releases access code on completion.
    // Per-adult upload links were a doc-upload-driven legacy and
    // sending them duplicates the portal CTA the booker already
    // received. The booker can share the same portal link with their
    // travelling party (Share button on /stay/[id]) — no extra emails
    // to non-booker addresses by default. Document image upload
    // becomes opt-in anti-fraud surfaced inside the portal once
    // PR #218 lands the host-side viewer.
  }

  // Fetch room details for email (reuse supabaseAdmin from above)
  const { data: roomDetails } = await supabaseAdmin
    .from("rooms")
    .select("name, emoji")
    .eq("id", data.room_id)
    .single();

  // Guest language — resolved from the guest record (defaults to "en").
  // Computed here (ahead of the acceptance block below) because the
  // stay-terms snapshot is localized to it.
  type GuestLang = "en" | "it" | "de" | "fr";
  const rawGuestLang = (guest as { language?: string | null }).language;
  const guestLanguage: GuestLang =
    rawGuestLang === "it" || rawGuestLang === "de" || rawGuestLang === "fr"
      ? rawGuestLang
      : "en";

  // Record stay-terms acceptance (replaces the old auto-generated PDF).
  // Widget-only path; the pay button is gated on the guest ticking the box,
  // so terms_accepted is expected true. Best-effort: a failure here must
  // never block a booking that already succeeded.
  if (data.terms_accepted) {
    try {
      const settingsObj = property.settings as Record<string, unknown>;
      const houseRules = typeof settingsObj.houseRules === "string" ? settingsObj.houseRules : null;
      const override = typeof settingsObj.agreement_template === "string" ? settingsObj.agreement_template : null;
      const cancellationText = describePolicy(cancellationSnapshot, data.check_in).join(" · ");
      const snapshot = composeStayTerms({
        // Prefer the widget UI locale (what the guest actually saw); fall back
        // to the guest record language / "en" only if the widget didn't send it.
        locale: data.client_locale ?? guestLanguage,
        houseRules,
        cancellationText,
        override,
      });
      await supabaseAdmin
        .from("rental_agreements")
        .upsert(
          {
            booking_id: bookingId,
            property_id: property.id,
            template_snapshot: snapshot,
            status: "accepted",
            accepted_at: new Date().toISOString(),
            accepted_ip: data.client_ip ?? null,
            accepted_user_agent: data.client_user_agent ?? null,
            accepted_method: "widget",
            pdf_url: null,
          },
          { onConflict: "booking_id" },
        );
    } catch (err) {
      console.error("[submitBooking] terms acceptance write failed:", err);
    }
  }

  // Generate an email verification token. If the guest has not previously verified
  // their email, the booking starts in 'pending' and the confirmation email asks
  // them to click a magic link before the booking is activated.
  //
  // Skip email verification when the guest's phone is already verified —
  // phone verification (Twilio Verify SMS code, real-time during the
  // booking widget on plans that have the feature) is a stronger
  // anti-fraud signal than an email click and asking for both is
  // redundant friction. Email verification stays as the fallback when
  // phone OTP was unavailable (Twilio outage/unconfigured) — see the
  // conditional-OTP gate above.
  let emailVerificationToken: string | undefined;
  if (!guest.email_verified && !guest.phone_verified) {
    try {
      emailVerificationToken = await createEmailVerification(bookingId, guest.id);
      // Force the booking back to 'pending' until the token is clicked.
      await supabaseAdmin
        .from("bookings")
        .update({ status: "pending" })
        .eq("id", bookingId);
    } catch (err) {
      console.error("[submitBooking] Failed to create email verification token:", err);
    }
  } else if (!guest.email_verified && guest.phone_verified) {
    // Mark the email as verified-by-proxy so the next booking from the
    // same email doesn't re-trigger this branch. The phone verification
    // already proved the guest is reachable on a controlled channel.
    await supabaseAdmin
      .from("guests")
      .update({ email_verified: true })
      .eq("id", guest.id);
  }

  // Send confirmation email with agreement PDF attached (awaited to ensure delivery, but never blocks booking)
  //
  // Adaptiveness (fixes #post-booking-adaptive):
  //   - language: pulled from the guest record (guests.language defaults to
  //     'en' but is updated when the widget locale is captured). Falls back
  //     to "en" on legacy guests.
  //   - checkinType: read from the property — drives the "what happens next"
  //     copy (self → access code in portal, concierge → host in person).
  //     Removes the smart-lock/WhatsApp lie that was in the old template.
  //   - checkInTime / checkOutTime: read from property.settings, same source
  //     of truth the manager settings page writes to.
  const propSettings = property.settings as Record<string, unknown>;
  const checkInTime = typeof propSettings.checkInTime === "string" ? propSettings.checkInTime : "15:00";
  const checkOutTime = typeof propSettings.checkOutTime === "string" ? propSettings.checkOutTime : "11:00";

  // E-2: record the confirmation email in the durable outbox instead of an
  // awaited fire-and-forget send (which silently lost the email — including the
  // verification magic-link — on a Resend outage). /api/bookings fires an
  // immediate best-effort dispatch via after(); the dispatch cron retries
  // failures with backoff. Enqueue is a fast INSERT and must never block a
  // booking that already succeeded.
  try {
    await enqueueEmail(supabaseAdmin, {
      kind: "booking_confirmation",
      bookingId,
      payload: {
        guestName: data.guest.name,
        guestEmail: data.guest.email,
        bookingRef: bookingRef,
        bookingId: bookingId,
        roomName: roomDetails?.name || "Room",
        roomEmoji: roomDetails?.emoji || "🏠",
        checkIn: data.check_in,
        checkOut: data.check_out,
        nights,
        total: chargedTotal,
        extras: data.extras,
        propertyName: property.name,
        propertyAddress: property.address,
        emailVerificationToken,
        language: guestLanguage,
        checkinType: property.checkin_type,
        checkInTime,
        checkOutTime,
        currency: normalizeCurrency(property.currency),
        cityTaxAmount: cityTaxAmount,
        cityTaxCollect: cityTaxAmount != null ? cityTaxConfig!.collect : null,
      },
    });
  } catch (err) {
    console.error("[submitBooking] failed to enqueue confirmation email", bookingRef, err);
  }

  // Web Push to the host. Fire-and-forget; never blocks booking confirmation.
  // Always pushes — pending bookings still need host attention:
  //   - pay-at-property: host must confirm and prepare the room
  //   - bank transfer: host needs to expect the wire
  //   - online payment: confirms when Stripe webhook fires (separate push)
  // The previous email-verify gate was over-eager: it silently dropped
  // legitimate pay-at-property bookings, which is what Nadia / Ali surfaced
  // during pilot (issue #230). The host can dismiss spam-y abandons in the
  // bell the same way they dismiss cancellations.
  notifyHostNewBooking(property.id, {
    guestName: data.guest.name,
    roomName: roomDetails?.name || null,
    bookingRef,
    bookingId,
  });

  // Mint a guide token so the guest can read their chat thread (the
  // /api/messages GET now requires a valid HMAC token — C-1). Never let token
  // generation (e.g. missing GUIDE_TOKEN_SECRET) break booking creation.
  let chatToken: string | null = null;
  try {
    chatToken = generateGuideToken(bookingId);
  } catch {
    // Secret not configured — the chat link will simply omit the token.
  }

  return { bookingRef: bookingRef, bookingId: bookingId, chatToken };
}

// ---------------------------------------------------------------------------
// Soft-delete (archive) — hosts hide cancelled bookings from their main list
// while keeping the row for audit / Alloggiati / ROS / Stripe traceability.
// Never hard-deletes. RLS-scoped via @/lib/supabase/server: the bookings_update
// policy (migration 005 / 024) restricts UPDATEs to rooms in properties the
// caller owns, so an attacker passing someone else's booking id simply
// updates zero rows — which we detect via the post-update `.select("id")`.
// ---------------------------------------------------------------------------

const BULK_ARCHIVE_MAX = 100;

type ArchiveResult = { ok: true } | { ok: false; error: string };
// Bulk results carry the IDs that were actually written (not just a count) so
// the UI can drive its optimistic update off the server's truth — otherwise
// rows the RLS policy silently dropped would still vanish from the list.
type BulkArchiveResult =
  | { ok: true; archivedCount: number; archivedIds: string[] }
  | { ok: false; error: string };
type BulkUnarchiveResult =
  | { ok: true; unarchivedCount: number; unarchivedIds: string[] }
  | { ok: false; error: string };

export async function archiveBooking(bookingId: string): Promise<ArchiveResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", bookingId)
    .select("id");

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!data || data.length === 0) {
    return { ok: false, error: "Booking not found or you don't have access to it." };
  }

  revalidatePath("/manager/bookings");
  return { ok: true };
}

export async function unarchiveBooking(bookingId: string): Promise<ArchiveResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .update({ archived_at: null })
    .eq("id", bookingId)
    .select("id");

  if (error) {
    return { ok: false, error: error.message };
  }
  if (!data || data.length === 0) {
    return { ok: false, error: "Booking not found or you don't have access to it." };
  }

  revalidatePath("/manager/bookings");
  return { ok: true };
}

export async function archiveBookingsBulk(bookingIds: string[]): Promise<BulkArchiveResult> {
  if (!Array.isArray(bookingIds) || bookingIds.length === 0) {
    return { ok: false, error: "No bookings selected." };
  }
  if (bookingIds.length > BULK_ARCHIVE_MAX) {
    return { ok: false, error: `Too many bookings (max ${BULK_ARCHIVE_MAX} at a time).` };
  }

  const supabase = await createClient();
  // Single atomic UPDATE — RLS filters out any row the caller doesn't own,
  // and the returned `data` count reflects what was actually written.
  const { data, error } = await supabase
    .from("bookings")
    .update({ archived_at: new Date().toISOString() })
    .in("id", bookingIds)
    .select("id");

  if (error) {
    return { ok: false, error: error.message };
  }

  const archivedIds = (data ?? []).map((r) => r.id as string);
  revalidatePath("/manager/bookings");
  return { ok: true, archivedCount: archivedIds.length, archivedIds };
}

export async function unarchiveBookingsBulk(bookingIds: string[]): Promise<BulkUnarchiveResult> {
  if (!Array.isArray(bookingIds) || bookingIds.length === 0) {
    return { ok: false, error: "No bookings selected." };
  }
  if (bookingIds.length > BULK_ARCHIVE_MAX) {
    return { ok: false, error: `Too many bookings (max ${BULK_ARCHIVE_MAX} at a time).` };
  }

  const supabase = await createClient();
  // Single atomic UPDATE — RLS filters out any row the caller doesn't own,
  // mirror of archiveBookingsBulk so the failure modes line up.
  const { data, error } = await supabase
    .from("bookings")
    .update({ archived_at: null })
    .in("id", bookingIds)
    .select("id");

  if (error) {
    return { ok: false, error: error.message };
  }

  const unarchivedIds = (data ?? []).map((r) => r.id as string);
  revalidatePath("/manager/bookings");
  return { ok: true, unarchivedCount: unarchivedIds.length, unarchivedIds };
}
