import { z } from "zod";
import { isWithinBookingWindow, BOOKING_WINDOW_DAYS } from "./booking-window";

// Input size limits — prevents DoS via oversized payloads.
const S = 200;      // short: names, titles, short codes
const M = 2_000;    // medium: descriptions, notes
const L = 10_000;   // long: certs, signatures, rich content

// ── Bookings ──
export const manualBookingSchema = z.object({
  room_id: z.string().uuid(),
  check_in: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guest_name: z.string().min(1).max(200),
  guest_email: z.string().email(),
  guest_phone: z.string().max(30).optional().default(""),
  channel: z.enum(["direct", "phone", "walk-in", "booking.com", "airbnb"]).default("direct"),
  total: z.number().positive().max(999999),
  notes: z.string().max(1000).optional().default(""),
  // #85 Phase 1: simple counts. Server enforces adults+children <= room.max_guests.
  adults: z.number().int().min(1).max(20).default(2),
  children: z.number().int().min(0).max(20).default(0),
  // #309: extras attached at manual-booking time. Same shape the widget
  // persists — { id, name, price } where price is the COMPUTED line total
  // (unit × nights already folded in by the client). Defaults to none.
  extras: z.array(z.object({
    id: z.string().uuid(),
    name: z.string().max(200),
    price: z.number().min(0).max(999999),
  })).optional().default([]),
}).refine(
  (data) => data.check_in < data.check_out,
  { message: "Check-in must be before check-out", path: ["check_out"] }
).refine(
  (data) => isWithinBookingWindow(data.check_in),
  {
    message: `Check-in cannot be more than ${BOOKING_WINDOW_DAYS} days in advance`,
    path: ["check_in"],
  }
);

export const bookingStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "confirmed", "checked-in", "checked-out", "cancelled"]).optional(),
  check_in: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  check_out: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

// ── Tasks ──
export const createTaskSchema = z.object({
  description: z.string().min(1).max(500),
  type: z.enum(["cleaning", "maintenance", "supplies", "guest-request", "custom"]).nullable().optional(),
  assignee: z.string().max(100).nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  status: z.enum(["pending", "in-progress", "done"]).default("pending"),
  // Optional explicit target for multi-property hosts; the route validates
  // ownership before honouring it and falls back to getPropertyId() otherwise.
  property_id: z.string().uuid().optional(),
});

export const updateTaskSchema = z.object({
  id: z.string().uuid(),
  description: z.string().min(1).max(500).optional(),
  type: z.string().nullable().optional(),
  assignee: z.string().max(100).nullable().optional(),
  due_date: z.string().nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  status: z.enum(["pending", "in-progress", "done"]).optional(),
});

// ── Extras ──
export const createExtraSchema = z.object({
  name: z.string().min(1).max(100),
  price: z.number().min(0).max(99999),
  unit: z.enum(["person/night", "night", "one-way", "flat"]),
  icon: z.string().max(10).nullable().optional(),
});

// ── Team ──
export const createTeamMemberSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
  phone: z.string().max(30).optional().default(""),
  role: z.enum(["manager", "collaborator"]).default("collaborator"),
});

// ── Property ──
const lateCheckinTierSchema = z.object({
  from: z.string().regex(/^\d{2}:\d{2}$/),
  to: z.string().regex(/^\d{2}:\d{2}$/),
  fee: z.number().min(0),
});
// Field names match the canonical convention used by the cancellation form
// (`src/app/manager/settings/property/page.tsx`) and validation helpers
// (`src/lib/cancellation-policy.ts`). The shorter `days_before` / `refund_pct`
// alternative was attempted for newer code but caused a 400 here every time
// a host with an existing cancellation_policy saved Settings (2026-05-14).
const cancellationTierSchema = z.object({
  days_before_checkin: z.number().int().min(0).max(365),
  refund_percent: z.number().min(0).max(100),
});
const cancellationPolicySchema = z.object({
  type: z.enum(["flexible", "moderate", "strict", "non_refundable", "custom"]).optional(),
  tiers: z.array(cancellationTierSchema).max(10).optional(),
  description: z.string().max(2000).optional(),
}).optional();
const paymentPolicySchema = z.object({
  type: z.enum(["full", "deposit_pct", "deposit_fixed"]).optional(),
  deposit_amount: z.number().min(0).max(100).optional(),
  balance_due_days_before_checkin: z.number().int().min(0).max(365).optional(),
}).optional();
// Each text field is .nullish() (string | null | undefined) because the
// onboarding wizard writes null for empty fields, not the empty string.
const bankTransferSchema = z.object({
  enabled: z.boolean().optional(),
  iban: z.string().max(34).nullish(),
  bic: z.string().max(11).nullish(),
  account_holder: z.string().max(200).nullish(),
  instructions: z.string().max(1000).nullish(),
}).passthrough().optional();
// FAQ items are stored as { q, a } in settings.concierge_faq — matches
// what the property settings page reads/writes (page.tsx:127) and what the
// concierge route consumes (api/concierge/route.ts:67). Previously this
// schema expected { question, answer } and every PUT /api/property hit a
// 400 the moment any FAQ entry was present. Surfaced during post-promote
// smoke test on 2 June 2026.
const conciergeFaqSchema = z.array(z.object({
  q: z.string().max(500),
  a: z.string().max(2000),
})).max(50).optional();

export const propertySettingsSchema = z.object({
  checkInTime: z.string().max(10).optional(),
  checkOutTime: z.string().max(10).optional(),
  houseRules: z.string().max(5000).optional(),
  logoUrl: z.string().url().max(500).optional().or(z.literal("")),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  tagline: z.string().max(200).optional(),
  wifiName: z.string().max(100).optional(),
  wifiPassword: z.string().max(100).optional(),
  localTips: z.string().max(2000).optional(),
  hostPhone: z.string().max(30).optional(),
  emergencyContact: z.string().max(200).optional(),
  vatRate: z.number().min(0).max(100).optional(),
  vatNumber: z.string().max(50).optional(),
  marketing_consent_enabled: z.boolean().optional(),
  cancellation_policy: cancellationPolicySchema,
  payment_policy: paymentPolicySchema,
  allow_pay_at_property: z.boolean().optional(),
  bank_transfer: bankTransferSchema,
  concierge_faq: conciergeFaqSchema,
  google_review_link: z.string().url().max(500).optional().or(z.literal("")),
  city_tax: z.object({
    enabled: z.boolean(),
    adult_rate: z.coerce.number().min(0).max(100),
    child_rate: z.coerce.number().min(0).max(100),
    collect: z.enum(["online", "onsite"]),
  }).optional(),
  // Written by Stripe portal route only — preserved across partial saves
  owner_user_id: z.string().uuid().optional(),
  // Swiss Meldewesen — canton stored in settings JSONB (no migration needed)
  canton: z.string().length(2).nullable().optional(),
  // #171 Late check-in pricing tiers (stored inside settings JSONB for reads,
  // but also exposed as top-level column via late_checkin_tiers below)
  late_checkin_tiers: z.array(lateCheckinTierSchema).nullable().optional(),
}).optional();

export const updatePropertySchema = z.object({
  name: z.string().min(1).max(200),
  address: z.string().max(500).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  settings: propertySettingsSchema,
  // #171 Late check-in tiers — top-level column, not inside settings JSONB
  late_checkin_tiers: z.array(lateCheckinTierSchema).nullable().optional(),
  // #PR6 Automated check-in — top-level columns added by migration 073
  checkin_type: z.enum(["self", "concierge"]).optional(),
  // access_info removed from PUT schema — single-writer is POST /api/manager/property-access-codes
  // Migration 075 — per-property booking window cap. Range matches the
  // DB CHECK constraint exactly so a Zod 400 fires before the DB does.
  max_booking_window_days: z.number().int().min(30).max(540).optional(),
  // Alloggiati Web credentials (migration 077)
  alloggiati_ws_user: z.string().max(100).nullable().optional(),
  alloggiati_ws_password: z.string().max(200).optional(),
  alloggiati_ws_key: z.string().max(500).nullable().optional(),
  // Migration 098 — Questura registration mode
  compliance_mode: z.enum(["auto", "manual"]).optional(),
  // ROS 1000 credentials — Tuscany regional reporting (migration 079)
  ros1000_ws_user: z.string().max(100).nullable().optional(),
  ros1000_ws_password: z.string().max(200).optional(),
  ros1000_structure_code: z.string().max(50).nullable().optional(),
  region_code: z.string().max(10).nullable().optional(),
  country: z.string().length(2).nullable().optional(),
  currency: z.enum(["EUR", "CHF"]).optional(),
});

// ── Messages ──
export const sendMessageSchema = z.object({
  guest_id: z.string().uuid(),
  content: z.string().min(1).max(5000),
  channel: z.string().max(50).optional().default("web"),
  booking_id: z.string().uuid().nullable().optional(),
});

// ── Concierge ──
export const conciergeSchema = z.object({
  message: z.string().min(1).max(1000),
  bookingId: z.string().uuid().optional(),
  token: z.string().max(S).optional(),
  // FINDING-08: bound role to valid enum and cap text length to prevent
  // cost amplification via oversized conversation payloads sent to Anthropic.
  conversationHistory: z.array(z.object({
    role: z.enum(["guest", "concierge"]),
    text: z.string().max(2000),
  })).max(20).optional(),
});

// ── Guest Booking (public) ──
export const guestBookingSchema = z.object({
  room_id: z.string().uuid(),
  check_in: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guest: z.object({
    name: z.string().min(1, "Please enter your full name").max(200),
    email: z.string().email("Please enter a valid email address"),
    phone: z.string().max(30).optional().default(""),
    // #195 — TULPS Art. 109 fields. Optional so existing clients (mid-
    // rollout) don't fail validation; submitBooking treats them as
    // required when the property is in Italy + manifest enabled.
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format").optional(),
    nationality: z.string().regex(/^[A-Z]{2}$/, "Nationality must be a 2-letter country code (e.g. IT)").optional(),
  }),
  extras: z.array(z.object({
    id: z.string().max(S),
    name: z.string().max(S),
    price: z.number(),
  })).optional().default([]),
  total: z.number().positive().max(999999),
  // Tolerate explicit null/undefined and fall back to "card". Zod's
  // `.default()` only fires on undefined, so a client sending `null`
  // (e.g. an uninitialised store value) used to fail validation.
  payMethod: z.preprocess((v) => (v == null ? "card" : v), z.string().max(50)),
  // Conditional OTP (spec 2026-06-06): which pay option the guest picked in
  // ReviewStep. Drives the server-side unpaid-booking verification gate.
  // Optional for backward compat (older widget bundles / manual bookings).
  pay_option: z.enum(["now", "at_property", "bank_transfer"]).optional(),
  // Client-observed Twilio outage (send returned 503). Worst-case abuse of
  // this flag degrades to the pre-2026-06 behaviour: pending booking +
  // email-verification link — never a confirmed booking.
  otp_unavailable: z.boolean().optional(),
  // Stay-terms acceptance — the widget blocks pay until ticked; recorded
  // server-side as a rental_agreements row (status=accepted, method=widget).
  terms_accepted: z.boolean().optional().default(false),
  // Widget UI locale — used as the locale of the stored stay-terms snapshot so
  // the persisted consent record matches exactly what the guest was shown.
  locale: z.enum(["en", "it", "de", "fr"]).optional(),
  group_ref: z.string().max(100).optional(),
  // #85 Phase 1
  adults: z.number().int().min(1).max(20).default(2),
  children: z.number().int().min(0).max(20).default(0),
  // Free-under-age sub-counter the widget sends alongside children — was
  // silently stripped (not in the schema) so child-free pricing never
  // reached the server-side recalculation.
  children_under_age_count: z.number().int().min(0).max(20).default(0),
  // #171 late check-in tiers
  expected_arrival_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  late_checkin_fee: z.number().min(0).optional(),
  // #195 — Per-guest manifest beyond the booker (TULPS Art. 109).
  // Adults get a signed upload token + email link; minors are
  // anagraphic-only. Friendly error messages here so a Zod failure
  // surfaces something user-actionable in the widget instead of the
  // raw "Too small: expected string to have >=2 characters" default.
  additional_guests: z.array(z.object({
    fullName: z.string().min(2, "Full name must be at least 2 characters").max(200),
    // v2 split-name fields — optional, derived into fullName by the widget
    firstName: z.string().min(1).max(100).optional(),
    lastName: z.string().min(1).max(100).optional(),
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format"),
    nationality: z.string().regex(/^[A-Z]{2}$/, "Nationality must be a 2-letter country code (e.g. IT)"),
    email: z.string().email("Please enter a valid email").optional(),
    isMinor: z.boolean(),
    parentRef: z.string().max(50).optional(),
    // Migration 073 compliance fields — all optional at submission
    sex: z.enum(["M", "F"]).optional(),
    birthPlaceCountry: z.string().regex(/^[A-Z]{2}$/).optional(),
    residenceCountry: z.string().regex(/^[A-Z]{2}$/).optional(),
    docType: z.enum(["passport", "identity_card", "drivers_license", "residence_permit"]).optional(),
    docNumber: z.string().max(100).optional(),
    docIssuingCountry: z.string().regex(/^[A-Z]{2}$/).optional(),
  })).max(20).optional(),
}).refine(
  (data) => data.check_in < data.check_out,
  { message: "Check-in must be before check-out", path: ["check_out"] }
).refine(
  (data) => {
    const today = new Date().toISOString().split("T")[0];
    return data.check_in >= today;
  },
  { message: "Check-in date cannot be in the past", path: ["check_in"] }
).refine(
  (data) => isWithinBookingWindow(data.check_in),
  {
    message: `Check-in cannot be more than ${BOOKING_WINDOW_DAYS} days in advance`,
    path: ["check_in"],
  }
);

// ── Extras manage ──
export const updateExtraSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100).optional(),
  price: z.number().min(0).max(99999).optional(),
  unit: z.enum(["person/night", "night", "one-way", "flat"]).optional(),
  icon: z.string().max(10).nullable().optional(),
  active: z.boolean().optional(),
});

export const deleteExtraSchema = z.object({
  id: z.string().uuid(),
});

// ── Rooms toggle ──
export const roomToggleSchema = z.object({
  id: z.string().uuid(),
  active: z.boolean(),
});

// ── Messages (public) ──
export const publicMessageSchema = z.object({
  content: z.string().min(1).max(5000),
  // sender is server-derived from auth state; propertyId is server-derived
  // from the bookingId lookup. We accept them as optional client hints so
  // legacy callers keep validating, but the route always overwrites them
  // before insert.
  sender: z.enum(["guest", "manager", "ai"]).optional(),
  propertyId: z.string().max(S).optional(),
  // Accept either a UUID (canonical) or a booking_ref (e.g. "CS-88FBAC5D")
  // — the route resolves either to the canonical bookings.id before insert.
  bookingId: z.string().min(1).max(S).nullable().optional(),
  guestId: z.string().max(S).nullable().optional(),
  channel: z.string().max(50).optional().default("web"),
});

// ── Setup ──
export const setupSchema = z.object({
  propertyName: z.string().min(1).max(200),
  address: z.string().min(1).max(500),
  description: z.string().max(2000).optional().default(""),
  rooms: z.array(z.object({
    name: z.string().min(1).max(200),
    type: z.string().min(1).max(100),
    price: z.union([z.string(), z.number()]),
    maxGuests: z.union([z.string(), z.number()]).optional(),
    sizeSqm: z.union([z.string(), z.number()]).optional(),
    amenities: z.string().max(M).optional().default(""),
    description: z.string().max(M).optional(),
    photos: z.array(z.string().max(500)).optional(),
  })),
  extras: z.array(z.object({
    name: z.string().min(1).max(200),
    price: z.union([z.string(), z.number()]),
    unit: z.string().min(1).max(50),
    icon: z.string().max(10).optional(),
  })),
});

// ── Setup v3: property type + flat units array ──
// Contract between FE and BE for the redesigned onboarding wizard (V3).
// Replaces the V2 discriminated union on `bookingModel` with a flat
// `units` array where each entry carries its own `unitKind` ("room"|"unit").
// This allows mixed setups (e.g. a property with both B&B rooms and an
// entire apartment) and preserves bedrooms/bathrooms per unit natively.

export const propertyTypeSchema = z.enum([
  "bnb",
  "boutique_hotel",
  "apartment",
  "villa",
  "farm_stay",
  "other",
]);

// bookingModelSchema kept for backward-compatibility with types.ts BookingModel
// (which is deprecated-documented). No longer consumed by setupSchemaV3.
export const bookingModelSchema = z.enum(["entire_unit", "room_by_room"]);

export const unitKindSchema = z.enum(["room", "unit"]);

// Shared amenity/extra shape.
const extraV2Schema = z.object({
  name: z.string().min(1).max(200),
  price: z.union([z.string(), z.number()]),
  unit: z.string().min(1).max(50),
  icon: z.string().optional(),
});

// Per-unit shape for the V3 flat array. Both room-kind and unit-kind entries
// share the same schema; BE applies kind-specific defaults (type, bedrooms,
// bathrooms) during insert.
const unitV3Schema = z.object({
  name: z.string().min(1).max(200),
  unitKind: unitKindSchema,
  type: z.string().max(50).optional(),                        // room-kind: e.g. "Double", "Suite"
  bedrooms: z.union([z.string(), z.number()]).optional(),     // unit-kind only
  bathrooms: z.union([z.string(), z.number()]).optional(),    // unit-kind only
  price: z.union([z.string(), z.number()]),
  maxGuests: z.union([z.string(), z.number()]).optional(),
  sizeSqm: z.union([z.string(), z.number()]).optional(),
  amenities: z.string().max(M).optional().default(""),
  description: z.string().max(M).optional(),
  photos: z.array(z.string().max(500)).optional(),
});

const setupBase = {
  propertyType: propertyTypeSchema,
  propertyName: z.string().min(1).max(200),
  address: z.string().min(1).max(500),
  description: z.string().max(2000).optional().default(""),
  // Required: guests need a way to reach the host for emergencies
  // (lockout, water leak, missed check-in). Stored on settings.hostPhone.
  // Loose pattern — accepts +country numbers and local formats with
  // spaces, dashes, or parens; min 6 digits keeps out garbage.
  hostPhone: z.string().regex(/^[+\d][\d\s().-]{5,}$/, "Invalid phone number"),
  extras: z.array(extraV2Schema).default([]),
};

export const setupSchemaV3 = z.object({
  ...setupBase,
  units: z.array(unitV3Schema).min(1),
});

// PATCH /api/properties/[id] — property type is a display category + default
// unit kind for new units. No structural impact, no booking guard (spec 2026-06-05).
export const updatePropertyTypeSchema = z.object({
  propertyType: propertyTypeSchema,
});

// ── Stripe Connect Express (migration 032) ──
// Contract between FE and BE for the Host onboarding endpoints. The BE owns
// the Stripe SDK calls; these schemas describe what the FE sends and how the
// response is shaped so both sides can agree without either blocking the
// other.

export const stripeOnboardingStatusSchema = z.enum([
  "not_started",
  "pending",
  "requires_action",
  "completed",
  "restricted",
]);

// POST /api/stripe/connect/accounts
// Creates a new Stripe Connect Express account owned by the host. The
// account is host-scoped (not property-scoped) — properties attach via
// the separate /properties/:id/attach endpoint.
export const createConnectAccountSchema = z.object({
  country: z
    .string()
    .length(2)
    .regex(/^[A-Z]{2}$/, "Country must be ISO-3166-1 alpha-2 (e.g. IT, DE)")
    .optional(),
  label: z.string().min(1).max(64).optional(),
});

// POST /api/stripe/connect/properties/[id]/attach
// Links an existing Stripe Connect account to a property. Both must be
// owned by the caller. The account must not be soft-deleted.
export const attachConnectAccountSchema = z.object({
  accountId: z.string().uuid(),
});

// POST /api/stripe/connect/onboarding-link
// Keyed by accountId (host's account). Account Link expiration semantics
// unchanged.
export const getOnboardingLinkSchema = z.object({
  accountId: z.string().uuid(),
  returnUrl: z.string().url(),
  refreshUrl: z.string().url(),
});

// POST /api/stripe/connect/refresh-status
export const refreshConnectStatusSchema = z.object({
  accountId: z.string().uuid(),
});

// Webhook payload we care about from `account.updated`. Stripe sends the
// full Account object; we only persist the handful of fields below.
export const accountUpdatedPayloadSchema = z.object({
  id: z.string().max(50),
  charges_enabled: z.boolean(),
  payouts_enabled: z.boolean(),
  details_submitted: z.boolean(),
  // Optional on Stripe — older accounts may not have country/business_type
  // populated yet. Webhook handler defaults to leaving the existing row
  // value untouched when these are missing.
  country: z.string().max(8).nullable().optional(),
  business_type: z.string().max(S).nullable().optional(),
  requirements: z
    .object({
      currently_due: z.array(z.string().max(S)).default([]),
      past_due: z.array(z.string().max(S)).default([]),
      disabled_reason: z.string().max(S).nullable().optional(),
    })
    .optional(),
});

// ── Team PATCH ──
export const updateTeamMemberSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200).optional(),
  phone: z.string().max(30).optional(),
  role: z.enum(["manager", "collaborator"]).optional(),
  permissions: z.array(z.string().max(S)).optional(),
  active: z.boolean().optional(),
});

// ── AI Generate ──
export const aiGenerateSchema = z.object({
  type: z.enum(["description", "roomDescription", "suggestAmenities", "suggestPrice", "suggestExtras"]),
  context: z.record(z.string().max(S), z.unknown()),
});

// ── AI Reply ──
export const aiReplySchema = z.object({
  guestMessage: z.string().min(1).max(5000),
  guestName: z.string().min(1).max(200),
  conversationHistory: z.array(z.object({
    role: z.string().max(50),
    text: z.string().max(L),
  })).optional(),
  propertyContext: z.record(z.string().max(S), z.unknown()).optional(),
});

// ── Auth update email ──
export const updateEmailSchema = z.object({
  newEmail: z.string().email(),
  password: z.string().min(1).max(S),
});

// ── Verify ──
// frontPhoto/backPhoto can be either a Supabase Storage URL (~200-400 chars,
// longer for signed URLs with token + expiry) OR a base64 data URI for a real
// photo (50KB-2MB → 70k-3M chars). The previous 500-char cap was sized for
// short URLs and rejected every real submission. Cap raised to 8 MB so a
// reasonable JPEG fits with headroom; the upstream upload step still has its
// own size limits at the storage layer.
export const verifySchema = z.object({
  token: z.string().min(1).max(500),
  docType: z.string().min(1).max(100),
  docNumber: z.string().min(1).max(100),
  nationality: z.string().min(1).max(100),
  frontPhoto: z.string().max(8_000_000).default(""),
  backPhoto: z.string().max(8_000_000).default(""),
  signature: z.string().max(L).default(""),
  houseRulesAccepted: z.boolean(),
});

// ── Conversations PATCH ──
export const markReadSchema = z.object({
  guest_id: z.string().uuid(),
});

// ── Onboarding ──
export const onboardingSchema = z.object({
  messages: z.array(z.unknown()).min(1),
});

// ── Auth v2: passwordless OTP + Google OAuth ──
// Contract between FE and BE for the new signup/login flow.
// See: Notion spec "Bedly — Signup & Login Redesign (v2, Airbnb-style)".

const emailField = z.string().email().max(254).transform((v) => v.trim().toLowerCase());

/** POST /api/auth/check-email — Step 1 branching: does this email exist? */
export const checkEmailSchema = z.object({
  email: emailField,
});

/** POST /api/auth/send-otp — triggers OTP email (Step 1 returning users + Step 2 new users) */
export const sendOtpSchema = z.object({
  email: emailField,
  // Only passed for new signups (Step 2 → Step 3). Ignored for returning users.
  fullName: z.string().min(1).max(120).optional(),
  // Marketing opt-IN (unchecked by default in UI). GDPR compliant.
  marketingConsent: z.boolean().optional().default(false),
  // M-22: GDPR Art.7(1) — explicit Terms acceptance must be recorded at signup.
  // The UI checkbox is mandatory; this field carries it to the server so the
  // timestamp is stamped in user_metadata by the auth route.
  termsAccepted: z.boolean().optional().default(false),
  // Current i18n locale — persisted in user_metadata.locale so the
  // send-email hook can render the right language for future auth emails
  // (recovery, email change). Defaults to "en" server-side.
  locale: z.enum(["en", "it", "de", "fr"]).optional(),
});

/** POST /api/auth/verify-otp — verifies the 6-digit code, creates session (+user if new) */
export const verifyOtpSchema = z.object({
  email: emailField,
  code: z.string().regex(/^\d{6}$/, "Code must be exactly 6 digits"),
  // Required on new-user verification; BE uses this as user_metadata.full_name.
  fullName: z.string().min(1).max(120).optional(),
});
