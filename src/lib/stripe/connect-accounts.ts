import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Admin = SupabaseClient<Database>;
type Account = Database["public"]["Tables"]["stripe_connect_accounts"]["Row"];

export async function loadHostAccounts(admin: Admin, userId: string): Promise<Account[]> {
  const { data, error } = await admin
    .from("stripe_connect_accounts")
    .select("*")
    .eq("owner_user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export type OwnershipResult =
  | { ok: true; account: Account }
  | { ok: false; code: "not_found" | "forbidden" | "soft_deleted" };

export async function requireAccountOwnership(
  admin: Admin,
  accountId: string,
  userId: string
): Promise<OwnershipResult> {
  const { data, error } = await admin
    .from("stripe_connect_accounts")
    .select("*")
    .eq("id", accountId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return { ok: false, code: "not_found" };
  if (data.owner_user_id !== userId) return { ok: false, code: "forbidden" };
  if (data.deleted_at) return { ok: false, code: "soft_deleted" };
  return { ok: true, account: data };
}
