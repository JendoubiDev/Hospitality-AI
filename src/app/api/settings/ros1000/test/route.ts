import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { testRos1000Credentials } from "@/lib/compliance/ros1000-api";
import { z } from "zod";

const bodySchema = z.object({
  wsUser: z.string().min(1),
  wsPassword: z.string().min(1),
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
    return NextResponse.json({ error: "wsUser and wsPassword are required" }, { status: 400 });
  }

  const { ok, error } = await testRos1000Credentials(parsed.data.wsUser, parsed.data.wsPassword);

  if (!ok) {
    return NextResponse.json({ error: error ?? "Authentication failed" }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
