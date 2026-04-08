"use server";

import { updateBookingStatus } from "@/lib/data/bookings";
import { updateTaskStatus } from "@/lib/data/tasks";
import { revalidatePath } from "next/cache";

export async function checkInGuest(bookingId: string) {
  await updateBookingStatus(bookingId, "checked-in");
  revalidatePath("/manager");
}

export async function checkOutGuest(bookingId: string) {
  await updateBookingStatus(bookingId, "checked-out");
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
