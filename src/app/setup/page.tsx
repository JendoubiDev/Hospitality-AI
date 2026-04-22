/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { PhotoUpload } from "@/components/ui/photo-upload";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Rocket,
  Sparkles,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Lock,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { AMENITIES } from "@/lib/amenities";
import type {
  PropertyType,
  BookingModel,
} from "@/lib/supabase/types";
import PropertyTypePicker from "@/components/setup/PropertyTypePicker";
import EntireUnitForm, {
  emptyUnit,
  type EntireUnitData,
} from "@/components/setup/EntireUnitForm";
import { submitSetup } from "@/lib/mocks/setup";

const INTRO_SEEN_KEY = "bedly:setup:intro-seen";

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

const STEPS = ["Type", "Property", "Rooms", "Extras", "Preview"];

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

export default function SetupPage() {
  const router = useRouter();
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

  // Auto-fill email from the logged-in Supabase session (same as v1).
  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    const delays = [400, 600, 900, 1200];
    const tryGet = async (attempt: number) => {
      const { data } = await supabase.auth.getUser();
      if (cancelled) return;
      if (data.user?.email) {
        requestAnimationFrame(() => {
          setEmail(data.user!.email!);
          setEmailLocked(true);
        });
        return;
      }
      if (attempt < delays.length) {
        setTimeout(() => tryGet(attempt + 1), delays[attempt]);
      } else {
        router.replace("/login?next=/setup");
      }
    };
    tryGet(0);
    return () => { cancelled = true; };
  }, [router]);

  // Step 2 — unit (entire_unit branch)
  const [unit, setUnit] = useState<EntireUnitData>(emptyUnit());

  // Step 2 — rooms (room_by_room branch)
  const [rooms, setRooms] = useState<RoomData[]>([emptyRoom()]);

  // Step 3 — extras
  const [extras, setExtras] = useState<ExtraData[]>([]);

  // AI loading states
  const [aiLoading, setAiLoading] = useState<string | null>(null);

  // Validation
  const [showErrors, setShowErrors] = useState(false);

  // Go Live
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const isEntireUnit = bookingModel === "entire_unit";

  // Helpers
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
    if (step === 1) return propertyName.trim().length > 0 && address.trim().length > 0 && email.includes("@");
    if (step === 2) {
      if (isEntireUnit) {
        return unit.name.trim().length > 0
          && Number(unit.maxGuests) >= 1
          && Number(unit.bedrooms) >= 1
          && Number(unit.pricePerNight) > 0;
      }
      return rooms.some(r => r.name.trim() && r.price.trim());
    }
    return true;
  };

  // AI
  const generateDescription = async () => {
    setAiLoading("description");
    const result = await aiGenerate("description", { name: propertyName, address });
    if (result) setDescription(result);
    setAiLoading(null);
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
      { name: "Breakfast", price: "12", unit: "person/night", icon: "🥐" },
      { name: "Parking", price: "8", unit: "night", icon: "🅿️" },
      { name: "Airport transfer", price: "35", unit: "one-way", icon: "🚕" },
    ];
  }

  // Submit — builds a v2 payload matching setupSchemaV2 (discriminated union).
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
              name: unit.name,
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
      const params = new URLSearchParams({
        propertyId: data.propertyId,
        name: propertyName,
        emailSent: String(data.emailSent ?? true),
      });
      router.push(`/setup/success?${params.toString()}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Couldn't create your property. Please try again.");
      setCreating(false);
    }
  };

  // ── Step renderers ──

  const renderStep0 = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">What kind of place is it?</h2>
        <p className="text-muted-foreground mt-1">Pick the closest match — you can change this later.</p>
      </div>
      <PropertyTypePicker
        selectedType={propertyType}
        selectedModel={bookingModel}
        onChange={(t, m) => { setPropertyType(t); setBookingModel(m); }}
      />
      {showErrors && (!propertyType || !bookingModel) && (
        <p className="text-sm text-destructive">Please pick a property type to continue.</p>
      )}
    </div>
  );

  const renderStep1 = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Tell us about your property</h2>
        <p className="text-muted-foreground mt-1">Basic info. You can change everything later.</p>
      </div>
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="prop-name">Property Name <span className="text-destructive">*</span></Label>
            <Input id="prop-name" value={propertyName} onChange={e => setPropertyName(e.target.value)} placeholder="e.g. Villa Rosa, Casa Toscana" className={cn(showErrors && !propertyName.trim() && "border-destructive")} />
            {showErrors && !propertyName.trim() && <p className="text-xs text-destructive">Required</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="address">Address <span className="text-destructive">*</span></Label>
            <Input id="address" value={address} onChange={e => setAddress(e.target.value)} placeholder="e.g. Via delle Rose 15, Florence, Italy" className={cn(showErrors && !address.trim() && "border-destructive")} />
            {showErrors && !address.trim() && <p className="text-xs text-destructive">Required</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email" className="flex items-center gap-1.5">
              Your Email
              {emailLocked ? <Lock size={12} className="text-muted-foreground" /> : <span className="text-destructive">*</span>}
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              disabled={emailLocked}
              className={cn(
                showErrors && !email.includes("@") && "border-destructive",
                emailLocked && "bg-muted text-muted-foreground cursor-not-allowed"
              )}
            />
            <p className="text-xs text-muted-foreground">
              {emailLocked
                ? "Notifications will be sent here. Sign out to use a different address."
                : "We'll send your booking notifications here."}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="desc">Description <span className="text-muted-foreground font-normal">optional</span></Label>
              <Button variant="ghost" size="sm" className="text-xs h-7 gap-1 text-primary" onClick={generateDescription} disabled={!propertyName.trim() || aiLoading === "description"}>
                {aiLoading === "description" ? <Spinner className="h-3 w-3" /> : <Sparkles size={14} />}
                Generate with AI
              </Button>
            </div>
            <Textarea id="desc" value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe your property…" rows={3} />
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderStep2EntireUnit = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Tell us about your place</h2>
        <p className="text-muted-foreground mt-1">Details guests will see when they book the whole unit.</p>
      </div>
      <Card>
        <CardContent className="p-4">
          <EntireUnitForm value={unit} onChange={setUnit} showErrors={showErrors} />
        </CardContent>
      </Card>
    </div>
  );

  const renderStep2Rooms = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Add your rooms</h2>
        <p className="text-muted-foreground mt-1">Add at least one room. Fields marked with <span className="text-destructive">*</span> are required.</p>
      </div>

      {rooms.map((room, i) => (
        <Card key={i}>
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-foreground">Room {i + 1}</h3>
              {rooms.length > 1 && (
                <Button variant="ghost" size="sm" className="text-destructive h-7" onClick={() => setRooms(rooms.filter((_, j) => j !== i))}>
                  <Trash2 size={14} />
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Room Name <span className="text-destructive">*</span></Label>
                <Input value={room.name} onChange={e => updateRoom(i, "name", e.target.value)} placeholder="e.g. Olive Suite" className={cn(showErrors && !room.name.trim() && "border-destructive")} />
                {showErrors && !room.name.trim() && <p className="text-xs text-destructive">Required</p>}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Type <span className="text-destructive">*</span></Label>
                <Select value={room.type} onValueChange={v => updateRoom(i, "type", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Double">Double</SelectItem>
                    <SelectItem value="Twin">Twin</SelectItem>
                    <SelectItem value="Single">Single</SelectItem>
                    <SelectItem value="Family">Family</SelectItem>
                    <SelectItem value="Suite">Suite</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Price/night (€) <span className="text-destructive">*</span></Label>
                <Input type="number" value={room.price} onChange={e => updateRoom(i, "price", e.target.value)} placeholder="89" className={cn(showErrors && !room.price.trim() && "border-destructive")} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Max guests <span className="text-destructive">*</span></Label>
                <Input type="number" value={room.maxGuests} onChange={e => updateRoom(i, "maxGuests", e.target.value)} placeholder="2" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Size (m²) <span className="text-muted-foreground font-normal">opt.</span></Label>
                <Input type="number" value={room.sizeSqm} onChange={e => updateRoom(i, "sizeSqm", e.target.value)} placeholder="28" />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Amenities <span className="text-muted-foreground font-normal">optional</span></Label>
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
                      {amenity.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Description <span className="text-muted-foreground font-normal">optional</span></Label>
              <Textarea value={room.description} onChange={e => updateRoom(i, "description", e.target.value)} placeholder="Describe this room…" rows={2} />
            </div>

            <div>
              <Label className="mb-2 block">Photos <span className="text-muted-foreground font-normal">optional</span></Label>
              <PhotoUpload
                photos={room.photos}
                onPhotosChange={(p) => updateRoom(i, "photos", p as any)}
              />
            </div>
          </CardContent>
        </Card>
      ))}

      <Button variant="outline" className="w-full" onClick={() => setRooms([...rooms, emptyRoom()])}>
        <Plus size={16} /> Add another room
      </Button>
    </div>
  );

  const renderStep3Extras = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Add extras</h2>
        <p className="text-muted-foreground mt-1">Optional add-ons guests can book. Skip if you don&apos;t offer any.</p>
      </div>

      {extras.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <p className="text-muted-foreground">No extras yet. Add them manually or let AI suggest common ones.</p>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => setExtras([emptyExtra()])}>
                <Plus size={16} /> Add manually
              </Button>
              <Button onClick={suggestExtras} disabled={aiLoading === "extras"}>
                {aiLoading === "extras" ? <Spinner className="h-4 w-4" /> : <Sparkles size={16} />}
                AI suggest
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
                  <div className="flex-1 grid grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1">
                      <Label className="text-xs">Name</Label>
                      <Input value={extra.name} onChange={e => updateExtra(i, "name", e.target.value)} placeholder="Breakfast" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label className="text-xs">Price (€)</Label>
                      <Input type="number" value={extra.price} onChange={e => updateExtra(i, "price", e.target.value)} placeholder="12" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label className="text-xs">Unit</Label>
                      <Select value={extra.unit} onValueChange={v => updateExtra(i, "unit", v)}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="person/night">per person/night</SelectItem>
                          <SelectItem value="night">per night</SelectItem>
                          <SelectItem value="one-way">one-way</SelectItem>
                          <SelectItem value="flat">flat fee</SelectItem>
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
            <Plus size={16} /> Add another extra
          </Button>
        </>
      )}
    </div>
  );

  const renderStep4Preview = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Review your setup</h2>
        <p className="text-muted-foreground mt-1">Everything look good? You can go back to make changes.</p>
      </div>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Property</h3>
            <Button variant="ghost" size="sm" onClick={() => setStep(1)}>Edit</Button>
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
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Whole unit</h3>
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>Edit</Button>
            </div>
            <div className="flex items-center gap-3 py-2">
              <div className="flex-1">
                <div className="font-semibold text-foreground">{unit.name}</div>
                <div className="text-sm text-muted-foreground">
                  {unit.bedrooms} bedroom{Number(unit.bedrooms) === 1 ? "" : "s"} · Max {unit.maxGuests} guests
                  {unit.sizeSqm ? ` · ${unit.sizeSqm}m²` : ""}
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-foreground">€{unit.pricePerNight}</div>
                <div className="text-sm text-muted-foreground">/night</div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Rooms ({rooms.filter(r => r.name.trim()).length})</h3>
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>Edit</Button>
            </div>
            {rooms.filter(r => r.name.trim()).map((room, i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <div className="flex-1">
                  <div className="font-semibold text-foreground">{room.name}</div>
                  <div className="text-sm text-muted-foreground">{room.type} · {room.sizeSqm}m² · Max {room.maxGuests}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-foreground">€{room.price}</div>
                  <div className="text-sm text-muted-foreground">/night</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {extras.filter(e => e.name.trim()).length > 0 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Extras ({extras.filter(e => e.name.trim()).length})</h3>
              <Button variant="ghost" size="sm" onClick={() => setStep(3)}>Edit</Button>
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

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="mx-auto max-w-2xl px-4 pt-10 pb-8">
        {/* Progress bar */}
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-muted-foreground">Step {step + 1} of {STEPS.length}</span>
        </div>
        <div className="flex gap-1.5 mb-8">
          {STEPS.map((_, i) => (
            <div key={i} className={cn("flex-1 h-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-border")} />
          ))}
        </div>

        {step === 0 && renderStep0()}
        {step === 1 && renderStep1()}
        {step === 2 && (isEntireUnit ? renderStep2EntireUnit() : renderStep2Rooms())}
        {step === 3 && renderStep3Extras()}
        {step === 4 && renderStep4Preview()}

        <Separator className="my-8" />
        <div className="flex gap-3">
          {step > 0 && (
            <Button variant="outline" className="flex-1" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={16} /> Back
            </Button>
          )}
          {step === 4 ? (
            <Button className="flex-1" onClick={handleCreate} disabled={creating}>
              {creating ? <><Spinner className="h-5 w-5" /> Creating…</> : <><Rocket size={16} /> Go Live</>}
            </Button>
          ) : (
            <Button className="flex-1" onClick={() => {
              if (!canProceed()) {
                setShowErrors(true);
                return;
              }
              setShowErrors(false);
              setStep(step + 1);
            }}>
              Continue <ArrowRight size={16} />
            </Button>
          )}
        </div>

        {step === 4 && createError && (
          <Alert variant="destructive" className="mt-4">
            <AlertDescription>{createError}</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}
