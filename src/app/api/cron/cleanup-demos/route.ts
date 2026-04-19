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
    const { data: properties } = await supabase
      .from("properties")
      .select("id")
      .contains("settings", { owner_user_id: user.id });

    for (const property of properties || []) {
      // H-16: First fetch the actual room IDs for this property, then delete
      // bookings using those room IDs. The previous code incorrectly passed
      // property.id into the room_id column, which never matched anything.
      const { data: rooms } = await supabase
        .from("rooms")
        .select("id")
        .eq("property_id", property.id);

      const roomIds = (rooms || []).map((r) => r.id);

      // 3. Delete all related data in dependency order
      if (roomIds.length > 0) {
        await supabase.from("bookings").delete().in("room_id", roomIds);
      }
      await supabase.from("tasks").delete().eq("property_id", property.id);
      await supabase.from("extras").delete().eq("property_id", property.id);
      await supabase.from("messages").delete().eq("property_id", property.id);
      await supabase.from("rooms").delete().eq("property_id", property.id);
      await supabase.from("team_members").delete().eq("property_id", property.id);
      await supabase.from("properties").delete().eq("id", property.id);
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
