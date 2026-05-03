"use server";

import { updateBookingStatus } from "@/lib/data/bookings";
import { updateTaskStatus } from "@/lib/data/tasks";
import { createAdminClient } from "@/lib/supabase/admin";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { revalidatePath } from "next/cache";

export async function checkInGuest(bookingId: string) {
  await updateBookingStatus(bookingId, "checked-in");
  revalidatePath("/manager");
}

// On check-out we auto-spawn a cleaning task tied to the booking so the host
// never has to remember to file it manually. Idempotent on (booking_id, type)
// so re-clicking check-out (or undo→redo flows later) doesn't duplicate.
async function ensureCheckoutCleaningTask(bookingId: string, locale: Locale) {
  const supabase = createAdminClient();
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, rooms(name, property_id)")
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) return;
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  if (!room?.property_id) return;

  const { data: existing } = await supabase
    .from("tasks")
    .select("id")
    .eq("booking_id", bookingId)
    .eq("type", "cleaning")
    .limit(1)
    .maybeSingle();
  if (existing) return;

  const description = translate("tasks.autoCleaningDescription", locale)
    .replace("{room}", room.name || "");
  const dueDate = new Date().toISOString().slice(0, 10);

  await supabase.from("tasks").insert({
    property_id: room.property_id,
    booking_id: bookingId,
    description,
    type: "cleaning",
    priority: "medium",
    status: "pending",
    due_date: dueDate,
  });
}

export async function checkOutGuest(bookingId: string, locale: Locale = "en") {
  await updateBookingStatus(bookingId, "checked-out");
  // Failure here must NOT roll back the check-out — the booking transition is
  // the user-visible action. We log and move on.
  try {
    await ensureCheckoutCleaningTask(bookingId, locale);
  } catch (err) {
    console.error("[checkOutGuest] auto cleaning task failed:", err);
  }
  revalidatePath("/manager");
}

export async function cancelBooking(bookingId: string) {
  await updateBookingStatus(bookingId, "cancelled");
  revalidatePath("/manager");
}

export async function toggleTask(taskId: string, currentStatus: string) {
  const newStatus = currentStatus === "done" ? "pending" : "done";
  await updateTaskStatus(taskId, newStatus);
  revalidatePath("/manager");
}
