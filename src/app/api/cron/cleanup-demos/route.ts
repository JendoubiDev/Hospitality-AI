import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCronAuth } from "@/lib/cron-auth";

// Vercel Cron calls this endpoint on schedule
// Configured in vercel.json: every day at 3:00 AM UTC

export async function GET(request: NextRequest) {
  const cronAuthError = requireCronAuth(request);
  if (cronAuthError) return cronAuthError;

  const supabase = createAdminClient();
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  // Persistent demo properties (e.g. sales walkthroughs) that must never be
  // wiped by the nightly job. Set DEMO_PERSISTENT_PROPERTY_IDS=uuid1,uuid2
  // in the environment to protect them.
  const persistentIds = (process.env.DEMO_PERSISTENT_PROPERTY_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  // Find demo properties by is_demo flag (migration 043). This is safer than
  // email-suffix matching: a typo or forwarding rule ending in @bedly.demo
  // would previously have wiped a real customer's data.
  let demoQuery = supabase
    .from("properties")
    .select("id, owner_user_id")
    .eq("is_demo", true)
    .lt("created_at", cutoff);

  if (persistentIds.length > 0) {
    demoQuery = demoQuery.not("id", "in", `(${persistentIds.join(",")})`);
  }

  const { data: demoProperties } = await demoQuery;

  let deleted = 0;
  const deletedOwnerIds = new Set<string>();

  for (const property of demoProperties || []) {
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

      if (guestIds.length > 0) {
        await supabase.from("guests").delete().in("id", guestIds);
      }

      await supabase.from("tasks").delete().eq("property_id", property.id);
      await supabase.from("extras").delete().eq("property_id", property.id);
      await supabase.from("messages").delete().eq("property_id", property.id);
      await supabase.from("rooms").delete().eq("property_id", property.id);
      await supabase.from("team_members").delete().eq("property_id", property.id);
      await supabase.from("properties").delete().eq("id", property.id);

      if (property.owner_user_id) {
        deletedOwnerIds.add(property.owner_user_id as string);
      }
    } catch (err) {
      console.error(`[cleanup-demos] Failed to clean property ${property.id}:`, err);
    }
  }

  // Delete auth users whose demo properties are all gone.
  for (const userId of deletedOwnerIds) {
    const { data: remaining } = await supabase
      .from("properties")
      .select("id")
      .eq("owner_user_id", userId)
      .limit(1);
    if (!remaining?.length) {
      await supabase.auth.admin.deleteUser(userId);
      deleted++;
    }
  }

  return NextResponse.json({
    success: true,
    deleted,
    checked: (demoProperties ?? []).length,
    cutoff,
  });
}
