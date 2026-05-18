import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId, getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { createTaskSchema, updateTaskSchema } from "@/lib/validations";
import { requireFeature } from "@/lib/plans/server";
import { dbErrorResponse } from "@/lib/api-error";
import { notifyTaskAssigned } from "@/lib/push/notify-host";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    // Multi-property aware: aggregate every task across every property the
    // host owns; optional ?property_id= narrows. Admin client for the same
    // RLS reason as the rest of the manager surfaces (single-property scope
    // through get_my_property_ids() would drop the second property's rows).
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) return NextResponse.json([]);
    const filterId = request.nextUrl.searchParams.get("property_id");
    if (filterId && !ownedIds.includes(filterId)) {
      return NextResponse.json([]);
    }
    const targetIds = filterId && ownedIds.includes(filterId) ? [filterId] : ownedIds;
    const admin = createAdminClient();

    const { data, error } = await admin
      .from("tasks")
      .select("*, properties(id, name)")
      .in("property_id", targetIds)
      .order("due_date", { ascending: true, nullsFirst: false });

    if (error) return dbErrorResponse(error, "tasks");

    // Sort: overdue non-done first, then by priority, then by due_date
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    const todayStr = new Date().toISOString().split("T")[0];

    const sorted = (data || []).sort((a, b) => {
      const aOverdue = a.due_date && a.due_date < todayStr && a.status !== "done" ? 0 : 1;
      const bOverdue = b.due_date && b.due_date < todayStr && b.status !== "done" ? 0 : 1;
      if (aOverdue !== bOverdue) return aOverdue - bOverdue;

      const aDone = a.status === "done" ? 1 : 0;
      const bDone = b.status === "done" ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;

      const aPri = priorityOrder[a.priority as keyof typeof priorityOrder] ?? 1;
      const bPri = priorityOrder[b.priority as keyof typeof priorityOrder] ?? 1;
      if (aPri !== bPri) return aPri - bPri;

      return (a.due_date || "").localeCompare(b.due_date || "");
    });

    return NextResponse.json(sorted);
  } catch (err) {
    console.error("[api/tasks GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    const { supabase } = auth;

    const gate = await requireFeature("task_management");
    if (gate) return gate;

    const body = await request.json();
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    // Multi-property: honour an explicit property_id from the form picker
    // when the caller owns it; otherwise default to the cookie-active
    // property so single-property hosts behave exactly as before.
    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ error: "No properties for this user" }, { status: 403 });
    }
    const requestedPropertyId = (parsed.data as { property_id?: string }).property_id;
    let targetPropertyId: string;
    if (requestedPropertyId) {
      if (!ownedIds.includes(requestedPropertyId)) {
        return NextResponse.json({ error: "Target property not found or not yours" }, { status: 403 });
      }
      targetPropertyId = requestedPropertyId;
    } else {
      const activePropertyId = await getPropertyId().catch(() => null);
      targetPropertyId = activePropertyId && ownedIds.includes(activePropertyId)
        ? activePropertyId
        : ownedIds[0];
    }

    // Strip property_id from the spread so we control the column explicitly.
    const taskFields = { ...parsed.data } as Record<string, unknown>;
    delete taskFields.property_id;

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        property_id: targetPropertyId,
        ...taskFields,
      })
      .select()
      .single();

    if (error) return dbErrorResponse(error, "tasks");

    // Fire-and-forget push to the collaborator if the task is assigned to a
    // team member. assignee is currently a NAME string (legacy schema) so we
    // look it up against team_members for this property. Owners don't appear
    // in team_members for their own properties, so a unique-name match within
    // the property is the assignee; ambiguous matches (rare) are skipped to
    // avoid notifying the wrong person. Schema-proper assignee_user_id would
    // be a cleaner future refactor.
    if (data?.assignee && typeof data.assignee === "string" && data.assignee.trim()) {
      try {
        const admin = createAdminClient();
        const { data: members } = await admin
          .from("team_members")
          .select("auth_user_id")
          .eq("property_id", targetPropertyId)
          .eq("name", data.assignee)
          .eq("active", true)
          .not("auth_user_id", "is", null);
        if (members && members.length === 1 && members[0].auth_user_id) {
          const { data: prop } = await admin
            .from("properties")
            .select("name")
            .eq("id", targetPropertyId)
            .single();
          notifyTaskAssigned(members[0].auth_user_id as string, {
            description: (data.description as string) || "",
            propertyName: (prop?.name as string) || "",
            taskId: data.id as string,
            dueDate: (data.due_date as string) || null,
            priority: (data.priority as string) || null,
          });
        }
      } catch (pushErr) {
        // Push must never block task creation
        console.error("[tasks POST push]", pushErr);
      }
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/tasks POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = updateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const { id, ...updates } = parsed.data;

    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const gate = await requireFeature("task_management");
    if (gate) return gate;

    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    const admin = createAdminClient();
    const { error } = await admin
      .from("tasks")
      .update(updates)
      .eq("id", id)
      .in("property_id", ownedIds);
    if (error) return dbErrorResponse(error, "tasks");
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/tasks PATCH]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const gate = await requireFeature("task_management");
    if (gate) return gate;

    const ownedIds = await getOwnedPropertyIds(auth.user.id);
    if (ownedIds.length === 0) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    const admin = createAdminClient();
    const { error } = await admin
      .from("tasks")
      .delete()
      .eq("id", id)
      .in("property_id", ownedIds);
    if (error) return dbErrorResponse(error, "tasks");
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[api/tasks DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
