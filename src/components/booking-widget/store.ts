"use client";

import { create } from "zustand";
import type { Room, Extra } from "./data";

export type Step =
  | "dates"
  | "rooms"
  | "extras"
  | "guest-info"
  | "review"
  | "confirmation";

const STEPS: Step[] = [
  "dates",
  "rooms",
  "extras",
  "guest-info",
  "review",
  "confirmation",
];

export interface GuestInfo {
  name: string;
  email: string;
  phone: string;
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

  /* room */
  selectedRoom: Room | null;
  selectRoom: (r: Room | null) => void;

  /* extras */
  selectedExtras: string[];
  toggleExtra: (id: string) => void;

  /* guest info */
  guestInfo: GuestInfo;
  setGuestInfo: (info: Partial<GuestInfo>) => void;

  /* payment */
  paymentMethod: "apple-pay" | "google-pay" | "card" | null;
  setPaymentMethod: (m: "apple-pay" | "google-pay" | "card") => void;

  /* booking */
  bookingId: string | null;

  /* actions */
  confirmBooking: () => void;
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
    const idx = STEPS.indexOf(get().step);
    if (idx < STEPS.length - 1) {
      set({ step: STEPS[idx + 1], direction: "forward", lastActivity: Date.now() });
    }
  },
  back: () => {
    const idx = STEPS.indexOf(get().step);
    if (idx > 0) {
      const prevStep = STEPS[idx - 1];
      set({ step: prevStep, direction: "back", lastActivity: Date.now() });
    }
  },

  checkIn: null,
  checkOut: null,
  nights: 0,
  setCheckIn: (d) => {
    const checkOut = get().checkOut;
    const nights = calcNights(d, checkOut);
    // If dates change, reset room selection
    set({ checkIn: d, nights, selectedRoom: null });
  },
  setCheckOut: (d) => {
    const checkIn = get().checkIn;
    const nights = calcNights(checkIn, d);
    set({ checkOut: d, nights, selectedRoom: null });
  },

  selectedRoom: null,
  selectRoom: (r) => set({ selectedRoom: r }),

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

  paymentMethod: null,
  setPaymentMethod: (m) => set({ paymentMethod: m }),

  bookingId: null,

  confirmBooking: async () => {
    const s = get();
    if (!s.selectedRoom || !s.checkIn || !s.checkOut) return;

    const bookingPayload: PendingBooking = {
      room_id: s.selectedRoom.id,
      check_in: s.checkIn.toISOString().split("T")[0],
      check_out: s.checkOut.toISOString().split("T")[0],
      guest: s.guestInfo,
      extras: s.selectedExtras.map((id) => ({ id, name: id, price: 0 })),
      total: s.selectedRoom.pricePerNight * s.nights,
      payMethod: s.paymentMethod,
    };

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bookingPayload),
      });
      const data = await res.json();
      set({ bookingId: data.bookingRef, step: "confirmation", pendingBooking: null });
    } catch (err) {
      // If network error, save pending booking for retry
      if (
        err instanceof TypeError &&
        (err.message.includes("fetch") || err.message.includes("network") || err.message.includes("Failed"))
      ) {
        set({ pendingBooking: bookingPayload });
        throw err;
      }
      // Fallback to client-side ID for other errors
      set({ bookingId: generateBookingId(), step: "confirmation", pendingBooking: null });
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
      selectedRoom: null,
      selectedExtras: [],
      guestInfo: { ...initialGuestInfo },
      paymentMethod: null,
      bookingId: null,
      savedAt: null,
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
      set({ bookingId: data.bookingRef, step: "confirmation", pendingBooking: null });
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
    const data = {
      step: s.step,
      checkIn: s.checkIn?.toISOString() ?? null,
      checkOut: s.checkOut?.toISOString() ?? null,
      selectedRoom: s.selectedRoom,
      selectedExtras: s.selectedExtras,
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
      set({
        step: data.step,
        checkIn,
        checkOut,
        nights: calcNights(checkIn, checkOut),
        selectedRoom: data.selectedRoom,
        selectedExtras: data.selectedExtras ?? [],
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
