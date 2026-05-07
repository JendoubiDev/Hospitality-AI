import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { validateHandle } from "@/lib/host-handle/generate";

// Live availability check used by the manager-side "Edit handle" dialog.
// Authenticated only — anonymous enumeration of taken handles offers no
// value and is the only realistic abuse vector. Rate-limited per IP for
// extra safety against scripted probing.

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const rl = await rateLimit(`handle-check:${ip}`, 30, 60_000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const handle = (request.nextUrl.searchParams.get("handle") || "").trim().toLowerCase();
  if (!handle) {
    return NextResponse.json({ available: false, reason: "missing" }, { status: 400 });
  }

  const validation = validateHandle(handle);
  if (!validation.valid) {
    return NextResponse.json({ available: false, reason: validation.reason });
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("host_profiles")
    .select("user_id")
    .eq("handle", handle)
    .maybeSingle();

  // Available if no existing row, or the existing row belongs to the caller
  // (so the dialog doesn't tell the host "your own current handle is taken").
  if (!existing) return NextResponse.json({ available: true });
  if (existing.user_id === auth.user.id) return NextResponse.json({ available: true, mine: true });
  return NextResponse.json({ available: false, reason: "taken" });
}
