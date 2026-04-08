import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import RoomForm from "../room-form";

export const dynamic = "force-dynamic";

export default async function EditRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: room } = await supabase
    .from("rooms")
    .select("*")
    .eq("id", id)
    .single();

  if (!room) notFound();

  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-bold text-foreground">Edit Room</h2>
      <RoomForm room={room} />
    </div>
  );
}
