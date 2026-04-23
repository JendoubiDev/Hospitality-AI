import type { Booking, BookingStatus } from "@/lib/supabase/types";

export type BookingWithRelations = Booking & {
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  room_name: string;
  room_emoji: string;
};

const today = new Date();
const fmt = (d: Date) => d.toISOString().split("T")[0];
const addDays = (d: Date, n: number) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

export const MOCK_BOOKINGS: BookingWithRelations[] = [
  {
    id: "b1",
    booking_ref: "CS-2847",
    room_id: "r1",
    guest_id: "g1",
    check_in: fmt(addDays(today, -1)),
    check_out: fmt(addDays(today, 2)),
    status: "checked-in",
    total: 267,
    paid: 267,
    extras: [{ id: "e1", name: "Breakfast", price: 72 }],
    channel: "direct",
    created_at: "",
    stripe_payment_intent_id: null,
    stripe_transfer_group: null,
    application_fee_amount: null,
    guest_name: "Maria Rossi",
    guest_email: "maria@email.com",
    guest_phone: "+39 333 123 4567",
    room_name: "Olive Suite",
    room_emoji: "🫒",
  },
  {
    id: "b2",
    booking_ref: "CS-2848",
    room_id: "r2",
    guest_id: "g2",
    check_in: fmt(today),
    check_out: fmt(addDays(today, 3)),
    status: "confirmed",
    total: 216,
    paid: 216,
    extras: [],
    channel: "booking.com",
    created_at: "",
    stripe_payment_intent_id: null,
    stripe_transfer_group: null,
    application_fee_amount: null,
    guest_name: "Hans Weber",
    guest_email: "hans@email.de",
    guest_phone: "+49 170 555 1234",
    room_name: "Lavender Room",
    room_emoji: "💜",
  },
];

export type FetchBookingsFilters = {
  status?: BookingStatus;
  room_id?: string;
  from?: string;
  to?: string;
};

/**
 * Stessa signature del futuro endpoint `GET /api/bookings`.
 * Quando il backend è pronto, sostituisci l'import:
 *   from "@/lib/mocks/bookings"  →  from "@/lib/api/bookings"
 */
export async function fetchBookings(
  filters: FetchBookingsFilters = {}
): Promise<BookingWithRelations[]> {
  await new Promise((r) => setTimeout(r, 200));

  return MOCK_BOOKINGS.filter((b) => {
    if (filters.status && b.status !== filters.status) return false;
    if (filters.room_id && b.room_id !== filters.room_id) return false;
    if (filters.from && b.check_out < filters.from) return false;
    if (filters.to && b.check_in > filters.to) return false;
    return true;
  });
}

export async function fetchBookingById(
  id: string
): Promise<BookingWithRelations | null> {
  await new Promise((r) => setTimeout(r, 150));
  return MOCK_BOOKINGS.find((b) => b.id === id) ?? null;
}
