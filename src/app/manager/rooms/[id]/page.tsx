"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import RoomForm from "../room-form";
import { deleteRoom } from "@/lib/actions/rooms";
import { ChannelSync } from "@/components/manager/ChannelSync";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { getAmenityIcon } from "@/lib/amenities";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ChevronRight, Trash2, BedDouble, Users, Maximize } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

type RoomData = {
  id: string;
  name: string;
  type: string;
  price: number;
  max_guests: number;
  size_sqm: number | null;
  amenities: string[];
  photos: string[];
  description: string | null;
  emoji: string | null;
  active: boolean;
};

export default function EditRoomPage() {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const [room, setRoom] = useState<RoomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch(`/api/rooms?all=true`)
      .then((r) => r.json())
      .then((data) => {
        const found = data.find((r: RoomData) => r.id === params.id);
        setRoom(found || null);
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  const handleDelete = async () => {
    if (!room) return;
    setDeleting(true);
    toast.success("Room deleted");
    await deleteRoom(room.id);
  };

  if (loading) {
    return (
      <div className="p-4 lg:p-0 space-y-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-7 w-48" />
        <div className="lg:grid lg:grid-cols-5 lg:gap-8">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
          <div className="lg:col-span-3 space-y-4 mt-4 lg:mt-0">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="p-4 lg:p-0 space-y-4">
        <nav className="flex items-center gap-1 text-sm" aria-label="Breadcrumb">
          <Link href="/manager/rooms" className="text-muted-foreground hover:text-foreground transition-colors">
            {t("rooms.title")}
          </Link>
          <ChevronRight size={14} className="text-muted-foreground" />
          <span className="font-medium text-foreground">Not found</span>
        </nav>
        <Card>
          <CardContent className="py-12 text-center">
            <BedDouble size={40} className="mx-auto text-muted-foreground mb-3" />
            <h3 className="font-semibold text-foreground">Room not found</h3>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-0 space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-sm" aria-label="Breadcrumb">
        <Link href="/manager/rooms" className="text-muted-foreground hover:text-foreground transition-colors">
          {t("rooms.title")}
        </Link>
        <ChevronRight size={14} className="text-muted-foreground" />
        <span className="font-medium text-foreground">{room.name}</span>
      </nav>

      {/* Title + Status */}
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-bold text-foreground">{room.name}</h2>
        <Badge variant={room.active ? "success" : "secondary"}>
          {room.active ? t("rooms.active") : t("rooms.inactive")}
        </Badge>
      </div>

      {/* Two-column layout on desktop */}
      <div className="lg:grid lg:grid-cols-5 lg:gap-8">
        {/* Left: Preview card */}
        <div className="lg:col-span-2 space-y-4 mb-6 lg:mb-0">
          {/* Room preview card */}
          <Card className="overflow-hidden sticky top-24">
            {room.photos?.[0] ? (
              <div className="h-48 overflow-hidden">
                <img src={room.photos[0]} alt={room.name} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="h-48 bg-muted flex items-center justify-center">
                <BedDouble size={40} className="text-muted-foreground/30" />
              </div>
            )}
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm text-muted-foreground">{room.type}</div>
                  <div className="text-xl font-bold text-foreground">{room.name}</div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold text-primary">€{room.price}</div>
                  <div className="text-xs text-muted-foreground">/{t("rooms.night")}</div>
                </div>
              </div>

              <div className="flex gap-3 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Users size={14} />
                  <span>Max {room.max_guests}</span>
                </div>
                {room.size_sqm && (
                  <div className="flex items-center gap-1">
                    <Maximize size={14} />
                    <span>{room.size_sqm}m²</span>
                  </div>
                )}
              </div>

              {room.amenities?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {room.amenities.map((a) => {
                    const Icon = getAmenityIcon(a);
                    return (
                      <Badge key={a} variant="secondary" className="text-xs inline-flex items-center gap-1">
                        {Icon && <Icon size={12} />}
                        {a}
                      </Badge>
                    );
                  })}
                </div>
              )}

              {room.description && (
                <p className="text-sm text-muted-foreground leading-relaxed">{room.description}</p>
              )}
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground text-center">Live preview — updates when you save</p>
        </div>

        {/* Right: Edit form */}
        <div className="lg:col-span-3 space-y-6">
          <RoomForm room={room} />

          {/* Channel Sync */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <h3 className="font-semibold text-foreground">Channel Sync</h3>
              <ChannelSync roomId={params.id as string} />
            </CardContent>
          </Card>

          {/* Danger zone */}
          <Card className="border-destructive/20">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-foreground">{t("editRoom.deleteRoom")}</div>
                <div className="text-xs text-muted-foreground">{t("editRoom.deleteDesc")}</div>
              </div>
              <Button variant="outline" size="sm" className="text-destructive border-destructive/30 hover:bg-destructive/5" onClick={() => setDeleteDialogOpen(true)}>
                <Trash2 size={14} /> {t("common.delete")}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Delete dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {room.name}?</DialogTitle>
            <DialogDescription>
              This will permanently delete this room and remove it from your booking page. Any existing bookings for this room will not be affected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={handleDelete}>
              {deleting ? "..." : t("editRoom.deleteConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
