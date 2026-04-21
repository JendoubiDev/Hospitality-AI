import type { Booking, BookingStatus } from "@/lib/supabase/types";

/**
 * Real API client for bookings. Mirrors the signature of `@/lib/mocks/bookings`
 * so pages can swap the import without further changes.
 *
 * Calls `/api/bookings` under the hood — owned by @alijendoubi.
 */

export type BookingWithRelations = Booking & {
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  room_name: string;
  room_emoji: string;
};

export type FetchBookingsFilters = {
  status?: BookingStatus;
  room_id?: string;
  from?: string;
  to?: string;
};

function qs(filters: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v) params.set(k, v);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

export async function fetchBookings(
  filters: FetchBookingsFilters = {}
): Promise<BookingWithRelations[]> {
  const res = await fetch(`/api/bookings${qs(filters)}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`fetchBookings failed: ${res.status}`);
  }
  return (await res.json()) as BookingWithRelations[];
}

export async function fetchBookingById(
  id: string
): Promise<BookingWithRelations | null> {
  const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`fetchBookingById failed: ${res.status}`);
  }
  return (await res.json()) as BookingWithRelations;
}
