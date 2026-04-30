import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { DEFAULT_PREFERENCES, type NotificationPreferences } from "@/lib/notifications/preferences";
import { dbErrorResponse } from "@/lib/api-error";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    const { data: { user } } = await supabase.auth.getUser();
    const prefs = (user?.user_metadata?.notification_preferences as NotificationPreferences) || DEFAULT_PREFERENCES;

    return NextResponse.json(prefs);
  } catch (err) {
    console.error("[api/notification-preferences GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    const preferences: NotificationPreferences = await req.json();

    const { error } = await supabase.auth.updateUser({
      data: { notification_preferences: preferences },
    });

    if (error) return dbErrorResponse(error, "notification-preferences");

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/notification-preferences PUT]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
