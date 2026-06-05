/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/hooks/useSession";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { PhotoUpload } from "@/components/ui/photo-upload";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Sparkles, Plus, Trash2, Lock } from "lucide-react";

import { cn } from "@/lib/utils";
import { AMENITIES } from "@/lib/amenities";
import type { PropertyType } from "@/lib/supabase/types";
import PropertyTypePicker, { DEFAULT_UNIT_KIND } from "@/components/setup/PropertyTypePicker";
import AddressAutocomplete from "@/components/setup/AddressAutocomplete";
import SetupShell from "@/components/setup/SetupShell";
import { PaymentsStep } from "@/components/setup/PaymentsStep";
import { submitSetup } from "@/lib/api/setup";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";

const INTRO_SEEN_KEY = "bedly:setup:intro-seen";
const DRAFT_KEY = "bedly:setup:draft";

type RoomData = {
  name: string;
  kind: "room" | "unit";
  type: string;          // room kind only
  bedrooms: string;      // unit kind only
  bathrooms: string;     // unit kind only
  price: string;
  maxGuests: string;
  sizeSqm: string;
  amenities: string;
  description: string;
  emoji: string;
  photos: string[];
};

type ExtraData = {
  name: string;
  price: string;
  unit: string;
  icon: string;
};

function emptyRoom(kind: "room" | "unit" = "room"): RoomData {
  return { name: "", kind, type: "Double", bedrooms: "1", bathrooms: "1", price: "", maxGuests: "2", sizeSqm: "", amenities: "", description: "", emoji: "🏠", photos: [] };
}

function emptyExtra(): ExtraData {
  return { name: "", price: "", unit: "night", icon: "🎁" };
}

async function aiGenerate(type: string, context: any): Promise<string> {
  try {
    const res = await fetch("/api/ai-generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, context }),
    });
    const data = await res.json();
    return data.result || "";
  } catch {
    return "";
  }
}

// Per-step narrative for the left column of the Airbnb-style shell.
// For step 2 the narrative branches on whether the user picked an entire
// unit or individual rooms — same chapter, different framing.
function narrativeKeysFor(step: number, isEntireUnit: boolean): {
  stepLabelKey: TranslationKey | null;
  titleKey: TranslationKey | null;
  descriptionKey: TranslationKey | null;
} {
  switch (step) {
    case 0:
      return { stepLabelKey: "setup.step1.label", titleKey: "setup.step1.title", descriptionKey: "setup.step1.description" };
    case 1:
      return { stepLabelKey: "setup.step2.label", titleKey: "setup.step2.title", descriptionKey: "setup.step2.description" };
    case 2:
      return isEntireUnit
        ? { stepLabelKey: "setup.step3.label", titleKey: "setup.step3.titleEntire", descriptionKey: "setup.step3.descriptionEntire" }
        : { stepLabelKey: "setup.step3.label", titleKey: "setup.step3.titleRooms", descriptionKey: "setup.step3.descriptionRooms" };
    case 3:
      return { stepLabelKey: "setup.step4.label", titleKey: "setup.step4.title", descriptionKey: "setup.step4.description" };
    case 4:
      return { stepLabelKey: "setup.step5.label", titleKey: "setup.step5.title", descriptionKey: "setup.step5.description" };
    case 5:
      // Step 6 — payments (T15). Property already exists at this point;
      // host either reuses an existing Stripe Connect account or runs a
      // fresh onboarding via the dialog inside PaymentsStep.
      return { stepLabelKey: "setup.step6.label", titleKey: "setup.step6.title", descriptionKey: "setup.step6.description" };
    default:
      return { stepLabelKey: null, titleKey: null, descriptionKey: null };
  }
}

export default function SetupPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [step, setStep] = useState(0);

  // Redirect first-time users to the intro overview (skippable).
  useEffect(() => {
    try {
      if (localStorage.getItem(INTRO_SEEN_KEY) !== "1") {
        router.replace("/setup/intro");
      }
    } catch {
      /* storage disabled — skip intro */
    }
  }, [router]);

  // Step 0 — type
  const [propertyType, setPropertyType] = useState<PropertyType | null>(null);

  // Step 1 — property
  const [propertyName, setPropertyName] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [description, setDescription] = useState("");
  const [emailLocked, setEmailLocked] = useState(false);
  const [hostPhone, setHostPhone] = useState("");

  const { user, loading: sessionLoading } = useSession();

  useEffect(() => {
    if (sessionLoading) return;
    if (user?.email) {
      const email = user.email;
      requestAnimationFrame(() => {
        setEmail(email);
        setEmailLocked(true);
      });
    } else {
      router.replace("/login?next=/setup");
    }
  }, [user?.email, sessionLoading, router]);

  // Step 2 — unified per-unit list. Each entry carries its own `kind`
  // ("room" | "unit"); the V2 payload discriminator is derived from the
  // list at submit time (see handleCreate).
  const [rooms, setRooms] = useState<RoomData[]>([emptyRoom()]);
  // Step 3 — extras
  const [extras, setExtras] = useState<ExtraData[]>([]);


  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  // T15: holds the propertyId returned by submitSetup so the Payments
  // step (5) can attach a Stripe Connect account to the freshly-created
  // property without re-fetching.
  const [createdPropertyId, setCreatedPropertyId] = useState<string | null>(null);

  // Drives the step-2 narrative framing (entire-unit vs rooms) based on the
  // property type's default kind — minimal change from the old branch.
  const typeDefaultsToUnit = propertyType != null && DEFAULT_UNIT_KIND[propertyType] === "unit";

  const updateRoom = (i: number, field: string, value: any) => {
    const updated = [...rooms];
    (updated[i] as any)[field] = value;
    setRooms(updated);
  };

  const updateExtra = (i: number, field: string, value: string) => {
    const updated = [...extras];
    (updated[i] as any)[field] = value;
    setExtras(updated);
  };

  const canProceed = () => {
    if (step === 0) return propertyType !== null;
    if (step === 1) return propertyName.trim().length > 0 && address.trim().length > 0 && email.includes("@") && /^[+\d][\d\s().-]{5,}$/.test(hostPhone);
    if (step === 2) {
      // Every kind needs a name + price. bedrooms/bathrooms carry defaults
      // ("1"/"1") so no extra validation is required for unit-kind entries.
      return rooms.some(r => r.name.trim() && r.price.trim());
    }
    return true;
  };

  const suggestExtras = async () => {
    setAiLoading("extras");
    const result = await aiGenerate("suggestExtras", {});
    try {
      const jsonMatch = result.match(/\[[\s\S]*\]/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : result);
      if (Array.isArray(parsed) && parsed.length > 0) {
        setExtras(parsed.map((e: any) => ({ name: e.name, price: String(e.price), unit: e.unit, icon: e.icon || "🎁" })));
      } else {
        setExtras(defaultExtras());
      }
    } catch {
      setExtras(defaultExtras());
    }
    setAiLoading(null);
  };

  function defaultExtras(): ExtraData[] {
    return [
      { name: t("setup.extras.defaultBreakfast"), price: "12", unit: "person/night", icon: "🥐" },
      { name: t("setup.extras.defaultParking"), price: "8", unit: "night", icon: "🅿️" },
      { name: t("setup.extras.defaultTransfer"), price: "35", unit: "one-way", icon: "🚕" },
    ];
  }

  const saveDraft = () => {
    const payload = {
      step,
      propertyType,
      propertyName,
      address,
      description,
      hostPhone,
      rooms,
      extras,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    } catch {
      // Safari private mode / quota-exceeded — silent; Save & exit still proceeds
    }
  };

  const handleCreate = async () => {
    if (!propertyType) return;
    setCreating(true);
    setCreateError(null);
    try {
      const basePayload = {
        propertyType,
        propertyName,
        address,
        description,
        hostPhone,
        extras: extras.filter(e => e.name.trim()).map(e => ({
          name: e.name,
          price: Number(e.price) || 0,
          unit: e.unit,
          icon: e.icon,
        })),
      };

      // V2 BRIDGE (temporary — Task 14 replaces the API with a flat `units`
      // array that carries kind/bedrooms/bathrooms natively).
      //   • EXACTLY ONE unit-kind entry  → V2 `entire_unit` shape.
      //   • anything else                → V2 `room_by_room` shape, all entries
      //     mapped as rooms (unit-kind entries get type "Entire place").
      // V2 has no bedrooms/bathrooms fields, so for now: a single entire-unit
      // loses its bathrooms count, and multi-unit setups lose bedrooms AND
      // bathrooms. Acceptable for the few days until Task 14 lands.
      const filled = rooms.filter(r => r.name.trim());
      const allUnits = filled.length > 0 && filled.every(r => r.kind === "unit");
      const singleUnit = filled.length === 1 && allUnits;

      const payload = singleUnit
        ? (() => {
            const u = filled[0];
            return {
              ...basePayload,
              bookingModel: "entire_unit" as const,
              unit: {
                name: u.name,
                maxGuests: Number(u.maxGuests) || 2,
                bedrooms: Number(u.bedrooms) || 1,
                sizeSqm: u.sizeSqm ? Number(u.sizeSqm) : undefined,
                // V2 entire_unit amenities is string[] — split the comma string.
                amenities: u.amenities.split(",").map(a => a.trim()).filter(Boolean),
                description: u.description,
                pricePerNight: Number(u.price) || 0,
                photos: u.photos,
              },
            };
          })()
        : {
            ...basePayload,
            bookingModel: "room_by_room" as const,
            rooms: filled.map(r => ({
              name: r.name,
              type: r.kind === "unit" ? "Entire place" : r.type,
              price: r.price,
              maxGuests: r.maxGuests,
              sizeSqm: r.sizeSqm,
              amenities: r.amenities,
              description: r.description,
              photos: r.photos,
            })),
          };

      const data = await submitSetup(payload);
      // Wipe the draft on successful submit so a future /setup visit starts clean.
      try { localStorage.removeItem(DRAFT_KEY); } catch {}
      try {
        sessionStorage.setItem("setupSuccessName", propertyName);
        sessionStorage.setItem("setupSuccessEmailSent", String(data.emailSent ?? true));
      } catch {}
      // T15: instead of routing straight to success, advance the wizard
      // to the Payments step. The property exists now, so PaymentsStep
      // can attach a Stripe Connect account to it. The success page is
      // reached from PaymentsStep's onComplete callback.
      setCreatedPropertyId(data.propertyId);
      setCreating(false);
      setStep(5);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : t("setup.createError"));
      setCreating(false);
    }
  };

  // Step 6 — Payments. Called by PaymentsStep when the host has either
  // attached an existing Stripe Connect account or finished onboarding
  // a fresh one. Routes to the success page like the old direct path.
  const handlePaymentsComplete = () => {
    if (!createdPropertyId) return;
    router.push(`/setup/success?propertyId=${encodeURIComponent(createdPropertyId)}`);
  };

  // ── Step bodies (right column content only — headers live in SetupShell's left column) ──

  const renderStep0 = () => (
    <div className="space-y-6">
      <PropertyTypePicker
        selectedType={propertyType}
        onChange={(typ) => {
          setPropertyType(typ);
          // Seed the first card's default kind from the chosen type, but only
          // when the host hasn't typed anything yet — don't clobber real input
          // when they go back and switch type.
          setRooms((prev) =>
            prev.length === 1 && !prev[0].name.trim()
              ? [emptyRoom(DEFAULT_UNIT_KIND[typ])]
              : prev,
          );
        }}
      />
      {showErrors && !propertyType && (
        <p className="text-sm text-destructive">{t("setup.typeRequired")}</p>
      )}
    </div>
  );

  const renderStep1 = () => (
    <Card>
      <CardContent className="p-4 space-y-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="prop-name">{t("setup.basics.propertyName")} <span className="text-destructive">*</span></Label>
          <Input id="prop-name" value={propertyName} onChange={e => setPropertyName(e.target.value)} placeholder={t("setup.basics.propertyNamePlaceholder")} className={cn(showErrors && !propertyName.trim() && "border-destructive")} />
          {showErrors && !propertyName.trim() && <p className="text-xs text-destructive">{t("setup.required")}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="address">{t("setup.basics.address")} <span className="text-destructive">*</span></Label>
          <AddressAutocomplete
            id="address"
            value={address}
            onChange={setAddress}
            placeholder={t("setup.basics.addressPlaceholder")}
            invalid={showErrors && !address.trim()}
          />
          {showErrors && !address.trim() && <p className="text-xs text-destructive">{t("setup.required")}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className="flex items-center gap-1.5">
            {t("setup.basics.email")}
            {emailLocked ? <Lock size={12} className="text-muted-foreground" /> : <span className="text-destructive">*</span>}
          </Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder={t("setup.basics.emailPlaceholder")}
            disabled={emailLocked}
            className={cn(
              showErrors && !email.includes("@") && "border-destructive",
              emailLocked && "bg-muted text-muted-foreground cursor-not-allowed"
            )}
          />
          <p className="text-xs text-muted-foreground">
            {emailLocked
              ? t("setup.basics.emailLockedHint")
              : t("setup.basics.emailHint")}
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="host-phone">
            {t("setup.basics.hostPhone")} <span className="text-destructive">*</span>
          </Label>
          <Input
            id="host-phone"
            type="tel"
            value={hostPhone}
            onChange={(e) => setHostPhone(e.target.value)}
            placeholder="+39 333 1234567"
            className={cn(showErrors && !/^[+\d][\d\s().-]{5,}$/.test(hostPhone) && "border-destructive")}
          />
          <p className="text-xs text-muted-foreground">
            {t("setup.basics.hostPhoneHint")}
          </p>
          {showErrors && !/^[+\d][\d\s().-]{5,}$/.test(hostPhone) && (
            <p className="text-xs text-destructive">{t("setup.required")}</p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="desc">{t("setup.basics.description")} <span className="text-muted-foreground font-normal">{t("setup.optional")}</span></Label>
          <Textarea id="desc" value={description} onChange={e => setDescription(e.target.value)} placeholder={t("setup.basics.descriptionPlaceholder")} rows={3} />
        </div>
      </CardContent>
    </Card>
  );

  const renderStep2Rooms = () => (
    <div className="space-y-6">
      {rooms.map((room, i) => (
        <Card key={i}>
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-foreground">{t("setup.room.title").replace("{n}", String(i + 1))}</h3>
              {rooms.length > 1 && (
                <Button variant="ghost" size="sm" className="text-destructive h-7" onClick={() => setRooms(rooms.filter((_, j) => j !== i))}>
                  <Trash2 size={14} />
                </Button>
              )}
            </div>

            {/* Per-unit kind selector — drives whether the rest of this card
                collects room fields (type) or unit fields (bedrooms/bathrooms). */}
            <div className="flex flex-col gap-1.5">
              <Label>{t("rooms.unitKind.label")}</Label>
              <Select value={room.kind} onValueChange={v => updateRoom(i, "kind", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="room">{t("rooms.unitKind.room")}</SelectItem>
                  <SelectItem value="unit">{t("rooms.unitKind.unit")}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{t("rooms.unitKind.hint")}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>{t("setup.room.name")} <span className="text-destructive">*</span></Label>
                <Input value={room.name} onChange={e => updateRoom(i, "name", e.target.value)} placeholder={t("setup.room.namePlaceholder")} className={cn(showErrors && !room.name.trim() && "border-destructive")} />
                {showErrors && !room.name.trim() && <p className="text-xs text-destructive">{t("setup.required")}</p>}
              </div>
              {room.kind === "unit" ? (
                <div className="flex flex-col gap-1.5">
                  <Label>{t("rooms.formBedrooms")} <span className="text-destructive">*</span></Label>
                  <Input type="number" min={1} max={50} value={room.bedrooms} onChange={e => updateRoom(i, "bedrooms", e.target.value)} placeholder="1" />
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <Label>{t("setup.room.type")} <span className="text-destructive">*</span></Label>
                  <Select value={room.type} onValueChange={v => updateRoom(i, "type", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Double">{t("setup.room.typeDouble")}</SelectItem>
                      <SelectItem value="Twin">{t("setup.room.typeTwin")}</SelectItem>
                      <SelectItem value="Single">{t("setup.room.typeSingle")}</SelectItem>
                      <SelectItem value="Family">{t("setup.room.typeFamily")}</SelectItem>
                      <SelectItem value="Suite">{t("setup.room.typeSuite")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Price / guests / size. For unit kind, bathrooms joins this row;
                we use a 2-col grid on mobile that becomes 4-col on sm so the
                four unit fields sit 2×2 then 1×4 without leaving holes. Room
                kind keeps the original 3-up layout. */}
            <div className={cn("grid gap-3", room.kind === "unit" ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3")}>
              <div className="flex flex-col gap-1.5">
                <Label>{t("setup.room.pricePerNight")} <span className="text-destructive">*</span></Label>
                <Input type="number" value={room.price} onChange={e => updateRoom(i, "price", e.target.value)} placeholder="89" className={cn(showErrors && !room.price.trim() && "border-destructive")} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{t("setup.room.maxGuests")} <span className="text-destructive">*</span></Label>
                <Input type="number" value={room.maxGuests} onChange={e => updateRoom(i, "maxGuests", e.target.value)} placeholder="2" />
              </div>
              {room.kind === "unit" && (
                <div className="flex flex-col gap-1.5">
                  <Label>{t("rooms.formBathrooms")}</Label>
                  <Input type="number" min={0} max={20} value={room.bathrooms} onChange={e => updateRoom(i, "bathrooms", e.target.value)} placeholder="1" />
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <Label>{t("setup.room.size")} <span className="text-muted-foreground font-normal">{t("setup.opt")}</span></Label>
                <Input type="number" value={room.sizeSqm} onChange={e => updateRoom(i, "sizeSqm", e.target.value)} placeholder="28" />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{t("setup.room.amenities")} <span className="text-muted-foreground font-normal">{t("setup.optional")}</span></Label>
              <div className="flex flex-wrap gap-2">
                {AMENITIES.map((amenity) => {
                  const selected = room.amenities.split(",").map(a => a.trim()).filter(Boolean);
                  const isChecked = selected.includes(amenity.name);
                  const Icon = amenity.icon;
                  return (
                    <button
                      key={amenity.name}
                      type="button"
                      onClick={() => {
                        const updated = isChecked
                          ? selected.filter(a => a !== amenity.name)
                          : [...selected, amenity.name];
                        updateRoom(i, "amenities", updated.join(", "));
                      }}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium border-2 transition-all min-h-[44px]",
                        isChecked
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-foreground hover:border-primary/30"
                      )}
                    >
                      <Icon size={15} />
                      {t(amenity.labelKey as Parameters<typeof t>[0])}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{t("setup.basics.description")} <span className="text-muted-foreground font-normal">{t("setup.optional")}</span></Label>
              <Textarea value={room.description} onChange={e => updateRoom(i, "description", e.target.value)} placeholder={t("setup.room.descriptionPlaceholder")} rows={2} />
            </div>

            <div>
              <Label className="mb-2 block">{t("setup.room.photos")} <span className="text-muted-foreground font-normal">{t("setup.optional")}</span></Label>
              <PhotoUpload
                photos={room.photos}
                onPhotosChange={(p) => updateRoom(i, "photos", p as any)}
              />
            </div>
          </CardContent>
        </Card>
      ))}

      <Button variant="outline" className="w-full" onClick={() => setRooms([...rooms, emptyRoom(DEFAULT_UNIT_KIND[propertyType ?? "bnb"])])}>
        <Plus size={16} /> {t("setup.room.addAnother")}
      </Button>
    </div>
  );

  const renderStep3Extras = () => (
    <div className="space-y-4">
      {extras.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <p className="text-muted-foreground">{t("setup.extras.empty")}</p>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => setExtras([emptyExtra()])}>
                <Plus size={16} /> {t("setup.extras.addManually")}
              </Button>
              <Button onClick={suggestExtras} disabled={aiLoading === "extras"}>
                {aiLoading === "extras" ? <Spinner className="h-4 w-4" /> : <Sparkles size={16} />}
                {t("setup.extras.aiSuggest")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {extras.map((extra, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <span className="text-2xl mt-1">{extra.icon}</span>
                  {/* Mobile: stack vertically. Desktop: weighted columns
                      so the longer Name field doesn't truncate "Transfer
                      aeroporto" / "Late check-out" etc. */}
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-[2fr_1fr_1.5fr] gap-3 min-w-0">
                    <div className="flex flex-col gap-1 min-w-0">
                      <Label className="text-xs">{t("setup.extras.name")}</Label>
                      <Input value={extra.name} onChange={e => updateExtra(i, "name", e.target.value)} placeholder={t("setup.extras.namePlaceholder")} />
                    </div>
                    <div className="flex flex-col gap-1 min-w-0">
                      <Label className="text-xs">{t("setup.extras.price")}</Label>
                      <Input type="number" value={extra.price} onChange={e => updateExtra(i, "price", e.target.value)} placeholder="12" />
                    </div>
                    <div className="flex flex-col gap-1 min-w-0">
                      <Label className="text-xs">{t("setup.extras.unit")}</Label>
                      <Select value={extra.unit} onValueChange={v => updateExtra(i, "unit", v)}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="person/night">{t("setup.extras.unitPersonNight")}</SelectItem>
                          <SelectItem value="night">{t("setup.extras.unitNight")}</SelectItem>
                          <SelectItem value="one-way">{t("setup.extras.unitOneWay")}</SelectItem>
                          <SelectItem value="flat">{t("setup.extras.unitFlat")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" className="text-destructive h-7 mt-5" onClick={() => setExtras(extras.filter((_, j) => j !== i))}>
                    <Trash2 size={14} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          <Button variant="outline" className="w-full" onClick={() => setExtras([...extras, emptyExtra()])}>
            <Plus size={16} /> {t("setup.extras.addAnother")}
          </Button>
        </>
      )}
    </div>
  );

  // Horizontal scrollable photo strip for the review step. Photos here are
  // data URLs (uploaded but not yet saved to Supabase Storage), so we render
  // via plain <img> rather than next/image — same pattern used for the ID
  // document preview in booking detail.
  const PhotoStrip = ({ photos, alt }: { photos: string[]; alt: string }) => (
    <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
      {photos.map((src, idx) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={idx}
          src={src}
          alt={`${alt} ${idx + 1}`}
          className="h-20 w-28 rounded-lg object-cover shrink-0 border border-border"
        />
      ))}
    </div>
  );

  const renderStep4Preview = () => (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("setup.review.property")}</h3>
            <Button variant="ghost" size="sm" onClick={() => setStep(1)}>{t("common.edit")}</Button>
          </div>
          <div>
            <div className="font-bold text-foreground text-lg">{propertyName}</div>
            <div className="text-sm text-muted-foreground">{address}</div>
            {description && <p className="text-sm text-muted-foreground mt-2">{description}</p>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("setup.review.units").replace("{n}", String(rooms.filter(r => r.name.trim()).length))}
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setStep(2)}>{t("common.edit")}</Button>
          </div>
          {rooms.filter(r => r.name.trim()).map((room, i) => {
            // Meta line differs by kind: unit-kind shows bedrooms · bathrooms ·
            // guests · sqm; room-kind keeps type · sqm · guests.
            const meta = room.kind === "unit"
              ? [
                  (Number(room.bedrooms) === 1
                    ? t("setup.review.bedroomsOne")
                    : t("setup.review.bedroomsMany")).replace("{n}", String(room.bedrooms || "1")),
                  (Number(room.bathrooms) === 1
                    ? t("setup.review.bathroomsOne")
                    : t("setup.review.bathroomsMany")).replace("{n}", String(room.bathrooms || "0")),
                  t("setup.review.maxGuests").replace("{n}", String(room.maxGuests)),
                  ...(room.sizeSqm ? [`${room.sizeSqm}m²`] : []),
                ].join(" · ")
              : [
                  room.type,
                  ...(room.sizeSqm ? [`${room.sizeSqm}m²`] : []),
                  t("setup.review.maxGuests").replace("{n}", String(room.maxGuests)),
                ].join(" · ");
            return (
              <div key={i} className="space-y-2 py-2 border-b border-border last:border-0">
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="font-semibold text-foreground">{room.name}</div>
                    <div className="text-sm text-muted-foreground">{meta}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-foreground">€{room.price}</div>
                    <div className="text-sm text-muted-foreground">{t("setup.review.perNight")}</div>
                  </div>
                </div>
                {room.photos.length > 0 && (
                  <PhotoStrip photos={room.photos} alt={room.name} />
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {extras.filter(e => e.name.trim()).length > 0 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {t("setup.review.extras").replace("{n}", String(extras.filter(e => e.name.trim()).length))}
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setStep(3)}>{t("common.edit")}</Button>
            </div>
            {extras.filter(e => e.name.trim()).map((extra, i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <span className="text-xl">{extra.icon}</span>
                <span className="flex-1 text-sm text-foreground">{extra.name}</span>
                <span className="text-sm text-muted-foreground">€{extra.price} / {extra.unit}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );

  const handleContinue = () => {
    if (!canProceed()) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    // Leaving step 1 → entering step 2: if the first card is unit-kind and
    // unnamed, prefill it with the property name so a single-apartment host
    // doesn't retype it. Never overwrites a typed name.
    if (step === 1) {
      setRooms((prev) => {
        const first = prev[0];
        if (!first || first.kind !== "unit" || first.name.trim() || !propertyName.trim()) {
          return prev;
        }
        const next = [...prev];
        next[0] = { ...first, name: propertyName };
        return next;
      });
    }
    setStep(step + 1);
  };

  const { stepLabelKey, titleKey, descriptionKey } = narrativeKeysFor(step, typeDefaultsToUnit);
  const stepLabel = stepLabelKey ? t(stepLabelKey) : "";
  const title = titleKey ? t(titleKey) : "";
  const narrativeDescription = descriptionKey ? t(descriptionKey) : "";

  // T15: payments step (5) doesn't fit the shell's standard
  // continue/back model — PaymentsStep owns its own Continue button
  // because the value depends on what's selected (attach vs. open
  // Stripe). We hide the shell's footer buttons on this step.
  const isPaymentsStep = step === 5;

  return (
    <SetupShell
      step={step}
      stepLabel={stepLabel}
      title={title}
      description={narrativeDescription}
      canContinue={canProceed()}
      onContinue={handleContinue}
      // No "Back" on payments — the property already exists; the host
      // is meant to finish or skip via the dashboard, not undo creation.
      onBack={step > 0 && !isPaymentsStep ? () => setStep(step - 1) : undefined}
      isFinalStep={step === 4}
      onSubmit={handleCreate}
      submitting={creating}
      submitError={createError}
      onSaveDraft={saveDraft}
      hideFooterActions={isPaymentsStep}
    >
      {step === 0 && renderStep0()}
      {step === 1 && renderStep1()}
      {step === 2 && renderStep2Rooms()}
      {step === 3 && renderStep3Extras()}
      {step === 4 && renderStep4Preview()}
      {step === 5 && createdPropertyId && (
        <PaymentsStep
          propertyId={createdPropertyId}
          onComplete={handlePaymentsComplete}
        />
      )}
    </SetupShell>
  );
}
