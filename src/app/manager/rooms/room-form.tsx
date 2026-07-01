"use client";

import { useState, useEffect, useMemo, useRef } from "react";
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
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { DEFAULT_UNIT_KIND } from "@/lib/i18n/unit-lexicon";
import type { PropertyType, UnitKind } from "@/lib/supabase/types";
import { usePlan } from "@/lib/plans/context";
import { Building2 } from "lucide-react";
import { useDirtyForm } from "@/lib/hooks/use-dirty-form";
import { StickySaveBar } from "@/components/manager/StickySaveBar";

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
  weekend_price?: number | null;
  weekend_days?: number[] | null;
  access_info?: { code?: string | null; instructions?: string | null } | null;
  unit_kind?: UnitKind;
  bedrooms?: number | null;
  bathrooms?: number | null;
};

export default function RoomForm({ room, onSuccess }: { room?: RoomData; onSuccess?: () => void }) {
  const router = useRouter();
  const { t } = useI18n();
  const { tu } = useUnitLexicon();
  const { has, propertyId: activePropertyId } = usePlan();
  const isEdit = !!room?.id;
  const isMulti = has("multi_property");
  const formRef = useRef<HTMLFormElement>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Controlled field state (was uncontrolled defaultValue)
  const [name, setName] = useState(room?.name ?? "");
  const [price, setPrice] = useState(room?.price?.toString() ?? "");
  const [maxGuests, setMaxGuests] = useState((room?.max_guests ?? 2).toString());
  const [sizeSqm, setSizeSqm] = useState(room?.size_sqm?.toString() ?? "");
  const [description, setDescription] = useState(room?.description ?? "");
  const [baseGuests, setBaseGuests] = useState(room?.base_guests?.toString() ?? "");
  const [extraAdultFee, setExtraAdultFee] = useState(room?.extra_adult_fee?.toString() ?? "");
  const [childFee, setChildFee] = useState(room?.child_fee?.toString() ?? "");
  const [childFreeUnderAge, setChildFreeUnderAge] = useState(room?.child_free_under_age?.toString() ?? "");
  const [weekendPrice, setWeekendPrice] = useState(room?.weekend_price?.toString() ?? "");
  const [accessCode, setAccessCode] = useState(room?.access_info?.code ?? "");
  const [accessInstructions, setAccessInstructions] = useState(room?.access_info?.instructions ?? "");

  // Already-controlled state
  const [roomType, setRoomType] = useState(room?.type || "Double");
  const [photos, setPhotos] = useState<string[]>(room?.photos || []);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(room?.amenities || []);
  const [weekendEnabled, setWeekendEnabled] = useState(room?.weekend_price != null);
  const [weekendDays, setWeekendDays] = useState<number[]>(room?.weekend_days || [5, 6]);
  const [unitKind, setUnitKind] = useState<UnitKind>(room?.unit_kind ?? "room");
  const [bedrooms, setBedrooms] = useState(room?.bedrooms?.toString() ?? "1");
  const [bathrooms, setBathrooms] = useState(room?.bathrooms?.toString() ?? "1");
  const [propertyOptions, setPropertyOptions] = useState<Array<{ id: string; name: string; property_type?: string }>>([]);
  const [pickedPropertyId, setPickedPropertyId] = useState<string>("");
  const effectiveTargetId = pickedPropertyId || activePropertyId;

  // Dirty-form tracking
  const [formBaseline, setFormBaseline] = useState("");

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        name,
        price,
        maxGuests,
        sizeSqm,
        description,
        baseGuests,
        extraAdultFee,
        childFee,
        childFreeUnderAge,
        weekendPrice,
        roomType,
        photos,
        selectedAmenities,
        weekendEnabled,
        weekendDays,
        pickedPropertyId,
        accessCode,
        accessInstructions,
        unitKind,
        bedrooms,
        bathrooms,
      }),
    [
      name, price, maxGuests, sizeSqm, description, baseGuests,
      extraAdultFee, childFee, childFreeUnderAge, weekendPrice,
      roomType, photos, selectedAmenities, weekendEnabled, weekendDays, pickedPropertyId,
      accessCode, accessInstructions, unitKind, bedrooms, bathrooms,
    ],
  );

  // Capture baseline once on mount. For new rooms, we re-capture after the
  // property-type default is applied (the fetch is async, so the unitKind
  // state may change shortly after mount). We track whether we've applied
  // the kind default via a ref so the re-baseline only happens once.
  const kindDefaultApplied = useRef(false);

  useEffect(() => {
    setFormBaseline(currentSnapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isDirty = useDirtyForm(currentSnapshot, formBaseline);

  // Fetch properties unconditionally so we can read property_type for all hosts,
  // not only multi-property hosts. The endpoint returns [] for non-multi plans
  // (the feature gate returns 403) — that's fine; we just won't auto-default kind.
  useEffect(() => {
    fetch("/api/properties")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setPropertyOptions(data);
      })
      .catch(() => {});
  }, []);

  // Default unit_kind for NEW rooms from the target property's type.
  // Runs after propertyOptions loads. Only fires for new rooms (!isEdit).
  // kindDefaultApplied ref gates to a single run.
  // We patch ONLY unitKind into the existing baseline (instead of replacing
  // the whole snapshot) so that any field edits the user made before the
  // async fetch resolved are preserved as dirty.
  useEffect(() => {
    if (isEdit || !effectiveTargetId || propertyOptions.length === 0) return;
    if (kindDefaultApplied.current) return;
    kindDefaultApplied.current = true;
    const target = propertyOptions.find((p) => p.id === effectiveTargetId);
    if (target?.property_type) {
      const nextKind = DEFAULT_UNIT_KIND[target.property_type as PropertyType];
      setUnitKind(nextKind);
      // Patch only the unitKind field so user edits in other fields remain dirty.
      setFormBaseline((prev) => {
        if (!prev) return prev;
        try {
          return JSON.stringify({ ...JSON.parse(prev), unitKind: nextKind });
        } catch {
          return prev;
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, effectiveTargetId, propertyOptions]);

  const showPropertyPicker = isMulti && !isEdit && propertyOptions.length > 1;
  const editingPropertyName = isEdit
    ? propertyOptions.find((p) => p.id === room?.property_id)?.name
    : propertyOptions.find((p) => p.id === effectiveTargetId)?.name;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    formData.set("unit_kind", unitKind);
    if (unitKind === "unit") {
      formData.set("type", "Entire place");
      formData.set("bedrooms", bedrooms);
      formData.set("bathrooms", bathrooms);
    } else {
      formData.set("type", roomType);
      formData.delete("bedrooms");
      formData.delete("bathrooms");
    }
    formData.set("weekend_enabled", weekendEnabled ? "1" : "0");
    formData.set("weekend_days", weekendDays.join(","));
    if (!isEdit && effectiveTargetId) {
      formData.set("property_id", effectiveTargetId);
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
    // Re-baseline so isDirty flips to false after a successful save
    setFormBaseline(currentSnapshot);
    toast.success(isEdit ? tu("rooms.toastUpdated") : tu("rooms.toastCreated"));
    if (onSuccess) {
      onSuccess();
    } else {
      router.push("/manager/rooms");
      router.refresh();
    }
  };

  const handleCancel = () => {
    if (isDirty && !window.confirm(t("common.unsavedDiscard"))) return;
    if (onSuccess) {
      onSuccess();
    } else {
      router.back();
    }
  };

  return (
    <Card className={cn(onSuccess && "border-0 shadow-none")}>
      <CardContent>
        <form id="room-form-el" ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          {showPropertyPicker ? (
            <div className="flex flex-col gap-1.5 px-3 py-3 rounded-lg border border-primary/20 bg-primary/5">
              <Label htmlFor="room-target-property" className="flex items-center gap-2 text-sm">
                <Building2 size={14} className="text-primary" />
                {t("rooms.targetProperty")}
              </Label>
              <Select value={effectiveTargetId} onValueChange={setPickedPropertyId}>
                <SelectTrigger id="room-target-property">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {propertyOptions.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{tu("rooms.targetPropertyHelp")}</p>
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

          {/* Unit kind selector */}
          <div className="flex flex-col gap-1.5">
            <Label>{t("rooms.unitKind.label")}</Label>
            <Select value={unitKind} onValueChange={(v) => setUnitKind(v as UnitKind)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="room">{t("rooms.unitKind.room")}</SelectItem>
                <SelectItem value="unit">{t("rooms.unitKind.unit")}</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{t("rooms.unitKind.hint")}</p>
          </div>

          {/* Photos */}
          <div>
            <Label className="mb-2 block">{t("rooms.formPhotos")}</Label>
            <PhotoUpload photos={photos} onPhotosChange={setPhotos} roomId={room?.id} />
            {/* Carries the current photo array (order + membership) into the
                form submit. /api/upload only ever appends on upload, so without
                this the reorder and removals done here are never persisted. */}
            <input type="hidden" name="photos" value={JSON.stringify(photos)} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">{t("rooms.formName")}</Label>
            <Input
              id="name"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("rooms.formNamePlaceholder")}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {unitKind === "room" ? (
              <div className="flex flex-col gap-1.5">
                <Label>{t("rooms.formType")}</Label>
                <Select value={roomType} onValueChange={setRoomType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Double">{t("rooms.typeDouble")}</SelectItem>
                    <SelectItem value="Twin">{t("rooms.typeTwin")}</SelectItem>
                    <SelectItem value="Single">{t("rooms.typeSingle")}</SelectItem>
                    <SelectItem value="Family">{t("rooms.typeFamily")}</SelectItem>
                    <SelectItem value="Suite">{t("rooms.typeSuite")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="bedrooms">{t("rooms.formBedrooms")}</Label>
                <Input
                  id="bedrooms"
                  name="bedrooms"
                  type="number"
                  min="1"
                  max="50"
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="price">{t("rooms.formPrice")}</Label>
              <Input
                id="price"
                name="price"
                type="number"
                min="1"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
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
                value={maxGuests}
                onChange={(e) => setMaxGuests(e.target.value)}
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
                value={sizeSqm}
                onChange={(e) => setSizeSqm(e.target.value)}
                placeholder="28"
              />
            </div>
            {unitKind === "unit" && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="bathrooms">{t("rooms.formBathrooms")}</Label>
                <Input
                  id="bathrooms"
                  name="bathrooms"
                  type="number"
                  min="0"
                  max="20"
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                />
              </div>
            )}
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
              value={description}
              onChange={(e) => setDescription(e.target.value)}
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
                  value={baseGuests}
                  onChange={(e) => setBaseGuests(e.target.value)}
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
                  value={extraAdultFee}
                  onChange={(e) => setExtraAdultFee(e.target.value)}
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
                  value={childFee}
                  onChange={(e) => setChildFee(e.target.value)}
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
                  value={childFreeUnderAge}
                  onChange={(e) => setChildFreeUnderAge(e.target.value)}
                  placeholder="3"
                />
                <p className="text-xs text-muted-foreground">
                  {t("rooms.tieredPricing.childFreeUnderAgeHint")}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("rooms.weekend.title")}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t("rooms.weekend.subtitle")}
              </p>
            </div>

            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={weekendEnabled}
                onChange={(e) => setWeekendEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              {t("rooms.weekend.enable")}
            </label>

            {weekendEnabled && (
              <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="weekend_price">{t("rooms.weekend.price")}</Label>
                  <Input
                    id="weekend_price"
                    name="weekend_price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={weekendPrice}
                    onChange={(e) => setWeekendPrice(e.target.value)}
                    placeholder="120"
                    required={weekendEnabled}
                  />
                </div>
                <input type="hidden" name="weekend_days" value={weekendDays.join(",")} />
                <div className="space-y-1.5">
                  <Label>{t("rooms.weekend.days")}</Label>
                  <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5, 6, 0].map((day) => {
                      const active = weekendDays.includes(day);
                      const labels = [
                        t("rooms.weekend.day.sun"),
                        t("rooms.weekend.day.mon"),
                        t("rooms.weekend.day.tue"),
                        t("rooms.weekend.day.wed"),
                        t("rooms.weekend.day.thu"),
                        t("rooms.weekend.day.fri"),
                        t("rooms.weekend.day.sat"),
                      ];
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            setWeekendDays(active
                              ? weekendDays.filter((d) => d !== day)
                              : [...weekendDays, day].sort((a, b) => a - b)
                            );
                          }}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-xs font-medium",
                            active
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border text-muted-foreground"
                          )}
                        >
                          {labels[day]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Per-room access override */}
          <div className="space-y-3 border-t border-border pt-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">{t("room.access.title")}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">{t("room.access.hint")}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="access_code">{t("room.access.codeLabel")}</Label>
              <Input
                id="access_code"
                name="access_code"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder="••••"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="access_instructions">{t("room.access.instructionsLabel")}</Label>
              <Textarea
                id="access_instructions"
                name="access_instructions"
                value={accessInstructions}
                onChange={(e) => setAccessInstructions(e.target.value)}
                rows={3}
                className="rounded-xl"
              />
              <p className="text-xs text-muted-foreground">{t("room.access.instructionsHint")}</p>
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t("alert.error")}</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="pt-2">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleCancel}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </form>

        <StickySaveBar
          visible={isDirty}
          saving={loading}
          onSave={() => formRef.current?.requestSubmit()}
        />
      </CardContent>
    </Card>
  );
}
