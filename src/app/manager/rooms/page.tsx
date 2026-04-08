import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { RoomToggle } from "./room-toggle";

export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const supabase = await createClient();
  const { data: rooms } = await supabase
    .from("rooms")
    .select("*")
    .order("price");

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Rooms</h2>
        <Link
          href="/manager/rooms/new"
          className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
        >
          + Add Room
        </Link>
      </div>

      <div className="space-y-3">
        {(rooms ?? []).map((room) => (
          <div
            key={room.id}
            className="rounded-2xl border border-border bg-card p-4"
          >
            <div className="flex items-start gap-3">
              <span className="text-3xl">{room.emoji || "🏠"}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-card-foreground">
                    {room.name}
                  </div>
                  <RoomToggle id={room.id} active={room.active} />
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {room.type} · {room.size_sqm}m² · Max {room.max_guests} guests
                </div>
                <div className="text-lg font-bold text-primary mt-1">
                  €{room.price}
                  <span className="text-xs font-normal text-muted-foreground">
                    /night
                  </span>
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {(room.amenities as string[])?.map((a: string) => (
                    <span
                      key={a}
                      className="text-[11px] font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-lg"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-border">
              <Link
                href={`/manager/rooms/${room.id}`}
                className="text-xs font-medium text-primary"
              >
                Edit Room →
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
