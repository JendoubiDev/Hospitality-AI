"use client";

import { useState, useEffect } from "react";
import { usePlan } from "@/lib/plans/context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";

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
  const { t } = useI18n();
  const { canAdd } = usePlan();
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
    <div className="p-4 lg:p-0 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">{t("rooms.title")}</h2>
        <Button size="sm" onClick={() => setDialogOpen(true)} disabled={!canAdd(rooms.length)}>
          <Plus size={16} /> {t("rooms.addRoom")}
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}><CardContent className="p-5 space-y-3"><Skeleton className="h-40 w-full rounded-lg" /><Skeleton className="h-5 w-32" /><Skeleton className="h-4 w-48" /><Skeleton className="h-4 w-20" /></CardContent></Card>
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <BedDouble size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground">No rooms yet</h3>
            <p className="text-base text-muted-foreground max-w-xs">
              Create your first room to start accepting bookings.
            </p>
            <Button size="sm" className="mt-2" onClick={() => setDialogOpen(true)}>
              <Plus size={16} /> {t("rooms.addRoom")}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-4 lg:space-y-0">
          {rooms.map((room) => (
            <Card key={room.id} className={cn("overflow-hidden flex flex-col", !room.active && "opacity-60")}>
              {/* Photo with fixed aspect ratio */}
              <div className="h-36 overflow-hidden bg-muted">
                {room.photos?.length > 0 ? (
                  <img src={room.photos[0]} alt={room.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <BedDouble size={32} className="text-muted-foreground/30" />
                  </div>
                )}
              </div>

              <CardContent className="p-5 flex-1 flex flex-col">
                {/* Header: name + toggle with label */}
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-card-foreground truncate">{room.name}</div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!room.active && <Badge variant="secondary" className="text-sm">Inactive</Badge>}
                    <RoomToggle id={room.id} active={room.active} />
                  </div>
                </div>

                {/* Details */}
                <div className="text-sm text-muted-foreground mt-1">
                  {room.type} · {room.size_sqm ? `${room.size_sqm}m²` : "—"} · Max {room.max_guests} guests
                </div>
                <div className="text-lg font-bold text-primary mt-1">
                  &euro;{room.price}
                  <span className="text-xs font-normal text-muted-foreground">/{t("rooms.night")}</span>
                </div>

                {/* Amenities: max 4 + overflow count */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {room.amenities?.slice(0, 4).map((a: string) => (
                    <Badge key={a} variant="secondary" className="text-sm">{a}</Badge>
                  ))}
                  {room.amenities?.length > 4 && (
                    <Badge variant="secondary" className="text-sm">+{room.amenities.length - 4}</Badge>
                  )}
                </div>

                {/* Edit button */}
                <div className="mt-auto pt-3">
                  <Button variant="outline" size="sm" asChild className="w-full">
                    <Link href={`/manager/rooms/${room.id}`}>Edit Room</Link>
                  </Button>
                </div>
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
          <RoomForm onSuccess={() => { setDialogOpen(false); toast.success("Room created"); fetchRooms(); }} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
