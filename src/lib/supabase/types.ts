// ── Setup v2: property type + booking model ──
// Added with migration 031_property_type.sql. Backfill DEFAULT sets
// existing rows to ('bnb', 'room_by_room'), so no nullable handling needed
// on the FE after migration lands.

export type PropertyType =
  | "bnb"
  | "boutique_hotel"
  | "apartment"
  | "villa"
  | "farm_stay"
  | "other";

export type BookingModel = "entire_unit" | "room_by_room";

export type Property = {
  id: string;
  name: string;
  address: string | null;
  description: string | null;
  photos: string[];
  settings: Record<string, unknown>;
  property_type: PropertyType;
  booking_model: BookingModel;
  created_at: string;
  // Stripe Connect Express (migration 032). NULL for pre-Connect rows and
  // for properties that haven't started Host onboarding yet. The three
  // booleans default false at the DB layer so the booking widget can
  // unconditionally gate on stripe_charges_enabled without null checks.
  stripe_account_id: string | null;
  stripe_onboarding_status: StripeOnboardingStatus;
  stripe_charges_enabled: boolean;
  stripe_payouts_enabled: boolean;
  // Stripe Connect Express — host-level account FK (migration 086).
  // NULL when no account is attached or when the host hasn't onboarded.
  // Replaces the per-property stripe_account_id / charges_enabled /
  // payouts_enabled / onboarding_status columns which are kept temporarily
  // for backward compat and dropped in migration 088.
  stripe_connect_account_id: string | null;
};

export type Room = {
  id: string;
  property_id: string;
  name: string;
  type: string;
  price: number;
  max_guests: number;
  size_sqm: number | null;
  // Physical bedroom count (migration 034). Populated for entire_unit
  // properties (apartment, villa, farm_stay). NULL for room_by_room rooms
  // where the concept doesn't apply.
  bedrooms: number | null;
  amenities: string[];
  photos: string[];
  description: string | null;
  emoji: string | null;
  active: boolean;
  created_at: string;
};

export type Guest = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  language: string;
  visits_count: number;
  last_stay: string | null;
  notes: string | null;
  created_at: string;
};

export type Extra = {
  id: string;
  property_id: string;
  name: string;
  price: number;
  unit: "person/night" | "night" | "one-way" | "flat";
  icon: string | null;
  active: boolean;
  created_at: string;
};

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "checked-in"
  | "checked-out"
  | "cancelled";

export type Booking = {
  id: string;
  booking_ref: string;
  room_id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  status: BookingStatus;
  total: number;
  paid: number;
  extras: Array<{ id: string; name: string; price: number }>;
  channel: string;
  created_at: string;
  // Stripe Connect Express payment flow (migration 033). All nullable:
  // the PaymentIntent exists only once we call Stripe (bank-transfer
  // bookings may never have one); transfer_group is reserved for future
  // multi-party flows; application_fee_amount is unset for pre-Connect
  // bookings so we can distinguish that from an explicit zero-fee flow.
  stripe_payment_intent_id: string | null;
  stripe_transfer_group: string | null;
  application_fee_amount: number | null;
};

export type Payment = {
  id: string;
  booking_id: string;
  amount: number;
  method: string | null;
  stripe_id: string | null;
  status: string;
  created_at: string;
};

export type TaskStatus = "pending" | "in-progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export type Task = {
  id: string;
  property_id: string;
  type: string | null;
  description: string;
  assignee: string | null;
  due_date: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  created_at: string;
};

export type Expense = {
  id: string;
  property_id: string;
  booking_id: string | null;
  category: string;
  amount: number;
  description: string | null;
  date: string;
  created_at: string;
};

// ── Auth v2: passwordless OTP + Google OAuth ──
// Response shapes for the new signup/login endpoints.
// See: src/lib/validations.ts for request schemas,
//      Notion spec "Bedly — Signup & Login Redesign (v2, Airbnb-style)".

export type AuthMethod = "otp" | "google";

/** Response of POST /api/auth/check-email. Always same shape to avoid enumeration oracle. */
export type CheckEmailResponse = {
  exists: boolean;
  // Only present when `exists: true`. Tells the FE whether to send an OTP
  // (returning OTP user) or redirect to Google OAuth (Google-linked account).
  authMethod?: AuthMethod;
};

/** Response of POST /api/auth/send-otp. */
export type SendOtpResponse = {
  success: boolean;
  // True when an OTP email was dispatched. False on rate limit or if the
  // email is already linked to a Google-only account (FE should redirect).
  otpSent: boolean;
  // Populated when `otpSent: false` so the FE can render the right message.
  reason?: "rate_limited" | "google_only_account";
};

/** Response of POST /api/auth/verify-otp. */
export type VerifyOtpResponse = {
  success: boolean;
  userId: string;
  // New users go to /setup, returning users go to /manager/home.
  isNewUser: boolean;
};

// ── Stripe Connect Express ──
// Added with migration 032_stripe_connect.sql. The four columns on
// properties mirror the Stripe Connected Account state so we can gate the
// booking widget without a round-trip to Stripe on every request. Source of
// truth is still Stripe; the account.updated webhook keeps us in sync.

/**
 * Lifecycle of a Host's Connect onboarding.
 *
 * - `not_started`      — no Connect account yet (stripe_account_id is NULL)
 * - `pending`          — account created, host has not finished the Express
 *                        onboarding form
 * - `requires_action`  — Stripe needs more info (ID doc, tax form, bank
 *                        verification failure). Host must re-enter onboarding.
 * - `completed`        — charges + payouts both enabled. The booking widget
 *                        is allowed to create PaymentIntents for this property.
 * - `restricted`       — Stripe has suspended charges or payouts (e.g. fraud
 *                        review). Host must contact Stripe support; Bedly
 *                        surfaces a banner in the dashboard.
 */
export type StripeOnboardingStatus =
  | "not_started"
  | "pending"
  | "requires_action"
  | "completed"
  | "restricted";

/**
 * Flat summary of a property's Connect account state. Returned by
 * GET endpoints that need to render the host-side payout card without
 * exposing the full Stripe account object.
 */
export type StripeAccountSummary = {
  accountId: string | null;
  onboardingStatus: StripeOnboardingStatus;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
};

/** Response of POST /api/stripe/connect/create-account. */
export type CreateConnectAccountResponse = {
  accountId: string;
  onboardingStatus: StripeOnboardingStatus;
};

/**
 * Response of POST /api/stripe/connect/onboarding-link. The returned URL is
 * a Stripe-hosted Account Link that expires quickly — FE must redirect
 * immediately, not cache.
 */
export type GetOnboardingLinkResponse = {
  url: string;
  // Stripe Account Links expire in minutes; surface the expiry so the FE
  // can regenerate one on demand rather than storing the URL.
  expiresAt: string;
};

export type Database = {
  public: {
    Tables: {
      properties: { Row: Property; Insert: Partial<Property> & { name: string }; Update: Partial<Property> };
      rooms: { Row: Room; Insert: Partial<Room> & { property_id: string; name: string; type: string; price: number }; Update: Partial<Room> };
      guests: { Row: Guest; Insert: Partial<Guest> & { name: string; email: string }; Update: Partial<Guest> };
      extras: { Row: Extra; Insert: Partial<Extra> & { property_id: string; name: string; price: number; unit: Extra["unit"] }; Update: Partial<Extra> };
      bookings: { Row: Booking; Insert: Partial<Booking> & { booking_ref: string; room_id: string; guest_id: string; check_in: string; check_out: string; total: number }; Update: Partial<Booking> };
      payments: { Row: Payment; Insert: Partial<Payment> & { booking_id: string; amount: number }; Update: Partial<Payment> };
      tasks: { Row: Task; Insert: Partial<Task> & { property_id: string; description: string }; Update: Partial<Task> };
      expenses: { Row: Expense; Insert: Partial<Expense> & { property_id: string; category: string; amount: number }; Update: Partial<Expense> };
    };
  };
};
