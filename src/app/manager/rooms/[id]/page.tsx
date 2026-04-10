"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import RoomForm from "../room-form";
import { deleteRoom } from "@/lib/actions/rooms";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ArrowLeft, Trash2 } from "lucide-react";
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

  if (loading) return <div className="p-4 text-center text-muted-foreground py-20">Loading...</div>;
  if (!room) return <div className="p-4 text-center text-muted-foreground py-20">Room not found</div>;

  return (
    <div className="p-4 lg:p-0 space-y-4 max-w-xl">
      <Button variant="ghost" onClick={() => router.push("/manager/rooms")} className="text-primary px-0">
        <ArrowLeft size={16} /> {t("editRoom.backToRooms")}
      </Button>

      <h2 className="text-lg font-bold text-foreground">{t("editRoom.title")}</h2>

      <RoomForm room={room} />

      <Separator />

      {/* Danger zone */}
      <div className="flex items-center justify-between py-2">
        <div>
          <div className="text-sm font-medium text-foreground">{t("editRoom.deleteRoom")}</div>
          <div className="text-sm text-muted-foreground">{t("editRoom.deleteDesc")}</div>
        </div>
        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/5" onClick={() => setDeleteDialogOpen(true)}>
          <Trash2 size={14} /> {t("common.delete")}
        </Button>
      </div>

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
