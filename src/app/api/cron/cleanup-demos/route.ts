import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Vercel Cron calls this endpoint on schedule
// Configured in vercel.json: every day at 3:00 AM UTC

export async function GET(request: NextRequest) {
  // Verify the request is from Vercel Cron
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(); // 24 hours ago

  // 1. Find demo users (email ends with @bedly.demo, created > 24h ago)
  const { data: users } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  const demoUsers = (users?.users || []).filter(
    (u) => u.email?.endsWith("@bedly.demo") && u.created_at < cutoff
  );

  let deleted = 0;

  for (const user of demoUsers) {
    // 2. Find property owned by this demo user
    // Check both owner_user_id column and legacy JSONB settings
    const { data: properties } = await supabase
      .from("properties")
      .select("id")
      .or(`owner_user_id.eq.${user.id},settings->owner_user_id.eq.${user.id}`);

    for (const property of properties || []) {
      try {
        const { data: rooms } = await supabase
          .from("rooms")
          .select("id")
          .eq("property_id", property.id);

        const roomIds = (rooms || []).map((r) => r.id);

        // Collect guest_ids before deleting bookings
        let guestIds: string[] = [];
        if (roomIds.length > 0) {
          const { data: bookings } = await supabase
            .from("bookings")
            .select("guest_id")
            .in("room_id", roomIds);
          guestIds = [...new Set((bookings || []).map((b) => b.guest_id).filter(Boolean))];
          await supabase.from("bookings").delete().in("room_id", roomIds);
        }

        // Delete orphaned guests
        if (guestIds.length > 0) {
          await supabase.from("guests").delete().in("id", guestIds);
        }

        await supabase.from("tasks").delete().eq("property_id", property.id);
        await supabase.from("extras").delete().eq("property_id", property.id);
        await supabase.from("messages").delete().eq("property_id", property.id);
        await supabase.from("rooms").delete().eq("property_id", property.id);
        await supabase.from("team_members").delete().eq("property_id", property.id);
        await supabase.from("properties").delete().eq("id", property.id);
      } catch (err) {
        console.error(`[cleanup-demos] Failed to clean property ${property.id}:`, err);
        // Continue with next property instead of stopping all cleanup
      }
    }

    // 4. Delete auth user
    await supabase.auth.admin.deleteUser(user.id);
    deleted++;
  }

  return NextResponse.json({
    success: true,
    deleted,
    checked: demoUsers.length,
    cutoff,
  });
}
