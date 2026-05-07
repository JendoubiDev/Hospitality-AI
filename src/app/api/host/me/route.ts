import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureHostHandle } from "@/lib/host-handle/generate";

// Returns the current user's host_profiles row. Lazily creates one if
// missing — covers existing accounts that pre-date the host_profiles
// migration (the backfill in mig 060 handles most, but safety net for
// edge cases).
export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("host_profiles")
    .select("handle")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (existing?.handle) {
    return NextResponse.json({ handle: existing.handle });
  }

  // Lazy-create. Look up first owned property for a sensible base handle.
  const { data: firstProperty } = await admin
    .from("properties")
    .select("name")
    .eq("owner_user_id", auth.user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const handle = await ensureHostHandle(auth.user.id, {
    email: auth.user.email || "",
    propertyName: firstProperty?.name || undefined,
  });
  return NextResponse.json({ handle });
}
