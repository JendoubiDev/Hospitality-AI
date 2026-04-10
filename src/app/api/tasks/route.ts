import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createTaskSchema, updateTaskSchema } from "@/lib/validations";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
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
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const body = await request.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const { data: prop } = await supabase.from("properties").select("id").limit(1).single();
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      property_id: prop?.id,
      ...parsed.data,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest) {
  const body = await request.json();
  const { id, ...updates } = body;
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const { error } = await supabase.from("tasks").update(updates).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
