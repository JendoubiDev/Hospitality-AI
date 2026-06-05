import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = SupabaseClient<any, any, any>;

export async function hasRetainedData(admin: Admin, propertyIds: string[]): Promise<boolean> {
  if (propertyIds.length === 0) return false;

  const comp = await admin.from("compliance_submissions").select("id").in("property_id", propertyIds).limit(1);
  if ((comp.data ?? []).length > 0) return true;

  const roomIds = await roomIdsForProperties(admin, propertyIds);
  if (roomIds.length === 0) return false;
  const { data: bookings } = await admin.from("bookings").select("id").in("room_id", roomIds);
  const bookingIds = (bookings ?? []).map((b: { id: string }) => b.id);
  if (bookingIds.length === 0) return false;

  for (const table of ["payments", "booking_guests"]) {
    const r = await admin.from(table).select("id").in("booking_id", bookingIds).limit(1);
    if ((r.data ?? []).length > 0) return true;
  }
  const agr = await admin.from("rental_agreements").select("id").in("booking_id", bookingIds).eq("status", "accepted").limit(1);
  if ((agr.data ?? []).length > 0) return true;
  return false;
}

async function roomIdsForProperties(admin: Admin, propertyIds: string[]): Promise<string[]> {
  const { data } = await admin.from("rooms").select("id").in("property_id", propertyIds);
  return (data ?? []).map((r: { id: string }) => r.id);
}

/**
 * True when the owner's properties have ANY booking. `bookings.room_id`
 * references rooms with RESTRICT (no cascade), so a property with bookings
 * cannot be hard-deleted — those accounts must take the archive path (Branch B).
 */
async function hasAnyBooking(admin: Admin, propertyIds: string[]): Promise<boolean> {
  if (propertyIds.length === 0) return false;
  const roomIds = await roomIdsForProperties(admin, propertyIds);
  if (roomIds.length === 0) return false;
  const { data } = await admin.from("bookings").select("id").in("room_id", roomIds).limit(1);
  return (data ?? []).length > 0;
}

async function cancelStripeForCustomer(stripe: Stripe | null, customerId: string | undefined): Promise<void> {
  if (!stripe || !customerId) return;
  try {
    const subs = await stripe.subscriptions.list({ customer: customerId, status: "active", limit: 100 });
    for (const sub of subs.data) {
      await stripe.subscriptions.cancel(sub.id);
    }
  } catch (err) {
    console.error("[deleteAccount] Stripe cancellation failed (continuing):", err);
  }
}

export interface DeleteAccountResult {
  branch: "A" | "B";
  propertyCount: number;
}

export async function deleteAccount(
  admin: Admin,
  stripe: Stripe | null,
  { userId, email }: { userId: string; email: string },
): Promise<DeleteAccountResult> {
  const { data: propsData } = await admin.from("properties").select("id, settings").eq("owner_user_id", userId);
  const properties = (propsData ?? []) as Array<{ id: string; settings: Record<string, unknown> | null }>;
  const propertyIds = properties.map((p) => p.id);

  let collaboratorAuthIds: string[] = [];
  if (propertyIds.length > 0) {
    const { data: members } = await admin
      .from("team_members").select("auth_user_id").in("property_id", propertyIds).not("auth_user_id", "is", null);
    collaboratorAuthIds = (members ?? [])
      .map((m: { auth_user_id: string | null }) => m.auth_user_id)
      .filter((x): x is string => !!x);
  }

  const customerId = properties
    .map((p) => (p.settings as { stripe_customer_id?: string } | null)?.stripe_customer_id)
    .find((c): c is string => !!c);
  await cancelStripeForCustomer(stripe, customerId);

  // Branch B (archive + keep) whenever the account has retained legal data OR
  // any booking at all — hard-delete (Branch A) is reserved for empty accounts
  // so the properties→rooms cascade can never hit the bookings.room_id RESTRICT
  // FK and half-delete the account.
  const retained = (await hasRetainedData(admin, propertyIds)) || (await hasAnyBooking(admin, propertyIds));
  const branch: "A" | "B" = retained ? "B" : "A";

  // Every mutating step checks its error and THROWS before any auth user is
  // deleted — the owner (deleted last) must survive a partial failure so the
  // operation is retryable rather than leaving an orphaned, locked-out account.
  if (branch === "A") {
    if (propertyIds.length > 0) {
      const { error } = await admin.from("properties").delete().eq("owner_user_id", userId);
      if (error) throw new Error(`[deleteAccount] property delete failed: ${error.message}`);
    }
  } else {
    for (const p of properties) {
      const settings = { ...(p.settings ?? {}) } as Record<string, unknown>;
      delete settings.hostPhone;
      delete settings.emergencyContact;
      const { error } = await admin.from("properties")
        .update({ archived_at: new Date().toISOString(), settings, stripe_connect_account_id: null })
        .eq("id", p.id);
      if (error) throw new Error(`[deleteAccount] property archive failed: ${error.message}`);
    }
  }

  // Audit is best-effort — a failed audit write must not block the erasure.
  await admin.from("audit_logs").insert({
    action: "account.delete",
    user_id: userId,
    resource_type: "account",
    resource_id: userId,
    metadata: { branch, property_count: propertyIds.length, email_domain: email.split("@")[1] ?? null },
  });

  // Collaborators best-effort (an already-removed user erroring must not wedge
  // a retry); the owner is the final, must-succeed step.
  for (const id of collaboratorAuthIds) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.error("[deleteAccount] collaborator delete failed (continuing):", id, error.message);
  }
  const { error: ownerErr } = await admin.auth.admin.deleteUser(userId);
  if (ownerErr) throw new Error(`[deleteAccount] owner delete failed: ${ownerErr.message}`);

  return { branch, propertyCount: propertyIds.length };
}
