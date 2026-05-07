import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { validateHandle } from "@/lib/host-handle/generate";

// Manager-side handle change. Validates regex + reserved + uniqueness on
// the server (defence in depth — the availability endpoint runs the same
// checks but lives a few hundred ms ahead of the actual write).
//
// Returns 409 on collision so the dialog can show a clear error even if
// the user raced past a stale "available" response.

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const rl = await rateLimit(`handle-update:${auth.user.id}:${ip}`, 5, 60_000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const handle = (body?.handle ?? "").toString().trim().toLowerCase();

  const validation = validateHandle(handle);
  if (!validation.valid) {
    return NextResponse.json({ error: "Invalid handle", reason: validation.reason }, { status: 400 });
  }

  const admin = createAdminClient();

  // Upsert the host_profiles row: insert if missing, update on user_id.
  // The unique constraint on `handle` handles the collision case via the
  // 23505 error code.
  const { data: current } = await admin
    .from("host_profiles")
    .select("user_id, handle")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (current?.handle === handle) {
    return NextResponse.json({ handle, unchanged: true });
  }

  if (current) {
    const { error: updateErr } = await admin
      .from("host_profiles")
      .update({ handle, updated_at: new Date().toISOString() })
      .eq("user_id", auth.user.id);
    if (updateErr) {
      if ((updateErr as { code?: string }).code === "23505") {
        return NextResponse.json({ error: "Handle taken" }, { status: 409 });
      }
      return NextResponse.json({ error: "Update failed" }, { status: 500 });
    }
  } else {
    const { error: insertErr } = await admin
      .from("host_profiles")
      .insert({ user_id: auth.user.id, handle });
    if (insertErr) {
      if ((insertErr as { code?: string }).code === "23505") {
        return NextResponse.json({ error: "Handle taken" }, { status: 409 });
      }
      return NextResponse.json({ error: "Insert failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ handle });
}
