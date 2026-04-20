import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function getBookings(status?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select("*, rooms(name, emoji, type), guests(name, email, phone)")
    .order("created_at", { ascending: false });

  if (status && status !== "all") {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getBookingById(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("*, rooms(name, emoji, type, price, size_sqm), guests(name, email, phone)")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function createBooking(booking: {
  room_id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  total: number;
  paid: number;
  extras: unknown[];
  channel?: string;
  group_ref?: string;
  cancellation_policy_snapshot?: unknown;
}) {
  const supabase = createAdminClient();
  const ref = `CS-${Math.floor(1000 + Math.random() * 9000)}`;
  const { data, error } = await supabase
    .from("bookings")
    .insert({ ...booking, booking_ref: ref, status: "confirmed" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateBookingStatus(id: string, status: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("bookings")
    .update({ status })
    .eq("id", id);
  if (error) throw error;
}
