"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RoomToggle } from "./room-toggle";
import RoomForm from "./room-form";
import { BedDouble, Plus } from "lucide-react";
import Link from "next/link";

type Room = {
  id: string;
  name: string;
  type: string;
  price: number;
  max_guests: number;
  size_sqm: number;
  amenities: string[];
  photos: string[];
  emoji: string;
  active: boolean;
  description: string | null;
};

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const fetchRooms = () => {
    fetch("/api/rooms?all=true")
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setRooms(data); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchRooms(); }, []);

  return (
    <div className="p-4 lg:p-0 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Rooms</h2>
        <Button size="sm" onClick={() => setDialogOpen(true)}>
          <Plus size={16} /> Add Room
        </Button>
      </div>

      {loading ? (
        <div className="text-center text-muted-foreground py-12 text-sm">Loading...</div>
      ) : rooms.length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <BedDouble size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground">No rooms yet</h3>
            <p className="text-sm text-muted-foreground max-w-xs">
              Create your first room to start accepting bookings.
            </p>
            <Button size="sm" className="mt-2" onClick={() => setDialogOpen(true)}>
              <Plus size={16} /> Add Room
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-4 lg:space-y-0">
          {rooms.map((room) => (
            <Card key={room.id} className="overflow-hidden">
              {room.photos?.length > 0 && (
                <div className="h-36 overflow-hidden">
                  <img src={room.photos[0]} alt={room.name} className="w-full h-full object-cover" />
                </div>
              )}
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-card-foreground">{room.name}</div>
                      <RoomToggle id={room.id} active={room.active} />
                    </div>
                    <div className="text-sm text-muted-foreground mt-0.5">
                      {room.type} · {room.size_sqm}m² · Max {room.max_guests} guests
                    </div>
                    <div className="text-lg font-bold text-primary mt-1">
                      &euro;{room.price}
                      <span className="text-xs font-normal text-muted-foreground">/night</span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {room.amenities?.map((a: string) => (
                        <Badge key={a} variant="secondary" className="text-xs">{a}</Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <Separator className="my-3" />
                <Button variant="link" asChild className="p-0 h-auto text-xs">
                  <Link href={`/manager/rooms/${room.id}`}>Edit Room &rarr;</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Room Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Room</DialogTitle>
          </DialogHeader>
          <RoomForm onSuccess={() => { setDialogOpen(false); fetchRooms(); }} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
