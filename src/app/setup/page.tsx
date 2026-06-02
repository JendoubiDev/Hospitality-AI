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
import type { PropertyType, BookingModel } from "@/lib/supabase/types";
import PropertyTypePicker from "@/components/setup/PropertyTypePicker";
import AddressAutocomplete from "@/components/setup/AddressAutocomplete";
import EntireUnitForm, {
  emptyUnit,
  type EntireUnitData,
} from "@/components/setup/EntireUnitForm";
import SetupShell from "@/components/setup/SetupShell";
import { PaymentsStep } from "@/components/setup/PaymentsStep";
import { submitSetup } from "@/lib/api/setup";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";

const INTRO_SEEN_KEY = "bedly:setup:intro-seen";
const DRAFT_KEY = "bedly:setup:draft";

type RoomData = {
  name: string;
  type: string;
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

function emptyRoom(): RoomData {
  return { name: "", type: "Double", price: "", maxGuests: "2", sizeSqm: "", amenities: "", description: "", emoji: "🏠", photos: [] };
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
  const [bookingModel, setBookingModel] = useState<BookingModel | null>(null);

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

  // Step 2 — unit (entire_unit branch)
  const [unit, setUnit] = useState<EntireUnitData>(emptyUnit());
  // Step 2 — rooms (room_by_room branch)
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

  const isEntireUnit = bookingModel === "entire_unit";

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
    if (step === 0) return propertyType !== null && bookingModel !== null;
    if (step === 1) return propertyName.trim().length > 0 && address.trim().length > 0 && email.includes("@") && /^[+\d][\d\s().-]{5,}$/.test(hostPhone);
    if (step === 2) {
      if (isEntireUnit) {
        // entire_unit reuses propertyName as the unit name (a villa is one
        // thing with one name) — no separate field collected here.
        return Number(unit.maxGuests) >= 1
          && Number(unit.bedrooms) >= 1
          && Number(unit.pricePerNight) > 0;
      }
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
      bookingModel,
      propertyName,
      address,
      description,
      hostPhone,
      unit,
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
    if (!propertyType || !bookingModel) return;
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

      const payload = isEntireUnit
        ? {
            ...basePayload,
            bookingModel: "entire_unit" as const,
            unit: {
              // For entire_unit the property IS the unit — reuse propertyName
              // so the host doesn't have to enter the same string twice.
              name: propertyName,
              maxGuests: Number(unit.maxGuests) || 2,
              bedrooms: Number(unit.bedrooms) || 1,
              sizeSqm: unit.sizeSqm ? Number(unit.sizeSqm) : undefined,
              amenities: unit.amenities,
              description: unit.description,
              pricePerNight: Number(unit.pricePerNight) || 0,
              photos: unit.photos,
            },
          }
        : {
            ...basePayload,
            bookingModel: "room_by_room" as const,
            rooms: rooms
              .filter(r => r.name.trim())
              .map(r => ({
                name: r.name,
                type: r.type,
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
        selectedModel={bookingModel}
        onChange={(typ, m) => { setPropertyType(typ); setBookingModel(m); }}
      />
      {showErrors && (!propertyType || !bookingModel) && (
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

  const renderStep2EntireUnit = () => (
    <Card>
      <CardContent className="p-4">
        <EntireUnitForm value={unit} onChange={setUnit} showErrors={showErrors} />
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

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>{t("setup.room.name")} <span className="text-destructive">*</span></Label>
                <Input value={room.name} onChange={e => updateRoom(i, "name", e.target.value)} placeholder={t("setup.room.namePlaceholder")} className={cn(showErrors && !room.name.trim() && "border-destructive")} />
                {showErrors && !room.name.trim() && <p className="text-xs text-destructive">{t("setup.required")}</p>}
              </div>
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
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>{t("setup.room.pricePerNight")} <span className="text-destructive">*</span></Label>
                <Input type="number" value={room.price} onChange={e => updateRoom(i, "price", e.target.value)} placeholder="89" className={cn(showErrors && !room.price.trim() && "border-destructive")} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{t("setup.room.maxGuests")} <span className="text-destructive">*</span></Label>
                <Input type="number" value={room.maxGuests} onChange={e => updateRoom(i, "maxGuests", e.target.value)} placeholder="2" />
              </div>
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

      <Button variant="outline" className="w-full" onClick={() => setRooms([...rooms, emptyRoom()])}>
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

      {isEntireUnit ? (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("setup.review.wholeUnit")}</h3>
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>{t("common.edit")}</Button>
            </div>
            <div className="flex items-center gap-3 py-2">
              <div className="flex-1">
                <div className="font-semibold text-foreground">{propertyName}</div>
                <div className="text-sm text-muted-foreground">
                  {(Number(unit.bedrooms) === 1
                    ? t("setup.review.bedroomsOne")
                    : t("setup.review.bedroomsMany")).replace("{n}", String(unit.bedrooms))}
                  {" · "}
                  {t("setup.review.maxGuests").replace("{n}", String(unit.maxGuests))}
                  {unit.sizeSqm ? ` · ${unit.sizeSqm}m²` : ""}
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-foreground">€{unit.pricePerNight}</div>
                <div className="text-sm text-muted-foreground">{t("setup.review.perNight")}</div>
              </div>
            </div>
            {unit.photos.length > 0 && (
              <PhotoStrip photos={unit.photos} alt={propertyName} />
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {t("setup.review.rooms").replace("{n}", String(rooms.filter(r => r.name.trim()).length))}
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>{t("common.edit")}</Button>
            </div>
            {rooms.filter(r => r.name.trim()).map((room, i) => (
              <div key={i} className="space-y-2 py-2 border-b border-border last:border-0">
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="font-semibold text-foreground">{room.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {room.type} · {room.sizeSqm}m² · {t("setup.review.maxGuests").replace("{n}", String(room.maxGuests))}
                    </div>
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
            ))}
          </CardContent>
        </Card>
      )}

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
    setStep(step + 1);
  };

  const { stepLabelKey, titleKey, descriptionKey } = narrativeKeysFor(step, isEntireUnit);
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
      {step === 2 && (isEntireUnit ? renderStep2EntireUnit() : renderStep2Rooms())}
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
