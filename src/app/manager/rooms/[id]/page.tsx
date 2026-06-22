"use client";

import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import RoomForm from "../room-form";
import { deleteRoom } from "@/lib/actions/rooms";
import { ChannelSync } from "@/components/manager/ChannelSync";
import dynamic from "next/dynamic";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";


import { Skeleton } from "@/components/ui/skeleton";
import { getAmenityIcon } from "@/lib/amenities";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { ChevronRight, Trash2, BedDouble, Users, Maximize, Copy } from "lucide-react";
import { PhotoCarousel } from "@/components/manager/PhotoCarousel";
import Link from "next/link";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { usePlan } from "@/lib/plans/context";
import { useScope } from "@/lib/scope/context";
import { formatMoney } from "@/lib/currency";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// P-H5: lazy-load the AI seasonal-pricing modal — pulls AI SDK deps and is
// opened by a minority of sessions. ssr:false keeps it out of the initial chunk.
const SeasonalPricing = dynamic(
  () => import("@/components/manager/SeasonalPricing").then((m) => m.SeasonalPricing),
  { ssr: false }
);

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
  property_id: string;
};

type PropertyOption = { id: string; name: string };

export default function EditRoomPage() {
  const { t } = useI18n();
  const { tu } = useUnitLexicon();
  const { has, propertyId: activePropertyId } = usePlan();
  const { currencyFor } = useScope();
  const params = useParams();
  const router = useRouter();
  const [room, setRoom] = useState<RoomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false);
  const [duplicateTarget, setDuplicateTarget] = useState<string>("");
  const [duplicating, setDuplicating] = useState(false);

  const isMulti = has("multi_property");
  // Only render the duplicate flow when the host actually has somewhere to
  // copy to. Otherwise it's noise.
  const otherProperties = properties.filter((p) => p.id !== activePropertyId);
  const canDuplicate = isMulti && otherProperties.length >= 1;

  useEffect(() => {
    fetch(`/api/rooms?all=true`)
      .then((r) => r.json())
      .then((data) => {
        const found = data.find((r: RoomData) => r.id === params.id);
        setRoom(found || null);
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    if (!isMulti) return;
    fetch("/api/properties")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setProperties(data);
      })
      .catch(() => {});
  }, [isMulti]);

  const handleDuplicate = async () => {
    if (!room || !duplicateTarget) return;
    setDuplicating(true);
    try {
      const res = await fetch(`/api/rooms/${room.id}/duplicate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_property_id: duplicateTarget }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed");
        return;
      }
      toast.success(tu("rooms.duplicate.success"));
      setDuplicateDialogOpen(false);
      setDuplicateTarget("");
    } finally {
      setDuplicating(false);
    }
  };

  const handleDelete = async () => {
    if (!room) return;
    setDeleting(true);
    const result = await deleteRoom(room.id);
    if (result?.error) {
      toast.error(result.error);
      setDeleting(false);
      return;
    }
    toast.success(tu("rooms.deleted"));
    router.push("/manager/rooms");
  };

  if (loading) {
    return (
      <div className="p-2 lg:p-0 space-y-4">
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
      <div className="p-2 lg:p-0 space-y-4">
        <nav className="flex items-center gap-1 text-sm" aria-label="Breadcrumb">
          <Link href="/manager/rooms" className="text-muted-foreground hover:text-foreground transition-colors">
            {tu("rooms.title")}
          </Link>
          <ChevronRight size={14} className="text-muted-foreground" />
          <span className="font-medium text-foreground">{t("common.notFound")}</span>
        </nav>
        <Card>
          <CardContent className="py-12 text-center">
            <BedDouble size={40} className="mx-auto text-muted-foreground mb-3" />
            <h3 className="font-semibold text-foreground text-sm">{tu("rooms.notFound")}</h3>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-2 lg:p-0 space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-sm" aria-label="Breadcrumb">
        <Link href="/manager/rooms" className="text-muted-foreground hover:text-foreground transition-colors">
          {tu("rooms.title")}
        </Link>
        <ChevronRight size={14} className="text-muted-foreground" />
        <span className="font-medium text-foreground">{room.name}</span>
      </nav>

      {/* Title + Status */}
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-semibold text-foreground">{room.name}</h2>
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
            <PhotoCarousel photos={room.photos || []} alt={room.name} height="h-48" />
            <CardContent className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm text-muted-foreground">{room.type}</div>
                  <div className="text-xl font-bold text-foreground">{room.name}</div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold text-primary">{formatMoney(room.price, currencyFor(room.property_id))}</div>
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

          <p className="text-xs text-muted-foreground text-center">{t("rooms.livePreview")}</p>
        </div>

        {/* Right: Edit form */}
        <div className="lg:col-span-3 space-y-6">
          <RoomForm room={room} />

          {/* Seasonal Pricing */}
          <Card>
            <CardContent className="space-y-4 pt-5">
              <SeasonalPricing roomId={params.id as string} currency={room ? currencyFor(room.property_id) : "EUR"} />
            </CardContent>
          </Card>

          {/* Channel Sync */}
          <Card>
            <CardContent className="space-y-4">
              <h3 className="font-semibold text-foreground text-sm">{t("rooms.channelSync")}</h3>
              <Separator />
              <ChannelSync roomId={params.id as string} />
            </CardContent>
          </Card>

          {/* Duplicate to another property — multi-property hosts only */}
          {canDuplicate && (
            <Card>
              <CardContent className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-foreground">{t("rooms.duplicate.button")}</div>
                  <div className="text-xs text-muted-foreground">{tu("rooms.duplicate.dialogBody")}</div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setDuplicateDialogOpen(true)}>
                  <Copy size={14} /> {t("rooms.duplicate.button")}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Danger zone */}
          <Card className="border-destructive/20">
            <CardContent className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-foreground">{tu("editRoom.deleteRoom")}</div>
                <div className="text-xs text-muted-foreground">{t("editRoom.deleteDesc")}</div>
              </div>
              <Button variant="outline" size="sm" className="text-destructive border-destructive/30 hover:bg-destructive/5" onClick={() => setDeleteDialogOpen(true)}>
                <Trash2 size={14} /> {t("common.delete")}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Duplicate dialog */}
      {canDuplicate && (
        <ResponsiveDialog open={duplicateDialogOpen} onOpenChange={setDuplicateDialogOpen}>
          <ResponsiveDialogContent>
            <ResponsiveDialogHeader>
              <ResponsiveDialogTitle>{tu("rooms.duplicate.dialogTitle")}</ResponsiveDialogTitle>
              <ResponsiveDialogDescription>{tu("rooms.duplicate.dialogBody")}</ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <div className="py-2">
              <Select value={duplicateTarget} onValueChange={setDuplicateTarget}>
                <SelectTrigger>
                  <SelectValue placeholder={tu("rooms.duplicate.dialogTitle")} />
                </SelectTrigger>
                <SelectContent>
                  {otherProperties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ResponsiveDialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setDuplicateDialogOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button onClick={handleDuplicate} disabled={!duplicateTarget || duplicating}>
                {duplicating ? "..." : t("rooms.duplicate.button")}
              </Button>
            </ResponsiveDialogFooter>
          </ResponsiveDialogContent>
        </ResponsiveDialog>
      )}

      {/* Delete dialog */}
      <ResponsiveDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("rooms.deleteConfirmTitle").replace("{name}", room.name)}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {tu("rooms.deleteConfirmDesc")}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={handleDelete}>
              {deleting ? "..." : tu("editRoom.deleteConfirm")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
