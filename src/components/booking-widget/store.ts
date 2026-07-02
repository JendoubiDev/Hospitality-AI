"use client";

import { create } from "zustand";
import type { Room, Extra } from "./data";
import { localISODate } from "@/lib/utils/local-date";
import { calculateRoomTotalAmount } from "@/lib/pricing/booking-total";

export type Step =
  | "dates"
  | "rooms"
  | "extras"
  | "arrival-time"
  | "guest-info"
  | "guest-list"
  | "review"
  | "confirmation";

// Full ordered list. The arrival-time step is conditionally skipped when
// the property has no late_checkin_tiers — see next() / back() overrides.
// The guest-list step is conditionally skipped when the booking is a
// single-person stay (booker is the only guest, captured in guest-info).
// Note: `guest-list` (TULPS manifest collection) used to live here but was
// moved to the guest stay portal (/stay/[bookingId]) — booking time is too
// early for the guest to have docs handy. The portal collects + validates
// the manifest at T-3 days, and the cron only releases the access code after
// the manifest is complete. See epic #216 PR A.
// `Step` enum still includes "guest-list" so old serialized state doesn't
// crash — it just never appears in the active STEPS array.
const STEPS: Step[] = [
  "dates",
  "rooms",
  "extras",
  "arrival-time",
  "guest-info",
  "review",
  "confirmation",
];

export interface GuestInfo {
  name: string;
  email: string;
  phone: string;
  /** TULPS Art. 109 — required for Italian Alloggiati Web registration. */
  birthDate?: string; // YYYY-MM-DD
  /** ISO 3166-1 alpha-2 (e.g. "IT", "DE", "FR"). */
  nationality?: string;
}

/**
 * Additional party member beyond the booker. The booker's identity
 * lives on `guestInfo`; this list covers anyone else staying — adults
 * (with email for the post-booking upload link) and minors (parent
 * linkage + anagraphic only, no email).
 *
 * v2 adds compliance identity fields (migration 073). All new fields
 * are optional — they are collected opportunistically and do not block
 * booking submission when absent.
 */
export interface AdditionalGuest {
  /** Derived from firstName + lastName when both are set; kept for
   *  backward compatibility with existing bookings and the server
   *  `BookingGuestInput.fullName` contract. */
  fullName: string;
  // Split name fields (v2 — TULPS Art. 109)
  firstName?: string;
  lastName?: string;
  birthDate: string; // YYYY-MM-DD
  nationality: string; // ISO 3166-1 alpha-2
  email?: string;
  isMinor: boolean;
  /** "self" → booker; "{n}" → index of another additional guest */
  parentRef?: string;

  // --- Migration 073 compliance fields ---
  sex?: "M" | "F" | "";
  birthPlaceCountry?: string; // ISO alpha-2
  residenceCountry?: string;  // ISO alpha-2
  docType?: "passport" | "identity_card" | "drivers_license" | "residence_permit" | "";
  docNumber?: string;
  docIssuingCountry?: string; // ISO alpha-2
}

export interface PendingBooking {
  room_id: string;
  check_in: string;
  check_out: string;
  guest: GuestInfo;
  extras: { id: string; name: string; price: number }[];
  total: number;
  payMethod: "apple-pay" | "google-pay" | "card" | null;
}

export interface BookingState {
  /* widget open/close */
  isOpen: boolean;
  open: () => void;
  close: () => void;

  /* navigation */
  step: Step;
  direction: "forward" | "back";
  goTo: (step: Step) => void;
  next: () => void;
  back: () => void;

  /* dates */
  checkIn: Date | null;
  checkOut: Date | null;
  setCheckIn: (d: Date | null) => void;
  setCheckOut: (d: Date | null) => void;
  nights: number;

  /* guest count (#85) */
  adults: number;
  children: number;
  setAdults: (n: number) => void;
  setChildren: (n: number) => void;

  /* sub-count: how many of `children` are below room.childFreeUnderAge (free).
   * Only meaningful when the selected room sets a free-under-age threshold. */
  childrenUnderAgeCount: number;
  setChildrenUnderAgeCount: (n: number) => void;

  /* room */
  selectedRoom: Room | null;
  selectedRooms: Room[];
  selectRoom: (r: Room | null) => void;
  toggleRoom: (r: Room) => void;
  removeRoom: (id: string) => void;

  /* extras */
  selectedExtras: string[];
  toggleExtra: (id: string) => void;

  /* guest info */
  guestInfo: GuestInfo;
  setGuestInfo: (info: Partial<GuestInfo>) => void;
  marketingConsent: boolean;
  setMarketingConsent: (v: boolean) => void;
  termsAccepted: boolean;
  setTermsAccepted: (v: boolean) => void;

  /* guest manifest (additional party members beyond the booker) */
  additionalGuests: AdditionalGuest[];
  setAdditionalGuests: (g: AdditionalGuest[]) => void;

  /* extras availability — false when the property has no active extras, so
     next()/back() skip the (otherwise empty) extras step. Synced from the
     provider in StepContent; ExtrasStep also auto-advances as a safety net. */
  hasExtras: boolean;
  setHasExtras: (v: boolean) => void;

  /* late check-in */
  hasLateCheckinTiers: boolean;
  setHasLateCheckinTiers: (v: boolean) => void;
  expectedArrivalTime: string | null; // HH:MM
  lateCheckinFee: number; // 0 if no fee
  setExpectedArrivalTime: (t: string | null) => void;
  setLateCheckinFee: (fee: number) => void;

  /* payment */
  paymentMethod: "apple-pay" | "google-pay" | "card" | null;
  setPaymentMethod: (m: "apple-pay" | "google-pay" | "card") => void;

  /* booking */
  bookingId: string | null;
  /* HMAC guide token for the guest chat read path (C-1). Minted server-side
     by submitBooking; signed over the canonical booking UUID. */
  chatToken: string | null;

  /* confirmation snapshot — the authoritative grand total + the chosen pay
   * option captured at submit time. #316: ConfirmationStep must show the SAME
   * figure the guest saw on Review (extras / extra-adult / weekend / city-tax
   * all included), and label it "paid" vs "due" based on whether money has
   * actually moved (online = paid; pay-at-property / bank-transfer = due). */
  confirmedTotal: number | null;
  confirmedPayOption: "now" | "at_property" | "bank_transfer" | null;

  /* actions */
  confirmBooking: (extrasData?: Array<{ id: string; name: string; price: number }>, locale?: "en" | "it" | "de" | "fr", opts?: { payOption?: "now" | "at_property" | "bank_transfer"; otpUnavailable?: boolean; grandTotal?: number }) => void;
  reset: () => void;

  /* persistence */
  savedAt: number | null;
  save: () => void;
  restore: () => boolean;

  /* session timeout */
  lastActivity: number;
  touchActivity: () => void;

  /* offline / retry */
  isOffline: boolean;
  setOffline: (offline: boolean) => void;
  pendingBooking: PendingBooking | null;
  retryPendingBooking: () => void;
}

/**
 * Strip empty-string values from the optional enum/ISO-code fields of an
 * AdditionalGuest before the object is serialized into the booking API
 * payload. The server Zod schema accepts `undefined` for these fields but
 * not `""` (an empty string would fail the .enum() or .regex() checks).
 */
function sanitizeAdditionalGuest(g: AdditionalGuest): AdditionalGuest {
  return {
    ...g,
    sex: g.sex || undefined,
    birthPlaceCountry: g.birthPlaceCountry || undefined,
    residenceCountry: g.residenceCountry || undefined,
    docType: g.docType || undefined,
    docNumber: g.docNumber || undefined,
    docIssuingCountry: g.docIssuingCountry || undefined,
  };
}

function calcNights(checkIn: Date | null, checkOut: Date | null): number {
  if (!checkIn || !checkOut) return 0;
  return Math.max(
    0,
    Math.round(
      (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24)
    )
  );
}

function generateBookingId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `CS-${crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`;
  }
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let id = "CS-";
  for (let i = 0; i < 6; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

const STORAGE_KEY = "booking-widget-state";

const initialGuestInfo: GuestInfo = { name: "", email: "", phone: "" };

export const useBookingStore = create<BookingState>((set, get) => ({
  isOpen: false,
  open: () => {
    const state = get();
    // Try restore
    if (!state.checkIn) {
      state.restore();
    }
    set({ isOpen: true });
  },
  close: () => {
    get().save();
    set({ isOpen: false });
  },

  step: "dates",
  direction: "forward",
  goTo: (step) => {
    const current = STEPS.indexOf(get().step);
    const target = STEPS.indexOf(step);
    set({ step, direction: target > current ? "forward" : "back", lastActivity: Date.now() });
  },
  next: () => {
    const state = get();
    let idx = STEPS.indexOf(state.step);
    while (idx < STEPS.length - 1) {
      idx++;
      const nextStep = STEPS[idx];
      // Skip the extras step when the property has no active extras
      if (nextStep === "extras" && !state.hasExtras) continue;
      // Skip arrival-time when the property hasn't configured late check-in tiers
      if (nextStep === "arrival-time" && !state.hasLateCheckinTiers) continue;
      set({ step: nextStep, direction: "forward", lastActivity: Date.now() });
      return;
    }
  },
  back: () => {
    const state = get();
    let idx = STEPS.indexOf(state.step);
    while (idx > 0) {
      idx--;
      const prevStep = STEPS[idx];
      // Skip the extras step when the property has no active extras
      if (prevStep === "extras" && !state.hasExtras) continue;
      // Skip arrival-time when the property hasn't configured late check-in tiers
      if (prevStep === "arrival-time" && !state.hasLateCheckinTiers) continue;
      set({ step: prevStep, direction: "back", lastActivity: Date.now() });
      return;
    }
  },

  checkIn: null,
  checkOut: null,
  nights: 0,
  setCheckIn: (d) => {
    const checkOut = get().checkOut;
    const nights = calcNights(d, checkOut);
    // If dates change, reset room selection
    set({ checkIn: d, nights, selectedRoom: null, selectedRooms: [] });
  },
  setCheckOut: (d) => {
    const checkIn = get().checkIn;
    const nights = calcNights(checkIn, d);
    set({ checkOut: d, nights, selectedRoom: null, selectedRooms: [] });
  },

  // #85 Phase 1 — counts only, no age bands. Adults start at 0 so the guest
  // must actively state how many they are (accurate count for pricing + police
  // registration) — the dates step blocks "Continue" until adults >= 1.
  adults: 0,
  children: 0,
  childrenUnderAgeCount: 0,
  setAdults: (n) => set({ adults: Math.max(0, Math.min(20, Math.floor(n))) }),
  setChildren: (n) => {
    const safe = Math.max(0, Math.min(20, Math.floor(n)));
    // Keep childrenUnderAgeCount within [0, children] so a UI race can't
    // leave us claiming more "free" children than the booking has.
    const cur = get().childrenUnderAgeCount;
    set({ children: safe, childrenUnderAgeCount: Math.min(cur, safe) });
  },
  setChildrenUnderAgeCount: (n) => {
    const ch = get().children;
    set({ childrenUnderAgeCount: Math.max(0, Math.min(ch, Math.floor(n))) });
  },

  selectedRoom: null,
  selectedRooms: [],
  selectRoom: (r) => set({ selectedRoom: r, selectedRooms: r ? [r] : [] }),
  toggleRoom: (r) => {
    const current = get().selectedRooms;
    const exists = current.find((room) => room.id === r.id);
    const updated = exists
      ? current.filter((room) => room.id !== r.id)
      : [...current, r];
    set({ selectedRooms: updated, selectedRoom: updated[0] || null });
  },
  removeRoom: (id) => {
    const updated = get().selectedRooms.filter((r) => r.id !== id);
    set({ selectedRooms: updated, selectedRoom: updated[0] || null });
  },

  selectedExtras: [],
  toggleExtra: (id) => {
    const current = get().selectedExtras;
    set({
      selectedExtras: current.includes(id)
        ? current.filter((e) => e !== id)
        : [...current, id],
    });
  },

  guestInfo: { ...initialGuestInfo },
  setGuestInfo: (info) =>
    set({ guestInfo: { ...get().guestInfo, ...info } }),
  marketingConsent: false,
  setMarketingConsent: (v) => set({ marketingConsent: v }),
  termsAccepted: false,
  setTermsAccepted: (v) => set({ termsAccepted: v }),

  additionalGuests: [],
  setAdditionalGuests: (g) => set({ additionalGuests: g }),

  // Default true: assume extras until the provider says otherwise, so the step
  // is never wrongly skipped before data loads. StepContent corrects it on load
  // and ExtrasStep auto-advances if it is ever entered with no extras.
  hasExtras: true,
  setHasExtras: (v) => set({ hasExtras: v }),

  hasLateCheckinTiers: false,
  setHasLateCheckinTiers: (v) => set({ hasLateCheckinTiers: v }),
  expectedArrivalTime: null,
  lateCheckinFee: 0,
  setExpectedArrivalTime: (t) => set({ expectedArrivalTime: t }),
  setLateCheckinFee: (fee) => set({ lateCheckinFee: fee }),

  paymentMethod: null,
  setPaymentMethod: (m) => set({ paymentMethod: m }),

  bookingId: null,
  chatToken: null,
  confirmedTotal: null,
  confirmedPayOption: null,

  confirmBooking: async (extrasData?: Array<{ id: string; name: string; price: number }>, locale?: "en" | "it" | "de" | "fr", opts?: { payOption?: "now" | "at_property" | "bank_transfer"; otpUnavailable?: boolean; grandTotal?: number }) => {
    const s = get();
    if (s.selectedRooms.length === 0 || !s.checkIn || !s.checkOut) return;

    // Format as local YYYY-MM-DD; .toISOString() converts to UTC and shifts
    // the day backward for users east of UTC. See #112.
    const checkIn = localISODate(s.checkIn);
    const checkOut = localISODate(s.checkOut);
    const groupRef = s.selectedRooms.length > 1 ? generateBookingId() : undefined;

    const extras = extrasData || s.selectedExtras.map((id) => ({ id, name: id, price: 0 }));

    const payloads = s.selectedRooms.map((room) => ({
      room_id: room.id,
      check_in: checkIn,
      check_out: checkOut,
      guest: s.guestInfo,
      extras,
      total: calculateRoomTotalAmount(
        {
          price: room.pricePerNight,
          base_guests: room.baseGuests,
          extra_adult_fee: room.extraAdultFee,
          child_fee: room.childFee,
          child_free_under_age: room.childFreeUnderAge,
          weekend_price: room.weekendPrice,
          weekend_days: room.weekendDays,
          rate_periods: room.ratePeriods ?? undefined,
        },
        { adults: s.adults, children: s.children, children_under_age_count: s.childrenUnderAgeCount },
        s.nights,
        { checkIn, checkOut }
      ),
      // The widget has no payment-method picker step; Stripe Checkout
      // collects the actual method downstream. Fall back to "card" when the
      // store still has its initial null so the server schema (which expects
      // a string with default "card") doesn't reject the payload.
      payMethod: s.paymentMethod ?? "card",
      pay_option: opts?.payOption,
      otp_unavailable: opts?.otpUnavailable,
      terms_accepted: s.termsAccepted,
      locale,
      group_ref: groupRef,
      adults: s.adults,
      children: s.children,
      children_under_age_count: s.childrenUnderAgeCount,
      expected_arrival_time: s.expectedArrivalTime ?? undefined,
      late_checkin_fee: s.lateCheckinFee > 0 ? s.lateCheckinFee : undefined,
      // #195 — Per-guest manifest for TULPS Art. 109. Server expands
      // booker `guestInfo` + `additionalGuests` into rows in the
      // booking_guests table after the booking row is created.
      // Strip empty-string values from optional enum/code fields so the
      // Zod schema on the server doesn't reject them (it accepts undefined
      // but not "" for enum fields like sex / docType / country codes).
      additional_guests:
        s.additionalGuests.length > 0
          ? s.additionalGuests.map(sanitizeAdditionalGuest)
          : undefined,
    }));

    try {
      const results = await Promise.all(
        payloads.map((payload) =>
          fetch("/api/bookings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }).then((r) => r.json())
        )
      );
      // Never mint a fake client-side ref. If the server didn't return a
      // bookingRef, something went wrong — surface it as an error rather than
      // walking the guest to a phantom confirmation screen (see QA P0-6).
      const firstResult = results[0] as { bookingRef?: string; chatToken?: string | null; error?: string } | undefined;
      if (!firstResult?.bookingRef) {
        throw new Error(firstResult?.error || "Booking could not be completed.");
      }
      const firstRef = firstResult.bookingRef;
      set({
        bookingId: groupRef
          ? `${firstRef} (+${s.selectedRooms.length - 1} more)`
          : firstRef,
        chatToken: firstResult.chatToken ?? null,
        // #316 — snapshot the authoritative total (Review's grandTotal, with
        // extras/surcharges/city-tax) + the pay option for the confirmation
        // screen. Fall back to the summed per-room payload total when Review
        // didn't pass an explicit grandTotal.
        confirmedTotal:
          opts?.grandTotal ?? payloads.reduce((sum, p) => sum + p.total, 0),
        confirmedPayOption: opts?.payOption ?? "now",
        pendingBooking: null,
      });
    } catch (err) {
      if (
        err instanceof TypeError &&
        (err.message.includes("fetch") || err.message.includes("network") || err.message.includes("Failed"))
      ) {
        set({ pendingBooking: payloads[0] as PendingBooking });
        throw err;
      }
      // Non-network errors: show error instead of fake booking ID
      console.error("[confirmBooking] Non-network error:", err);
      throw err;
    }

    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEY);
    }
  },

  reset: () => {
    set({
      step: "dates",
      direction: "forward",
      checkIn: null,
      checkOut: null,
      nights: 0,
      adults: 0,
      children: 0,
      childrenUnderAgeCount: 0,
      selectedRoom: null,
      selectedRooms: [],
      selectedExtras: [],
      guestInfo: { ...initialGuestInfo },
      paymentMethod: null,
      bookingId: null,
      chatToken: null,
      confirmedTotal: null,
      confirmedPayOption: null,
      savedAt: null,
      expectedArrivalTime: null,
      lateCheckinFee: 0,
      termsAccepted: false,
    });
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEY);
    }
  },

  lastActivity: Date.now(),
  touchActivity: () => set({ lastActivity: Date.now() }),

  isOffline: false,
  setOffline: (offline) => set({ isOffline: offline }),
  pendingBooking: null,
  retryPendingBooking: async () => {
    const s = get();
    if (!s.pendingBooking) return;
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(s.pendingBooking),
      });
      const data = await res.json();
      set({ bookingId: data.bookingRef, chatToken: data.chatToken ?? null, step: "confirmation", pendingBooking: null });
      if (typeof window !== "undefined") {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Still offline, keep pending
    }
  },

  savedAt: null,
  save: () => {
    const s = get();
    if (!s.checkIn && !s.selectedRoom) return;
    // Store only IDs (not full objects) to prevent stale/stalled data in storage
    const data = {
      step: s.step,
      checkIn: s.checkIn?.toISOString() ?? null,
      checkOut: s.checkOut?.toISOString() ?? null,
      // Party size MUST be persisted: adults now defaults to 0 (ce7cfb2a), so a
      // mid-flow reload that didn't save it would restore to 0 and — since
      // restore lands on the rooms step, past the dates/party picker — leave the
      // guest unable to complete the booking.
      adults: s.adults,
      children: s.children,
      childrenUnderAgeCount: s.childrenUnderAgeCount,
      selectedRoomId: s.selectedRoom?.id ?? null,
      selectedExtraIds: s.selectedExtras,
      guestInfo: s.guestInfo,
      paymentMethod: s.paymentMethod,
      savedAt: Date.now(),
    };
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  },
  restore: () => {
    if (typeof window === "undefined") return false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      // Expire after 30 min
      if (Date.now() - data.savedAt > 30 * 60 * 1000) {
        localStorage.removeItem(STORAGE_KEY);
        return false;
      }
      const checkIn = data.checkIn ? new Date(data.checkIn) : null;
      const checkOut = data.checkOut ? new Date(data.checkOut) : null;
      // Room objects are NOT persisted (only selectedRoomId, to avoid stale
      // shapes) and nothing reconstructs them on load — a restored session
      // always has selectedRooms = []. Never restore PAST the rooms step:
      // landing on review without a room renders a 0.00 total and a pay
      // button that silently no-ops on the handlePay guard. Dates, extras
      // and guest info are kept, so re-picking the room is one tap.
      // Party size restored from storage (may be absent in pre-fix saved state).
      const restoredAdults = typeof data.adults === "number" ? data.adults : 0;
      // Never restore PAST the dates step when the party size is missing/0 — the
      // dates step is where adults is picked and it gates Continue on adults>=1,
      // so landing on rooms with adults=0 would leave the guest unable to finish.
      const restoredStep: Step =
        !checkIn || data.step === "dates" || restoredAdults < 1 ? "dates" : "rooms";
      set({
        step: restoredStep,
        checkIn,
        checkOut,
        nights: calcNights(checkIn, checkOut),
        adults: restoredAdults,
        children: typeof data.children === "number" ? data.children : 0,
        childrenUnderAgeCount: typeof data.childrenUnderAgeCount === "number" ? data.childrenUnderAgeCount : 0,
        selectedRoom: null,          // reconstructed from data by WidgetDataProvider
        selectedRooms: [],           // same — IDs only were persisted
        selectedExtras: data.selectedExtraIds ?? data.selectedExtras ?? [],
        guestInfo: data.guestInfo ?? { ...initialGuestInfo },
        paymentMethod: data.paymentMethod ?? null,
        savedAt: data.savedAt,
      });
      return true;
    } catch {
      return false;
    }
  },
}));

/* Returning guest helper */
export function checkReturningGuest(email: string): GuestInfo | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("returning-guest");
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data.email === email) return data as GuestInfo;
  } catch {
    /* ignore */
  }
  return null;
}

export function saveReturningGuest(info: GuestInfo) {
  if (typeof window === "undefined") return;
  localStorage.setItem("returning-guest", JSON.stringify(info));
}
