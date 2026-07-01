import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { sendTeamInviteEmail } from "@/lib/email/team-invite";
import { getPropertyId, getProperty } from "@/lib/supabase/get-property-id";
import { createTeamMemberSchema, updateTeamMemberSchema } from "@/lib/validations";
import { auditLog } from "@/lib/audit-log";
import { requireFeature } from "@/lib/plans/server";
import { dbErrorResponse } from "@/lib/api-error";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const supabase = createAdminClient();
    const propertyId = await getPropertyId();
    const { data, error } = await supabase
      .from("team_members")
      .select("id, property_id, name, email, phone, role, permissions, active, created_at")
      .eq("property_id", propertyId)
      .order("created_at", { ascending: true });

    if (error) return dbErrorResponse(error, "GET /api/team");
    return NextResponse.json(data || []);
  } catch (err) {
    console.error("[api/team GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireMfa: true, requireOwner: true }); // A-3: owners only
    if (auth.error) return auth.error;

    // Plan gate: team_management requires Pro+
    const gate = await requireFeature("team_management");
    if (gate) return gate;

    const body = await request.json();
    const parsed = createTeamMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { name, email, phone, role } = parsed.data;
    const supabase = createAdminClient();
    const propertyId = await getPropertyId();

    // Multi-property handling: if this email is already a team_member of
    // ANOTHER property the same owner manages (or, in principle, anywhere
    // in the system), reuse the existing auth account instead of trying
    // to createUser — which would fail with "email already registered"
    // and surface as a generic 500 to the host. Same person across
    // multiple properties is intentional.
    const { data: existingMembers } = await supabase
      .from("team_members")
      .select("auth_user_id, property_id")
      .eq("email", email)
      .not("auth_user_id", "is", null);

    if (existingMembers?.some((m) => m.property_id === propertyId)) {
      return NextResponse.json(
        { error: "A member with this email already exists for this property." },
        { status: 409 }
      );
    }

    let authUserId: string;
    let createdAuthUser = false;
    const reusableAuthUserId = existingMembers?.[0]?.auth_user_id ?? null;

    if (reusableAuthUserId) {
      authUserId = reusableAuthUserId;
    } else {
      // Create Supabase auth user. Auth is OTP-based (passwordless), so we
      // pre-confirm the email and skip password — sign-in goes through the
      // /login → /verify (6-digit code) flow.
      const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
        email,
        email_confirm: true,
      });

      if (authError) {
        console.error("[POST /api/team] createUser", authError.message);
        return NextResponse.json({ error: "Failed to create user account" }, { status: 500 });
      }
      authUserId = authUser.user.id;
      createdAuthUser = true;
    }

    // Create team member
    const { data: member, error: memberError } = await supabase
      .from("team_members")
      .insert({
        property_id: propertyId,
        name,
        email,
        phone: phone || null,
        role: role || "collaborator",
        permissions: role === "manager" ? ["tasks", "bookings", "rooms", "guests", "inbox", "stats", "settings"] : ["tasks"],
        auth_user_id: authUserId,
      })
      .select()
      .single();

    if (memberError) {
      // Only clean up the auth user if we created it ourselves on this
      // request — never delete a user that already has access to another
      // property managed elsewhere.
      if (createdAuthUser) {
        await supabase.auth.admin.deleteUser(authUserId);
      }
      return dbErrorResponse(memberError, "POST /api/team insert");
    }

    // Send invite email. Derive baseUrl from the incoming request so the
    // login link matches the host the manager invited from (staging.bedly.io
    // vs bedly.io vs preview deploys vs localhost) — env-var-free.
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    // Pass the inviting host's UI language so the collaborator receives the
    // invite in the same language the host uses. The language preference is
    // stored in user_metadata.locale when the host changes language in
    // Settings → Account (via supabase.auth.updateUser({ data: { locale } })).
    // Falls back to "en" inside sendTeamInviteEmail when absent.
    const hostLocale = (auth.user.user_metadata?.locale as string | undefined) ?? undefined;
    await sendTeamInviteEmail({
      name,
      email,
      role: role || "collaborator",
      propertyName: (await getProperty()).name,
      loginUrl: `${baseUrl}/login`,
      language: hostLocale,
    });

    auditLog({
      action: "team.invite",
      userId: auth.user.id,
      resourceId: member.id,
      resourceType: "team_member",
      metadata: { email, role: role || "collaborator" },
    });

    // Don't return password in API response — only sent via email
    return NextResponse.json({ ...member, invited: true });
  } catch (err) {
    console.error("[api/team POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireMfa: true, requireOwner: true }); // A-3: owners only
    if (auth.error) return auth.error;

    // Plan gate: team_management requires Pro+
    const gate = await requireFeature("team_management");
    if (gate) return gate;

    const body = await request.json();
    const parsed = updateTeamMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const { id, ...updates } = parsed.data;
    const supabase = createAdminClient();

    // H-03: Compound filter — only update members belonging to the caller's property
    const propertyId = await getPropertyId();
    const { error } = await supabase
      .from("team_members")
      .update(updates)
      .eq("id", id)
      .eq("property_id", propertyId);
    if (error) return dbErrorResponse(error, "PATCH /api/team");
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/team PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuth({ requireMfa: true, requireOwner: true }); // A-3: owners only
    if (auth.error) return auth.error;

    // Plan gate: team_management requires Pro+
    const gate = await requireFeature("team_management");
    if (gate) return gate;

    const id = request.nextUrl.searchParams.get("id");
    const permanent = request.nextUrl.searchParams.get("permanent");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const supabase = createAdminClient();

    // H-03: Verify the member belongs to the caller's property before any mutation
    const propertyId = await getPropertyId();
    const { data: member } = await supabase
      .from("team_members")
      .select("auth_user_id, property_id")
      .eq("id", id)
      .eq("property_id", propertyId)
      .single();

    if (!member) {
      return NextResponse.json({ error: "Team member not found or access denied" }, { status: 404 });
    }

    if (permanent === "true") {
      // Delete from team_members
      const { error } = await supabase.from("team_members").delete().eq("id", id).eq("property_id", propertyId);
      if (error) return dbErrorResponse(error, "DELETE /api/team permanent");

      // Delete auth user
      if (member?.auth_user_id) {
        await supabase.auth.admin.deleteUser(member.auth_user_id);
      }
    } else {
      // Soft delete (deactivate)
      const { error } = await supabase.from("team_members").update({ active: false }).eq("id", id).eq("property_id", propertyId);
      if (error) return dbErrorResponse(error, "DELETE /api/team deactivate");
    }

    auditLog({
      action: "team.remove",
      userId: auth.user.id,
      resourceId: id,
      resourceType: "team_member",
      metadata: { permanent: permanent === "true" },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/team DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
