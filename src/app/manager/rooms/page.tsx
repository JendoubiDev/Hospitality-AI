import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { RoomToggle } from "./room-toggle";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Plus, BedDouble } from "lucide-react";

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
        <Button asChild size="sm">
          <Link href="/manager/rooms/new"><Plus size={16} className="inline -mt-0.5" /> Add Room</Link>
        </Button>
      </div>

      {(!rooms || rooms.length === 0) ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <BedDouble size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground">No rooms yet</h3>
            <p className="text-sm text-muted-foreground max-w-xs">
              Create your first room to start accepting bookings.
            </p>
            <Button asChild size="sm" className="mt-2">
              <Link href="/manager/rooms/new"><Plus size={16} className="inline -mt-0.5" /> Add Room</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
      <div className="space-y-3 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-4 lg:space-y-0">
        {rooms.map((room) => (
          <Card key={room.id} className="overflow-hidden">
            {(room.photos as string[])?.length > 0 ? (
              <div className="h-36 overflow-hidden">
                <img src={(room.photos as string[])[0]} alt={room.name} className="w-full h-full object-cover" />
              </div>
            ) : null}
            <CardContent className="p-4">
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
                    &euro;{room.price}
                    <span className="text-xs font-normal text-muted-foreground">
                      /night
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {(room.amenities as string[])?.map((a: string) => (
                      <Badge key={a} variant="secondary" className="text-[11px]">
                        {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
              <Separator className="my-3" />
              <Button variant="link" asChild className="p-0 h-auto text-xs">
                <Link href={`/manager/rooms/${room.id}`}>
                  Edit Room &rarr;
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
      )}
    </div>
  );
}
