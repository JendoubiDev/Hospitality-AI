import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { sendPushToUser } from "@/lib/push/server";

export async function POST() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { user } = auth;

    const result = await sendPushToUser(user.id, {
      title: "Bedly",
      body: "Push notifications are working — you'll see this when something happens at your property.",
      url: "/manager/home",
      tag: "bedly-test",
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[api/push/test POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
