import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";
import { notifySlack } from "@/lib/slack";

const waitlistSchema = z.object({
  email: z.string().email(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = waitlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Upsert to avoid duplicates
    await supabase
      .from("waitlist")
      .upsert({ email: parsed.data.email }, { onConflict: "email" });

    notifySlack(`Waitlist signup: ${parsed.data.email}`, "signup");

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/waitlist]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
