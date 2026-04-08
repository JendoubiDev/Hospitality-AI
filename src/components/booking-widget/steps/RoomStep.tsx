"use client";

import { useEffect, useState } from "react";
import { useBookingStore } from "../store";
import { ROOMS as FALLBACK_ROOMS, type Room } from "../data";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

function formatDate(d: Date | null): string {
  if (!d) return "---";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function RoomCard({
  room,
  nights,
  isSelected,
  onSelect,
}: {
  room: Room;
  nights: number;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const total = room.pricePerNight * nights;

  return (
    <Card
      className={cn(
        "cursor-pointer transition-all border-2",
        isSelected
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/30"
      )}
      onClick={onSelect}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{room.emoji}</span>
            <div>
              <div className="font-semibold text-foreground">{room.name}</div>
              <Badge variant="secondary" className="mt-1">
                {room.type}
              </Badge>
            </div>
          </div>
          {isSelected && (
            <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path
                  d="M3 7l3 3 5-5"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          )}
        </div>

        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
          {room.description}
        </p>

        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
          <span>{room.sizeSqm}m&sup2;</span>
          <span>&middot;</span>
          <span>Max {room.maxGuests} guests</span>
        </div>

        <div className="flex flex-wrap gap-1.5 mb-3">
          {room.amenities.map((a) => (
            <Badge key={a} variant="secondary" className="text-[11px]">
              {a}
            </Badge>
          ))}
        </div>

        <Separator className="mb-3" />

        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-lg font-bold text-foreground">
              &euro;{room.pricePerNight}
            </span>
            <span className="text-sm text-muted-foreground">/night</span>
          </div>
          <div className="text-sm font-semibold text-foreground">
            Total &euro;{total}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function RoomStep() {
  const { checkIn, checkOut, nights, selectedRoom, selectRoom, next } =
    useBookingStore();
  const [rooms, setRooms] = useState<Room[]>(FALLBACK_ROOMS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!checkIn || !checkOut) return;
    const ci = checkIn.toISOString().split("T")[0];
    const co = checkOut.toISOString().split("T")[0];
    fetch(`/api/rooms?checkIn=${ci}&checkOut=${co}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setRooms(
            data.map((r: Record<string, unknown>) => ({
              id: r.id as string,
              name: r.name as string,
              emoji: (r.emoji as string) || "🏠",
              type: r.type as string,
              pricePerNight: Number(r.price),
              maxGuests: r.max_guests as number,
              sizeSqm: r.size_sqm as number,
              amenities: r.amenities as string[],
              description: (r.description as string) || "",
            }))
          );
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [checkIn, checkOut]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-1">
          Choose your room
        </h2>

        {/* Date summary */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-5">
          <span>{formatDate(checkIn)}</span>
          <span>&rarr;</span>
          <span>{formatDate(checkOut)}</span>
          <span>&middot;</span>
          <span>
            {nights} night{nights !== 1 ? "s" : ""}
          </span>
        </div>

        {loading && rooms === FALLBACK_ROOMS && (
          <div className="text-center text-muted-foreground py-8 text-sm">Loading rooms...</div>
        )}

        <div className="space-y-3">
          {rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              nights={nights}
              isSelected={selectedRoom?.id === room.id}
              onSelect={() => selectRoom(room)}
            />
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <Button
          disabled={!selectedRoom}
          onClick={next}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          {selectedRoom
            ? `Continue with ${selectedRoom.name} \u00B7 \u20AC${selectedRoom.pricePerNight * nights}`
            : "Select a room"}
        </Button>
      </div>
    </div>
  );
}
