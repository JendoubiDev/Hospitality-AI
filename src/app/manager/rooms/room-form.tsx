"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createRoom, updateRoom } from "@/lib/actions/rooms";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AMENITIES } from "@/lib/amenities";
import { PhotoUpload } from "@/components/ui/photo-upload";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import { Building2 } from "lucide-react";

type RoomData = {
  id?: string;
  name?: string;
  type?: string;
  price?: number;
  max_guests?: number;
  size_sqm?: number | null;
  amenities?: string[];
  photos?: string[];
  description?: string | null;
  emoji?: string | null;
  property_id?: string;
  // Tiered pricing (Model C, optional)
  base_guests?: number | null;
  extra_adult_fee?: number | null;
  child_fee?: number | null;
  child_free_under_age?: number | null;
};

export default function RoomForm({ room, onSuccess }: { room?: RoomData; onSuccess?: () => void }) {
  const router = useRouter();
  const { t } = useI18n();
  const { has, propertyId: activePropertyId } = usePlan();
  const isEdit = !!room?.id;
  const isMulti = has("multi_property");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [roomType, setRoomType] = useState(room?.type || "Double");
  const [photos, setPhotos] = useState<string[]>(room?.photos || []);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(room?.amenities || []);
  const [propertyOptions, setPropertyOptions] = useState<Array<{ id: string; name: string }>>([]);
  // For new rooms in multi-property: an explicit picker. Default to the
  // active-cookie property (the most recent context the host was viewing)
  // but the user is free to retarget another property without changing the
  // global active state.
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(activePropertyId);

  useEffect(() => {
    if (!isMulti) return;
    fetch("/api/properties")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setPropertyOptions(data);
      })
      .catch(() => {});
  }, [isMulti]);

  // Keep the picker in sync with the active property after PlanProvider
  // hydrates (it fires async after first render).
  useEffect(() => {
    if (!selectedPropertyId && activePropertyId) setSelectedPropertyId(activePropertyId);
  }, [activePropertyId, selectedPropertyId]);

  const showPropertyPicker = isMulti && !isEdit && propertyOptions.length > 1;
  const editingPropertyName = isEdit
    ? propertyOptions.find((p) => p.id === room?.property_id)?.name
    : propertyOptions.find((p) => p.id === selectedPropertyId)?.name;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    formData.set("type", roomType);
    if (!isEdit && selectedPropertyId) {
      formData.set("property_id", selectedPropertyId);
    }

    const result = isEdit
      ? await updateRoom(room!.id!, formData)
      : await createRoom(formData);

    if (result?.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    setLoading(false);
    toast.success(isEdit ? t("rooms.toastUpdated") : t("rooms.toastCreated"));
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/manager/rooms");
      router.refresh();
    }
  };

  return (
    <Card className={cn(onSuccess && "border-0 shadow-none")}>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {showPropertyPicker ? (
            <div className="flex flex-col gap-1.5 px-3 py-3 rounded-lg border border-primary/20 bg-primary/5">
              <Label htmlFor="room-target-property" className="flex items-center gap-2 text-sm">
                <Building2 size={14} className="text-primary" />
                {t("rooms.targetProperty")}
              </Label>
              <Select value={selectedPropertyId} onValueChange={setSelectedPropertyId}>
                <SelectTrigger id="room-target-property">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {propertyOptions.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{t("rooms.targetPropertyHelp")}</p>
            </div>
          ) : isMulti && editingPropertyName ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-primary/20 bg-primary/5 text-sm">
              <Building2 size={14} className="text-primary shrink-0" />
              <span className="text-foreground">
                {isEdit
                  ? `${t("rooms.editingIn")} `
                  : `${t("rooms.addingTo")} `}
                <span className="font-semibold">{editingPropertyName}</span>
              </span>
            </div>
          ) : null}

          {/* Photos */}
          <div>
            <Label className="mb-2 block">{t("rooms.formPhotos")}</Label>
            <PhotoUpload photos={photos} onPhotosChange={setPhotos} roomId={room?.id} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">{t("rooms.formName")}</Label>
            <Input
              id="name"
              name="name"
              defaultValue={room?.name}
              placeholder={t("rooms.formNamePlaceholder")}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>{t("rooms.formType")}</Label>
              <Select value={roomType} onValueChange={setRoomType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Double">Double</SelectItem>
                  <SelectItem value="Twin">Twin</SelectItem>
                  <SelectItem value="Single">Single</SelectItem>
                  <SelectItem value="Family">Family</SelectItem>
                  <SelectItem value="Suite">Suite</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="price">{t("rooms.formPrice")}</Label>
              <Input
                id="price"
                name="price"
                type="number"
                min="1"
                step="0.01"
                defaultValue={room?.price}
                placeholder="89"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="max_guests">{t("rooms.formMaxGuests")}</Label>
              <Input
                id="max_guests"
                name="max_guests"
                type="number"
                min="1"
                max="10"
                defaultValue={room?.max_guests || 2}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="size_sqm">{t("rooms.formSize")}</Label>
              <Input
                id="size_sqm"
                name="size_sqm"
                type="number"
                min="1"
                defaultValue={room?.size_sqm ?? ""}
                placeholder="28"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>{t("rooms.formAmenities")}</Label>
            <input type="hidden" name="amenities" value={selectedAmenities.join(", ")} />
            <div className="flex flex-wrap gap-2">
              {AMENITIES.map((amenity) => {
                const isChecked = selectedAmenities.includes(amenity.name);
                const Icon = amenity.icon;
                return (
                  <button
                    key={amenity.name}
                    type="button"
                    onClick={() => {
                      setSelectedAmenities(isChecked
                        ? selectedAmenities.filter(a => a !== amenity.name)
                        : [...selectedAmenities, amenity.name]
                      );
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium border-2 transition-all min-h-[44px]",
                      isChecked
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:border-primary/30"
                    )}
                  >
                    <Icon size={15} />
                    {amenity.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">{t("rooms.formDescription")}</Label>
            <Textarea
              id="description"
              name="description"
              defaultValue={room?.description ?? ""}
              placeholder={t("rooms.formDescriptionPlaceholder")}
              rows={5}
              className="rounded-xl"
            />
          </div>

          {/* Tiered pricing — optional. Hosts who want a flat rate
              can leave all four fields empty. */}
          <div className="border-t border-border pt-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("rooms.tieredPricing.title")}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t("rooms.tieredPricing.subtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="base_guests">{t("rooms.tieredPricing.baseGuests")}</Label>
                <Input
                  id="base_guests"
                  name="base_guests"
                  type="number"
                  min="1"
                  max="50"
                  defaultValue={room?.base_guests ?? ""}
                  placeholder="2"
                />
                <p className="text-xs text-muted-foreground">
                  {t("rooms.tieredPricing.baseGuestsHint")}
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="extra_adult_fee">{t("rooms.tieredPricing.extraAdultFee")}</Label>
                <Input
                  id="extra_adult_fee"
                  name="extra_adult_fee"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={room?.extra_adult_fee ?? ""}
                  placeholder="25"
                />
                <p className="text-xs text-muted-foreground">
                  {t("rooms.tieredPricing.extraAdultFeeHint")}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="child_fee">{t("rooms.tieredPricing.childFee")}</Label>
                <Input
                  id="child_fee"
                  name="child_fee"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={room?.child_fee ?? ""}
                  placeholder="15"
                />
                <p className="text-xs text-muted-foreground">
                  {t("rooms.tieredPricing.childFeeHint")}
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="child_free_under_age">
                  {t("rooms.tieredPricing.childFreeUnderAge")}
                </Label>
                <Input
                  id="child_free_under_age"
                  name="child_free_under_age"
                  type="number"
                  min="0"
                  max="18"
                  defaultValue={room?.child_free_under_age ?? ""}
                  placeholder="3"
                />
                <p className="text-xs text-muted-foreground">
                  {t("rooms.tieredPricing.childFreeUnderAgeHint")}
                </p>
              </div>
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t("alert.error")}</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onSuccess ? onSuccess() : router.back()}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? t("common.saving") : isEdit ? t("rooms.updateButton") : t("rooms.createButton")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
