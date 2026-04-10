import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPropertyId } from "@/lib/supabase/get-property-id";

export async function GET() {
  const supabase = createAdminClient();
  const propertyId = await getPropertyId();
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("property_id", propertyId)
    .order("due_date", { ascending: true, nullsFirst: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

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
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const supabase = createAdminClient();
  const propertyId = await getPropertyId();

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      property_id: propertyId,
      description: body.description,
      type: body.type || null,
      assignee: body.assignee || null,
      due_date: body.due_date || null,
      priority: body.priority || "medium",
      status: body.status || "pending",
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest) {
  const body = await request.json();
  const { id, ...updates } = body;
  const supabase = createAdminClient();

  const { error } = await supabase.from("tasks").update(updates).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const supabase = createAdminClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
