import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { testAlloggiatiCredentials } from "@/lib/compliance/alloggiati-api";
import { z } from "zod";

const bodySchema = z.object({
  wsUser: z.string().min(1),
  wsPassword: z.string().min(1),
  wsKey: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "wsUser, wsPassword and wsKey are required" }, { status: 400 });
  }

  const { ok, error } = await testAlloggiatiCredentials(parsed.data.wsUser, parsed.data.wsPassword, parsed.data.wsKey);

  if (!ok) {
    return NextResponse.json({ error: error ?? "Authentication failed" }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
