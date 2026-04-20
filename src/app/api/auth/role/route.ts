import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ role: null }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: member } = await admin
      .from("team_members")
      .select("id, role, name")
      .eq("auth_user_id", user.id)
      .eq("active", true)
      .single();

    if (member) {
      return NextResponse.json({
        role: member.role,
        name: member.name,
        email: user.email,
        teamMemberId: member.id,
      });
    }

    // Not found in team_members — treat as property owner / manager
    const fullName = (user.user_metadata?.full_name as string | undefined) || "Manager";
    return NextResponse.json({
      role: "manager",
      name: fullName,
      email: user.email,
      teamMemberId: null,
    });
  } catch {
    return NextResponse.json({ role: null }, { status: 500 });
  }
}
