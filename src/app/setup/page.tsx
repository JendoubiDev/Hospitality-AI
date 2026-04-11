/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { PhotoUpload } from "@/components/ui/photo-upload";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Key,
  Building2,
  BedDouble,
  Gift,
  Rocket,
  Sparkles,
  Plus,
  Trash2,
  Copy,
  Check,
  ArrowRight,
  ArrowLeft,
  Link,
  Code,
  MessageCircle,
} from "lucide-react";

const AMENITIES_LIST = [
  "Wi-Fi",
  "A/C",
  "Heating",
  "Balcony",
  "Terrace",
  "Garden View",
  "Sea View",
  "Mini Bar",
  "Safe",
  "TV",
  "Kitchenette",
  "Private Bathroom",
  "Hair Dryer",
  "Iron",
  "Desk",
  "Crib",
];
import { cn } from "@/lib/utils";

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

const STEPS = ["Property", "Rooms", "Extras", "Preview", "Live"];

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
  const [step, setStep] = useState(0);

  // Property
  const [propertyName, setPropertyName] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");

  // Rooms
  const [rooms, setRooms] = useState<RoomData[]>([emptyRoom()]);

  // Extras
  const [extras, setExtras] = useState<ExtraData[]>([]);

  // AI loading states
  const [aiLoading, setAiLoading] = useState<string | null>(null);

  // Validation
  const [showErrors, setShowErrors] = useState(false);

  // Setup complete
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);
  const [propertyId, setPropertyId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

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
    if (step === 0) return propertyName.trim().length > 0 && address.trim().length > 0;
    if (step === 1) return rooms.some(r => r.name.trim() && r.price.trim());
    return true;
  };

  // AI actions
  const generateDescription = async () => {
    setAiLoading("description");
    const result = await aiGenerate("description", { name: propertyName, address });
    if (result) setDescription(result);
    setAiLoading(null);
  };

  const generateRoomDescription = async (i: number) => {
    setAiLoading(`room-desc-${i}`);
    const room = rooms[i];
    const result = await aiGenerate("roomDescription", { name: room.name, type: room.type, sizeSqm: room.sizeSqm, maxGuests: room.maxGuests, amenities: room.amenities });
    if (result) updateRoom(i, "description", result);
    setAiLoading(null);
  };

  const suggestAmenities = async (i: number) => {
    setAiLoading(`room-amenities-${i}`);
    const room = rooms[i];
    const result = await aiGenerate("suggestAmenities", { type: room.type, sizeSqm: room.sizeSqm });
    if (result) updateRoom(i, "amenities", result);
    setAiLoading(null);
  };

  const suggestPrice = async (i: number) => {
    setAiLoading(`room-price-${i}`);
    const room = rooms[i];
    const result = await aiGenerate("suggestPrice", { type: room.type, sizeSqm: room.sizeSqm, amenities: room.amenities, location: address });
    if (result) updateRoom(i, "price", result);
    setAiLoading(null);
  };

  const suggestExtras = async () => {
    setAiLoading("extras");
    const result = await aiGenerate("suggestExtras", {});
    try {
      const parsed = JSON.parse(result);
      if (Array.isArray(parsed)) {
        setExtras(parsed.map((e: any) => ({ name: e.name, price: String(e.price), unit: e.unit, icon: e.icon || "🎁" })));
      }
    } catch { /* ignore */ }
    setAiLoading(null);
  };

  // Create everything
  const handleCreate = async () => {
    setCreating(true);
    try {
      const createRes = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyName, address, description, rooms: rooms.filter(r => r.name.trim()), extras: extras.filter(e => e.name.trim()) }),
      });
      const data = await createRes.json();
      if (data.success) {
        setPropertyId(data.propertyId);
        setCreated(true);
      }
    } catch { /* ignore */ }
    setCreating(false);
  };

  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-2xl flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-inherit">B</span>
            <span className="font-bold text-foreground">Bedly</span>
            <Badge variant="secondary" className="text-sm">Setup</Badge>
          </div>
          <span className="text-sm text-muted-foreground">Step {step + 1} of {STEPS.length}</span>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 py-8">
        {/* Progress */}
        <div className="flex gap-2 mb-2">
          {STEPS.map((_, i) => (
            <div key={i} className={cn("flex-1 h-1.5 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-border")} />
          ))}
        </div>
        <div className="flex justify-between mb-8 text-xs text-muted-foreground">
          {STEPS.map((s, i) => (
            <span key={s} className={cn(i === step && "text-primary font-semibold")}>{s}</span>
          ))}
        </div>

        {/* Step 0: Property */}
        {step === 0 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Tell us about your property</h2>
              <p className="text-muted-foreground mt-1">Basic info to get started. You can change everything later.</p>
            </div>

            <Card>
              <CardContent className="p-5 space-y-4">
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
                  <div className="flex items-center justify-between">
                    <Label htmlFor="desc">Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
                    <Button variant="ghost" size="sm" className="text-xs h-7 gap-1 text-primary" onClick={generateDescription} disabled={!propertyName.trim() || aiLoading === "description"}>
                      {aiLoading === "description" ? <Spinner className="h-3 w-3" /> : <Sparkles size={14} />}
                      Generate with AI
                    </Button>
                  </div>
                  <Textarea id="desc" value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe your property..." rows={3} />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 1: Rooms */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Add your rooms</h2>
              <p className="text-muted-foreground mt-1">Add at least one room. Fields marked with <span className="text-destructive">*</span> are required.</p>
            </div>

            {rooms.map((room, i) => (
              <Card key={i}>
                <CardContent className="p-5 space-y-4">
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
                      <Label>Size (m²) <span className="text-muted-foreground font-normal">(opt.)</span></Label>
                      <Input type="number" value={room.sizeSqm} onChange={e => updateRoom(i, "sizeSqm", e.target.value)} placeholder="28" />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>Amenities <span className="text-muted-foreground font-normal">(optional)</span></Label>
                    <div className="grid grid-cols-2 gap-2">
                      {AMENITIES_LIST.map((amenity) => {
                        const selected = room.amenities.split(",").map(a => a.trim()).filter(Boolean);
                        const isChecked = selected.includes(amenity);
                        return (
                          <label key={amenity} className="flex items-center gap-2 cursor-pointer">
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={(checked) => {
                                const updated = checked
                                  ? [...selected, amenity]
                                  : selected.filter(a => a !== amenity);
                                updateRoom(i, "amenities", updated.join(", "));
                              }}
                            />
                            <span className="text-sm text-foreground">{amenity}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
                    <Textarea value={room.description} onChange={e => updateRoom(i, "description", e.target.value)} placeholder="Describe this room..." rows={2} />
                  </div>

                  {/* Photos */}
                  <div>
                    <Label className="mb-2 block">Photos <span className="text-muted-foreground font-normal">(optional)</span></Label>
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
        )}

        {/* Step 2: Extras */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Add extras</h2>
              <p className="text-muted-foreground mt-1">Optional add-ons guests can book. Skip if you don&apos;t offer any.</p>
            </div>

            {extras.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center space-y-4">
                  <Gift size={32} className="mx-auto text-muted-foreground" />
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
        )}

        {/* Step 3: Preview */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Review your setup</h2>
              <p className="text-muted-foreground mt-1">Everything look good? You can go back to make changes.</p>
            </div>

            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Property</h3>
                  <Button variant="ghost" size="sm" className="text-xs h-6 text-primary" onClick={() => setStep(0)}>Edit</Button>
                </div>
                <div>
                  <div className="font-bold text-foreground text-lg">{propertyName}</div>
                  <div className="text-sm text-muted-foreground">{address}</div>
                  {description && <p className="text-sm text-muted-foreground mt-2">{description}</p>}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Rooms ({rooms.filter(r => r.name.trim()).length})</h3>
                  <Button variant="ghost" size="sm" className="text-xs h-6 text-primary" onClick={() => setStep(1)}>Edit</Button>
                </div>
                {rooms.filter(r => r.name.trim()).map((room, i) => (
                  <div key={i} className="flex items-center gap-3 py-2">
                    <div className="flex-1">
                      <div className="font-medium text-foreground">{room.name}</div>
                      <div className="text-sm text-muted-foreground">{room.type} · {room.sizeSqm}m² · Max {room.maxGuests}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-foreground">€{room.price}</div>
                      <div className="text-xs text-muted-foreground">/night</div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {extras.filter(e => e.name.trim()).length > 0 && (
              <Card>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Extras ({extras.filter(e => e.name.trim()).length})</h3>
                    <Button variant="ghost" size="sm" className="text-xs h-6 text-primary" onClick={() => setStep(2)}>Edit</Button>
                  </div>
                  {extras.filter(e => e.name.trim()).map((extra, i) => (
                    <div key={i} className="flex items-center gap-3 py-1">
                      <span className="text-xl">{extra.icon}</span>
                      <span className="flex-1 text-sm text-foreground">{extra.name}</span>
                      <span className="text-sm text-muted-foreground">€{extra.price} / {extra.unit}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Step 4: Live */}
        {step === 4 && !created && (
          <div className="space-y-6 text-center">
            <div>
              <Rocket size={48} className="mx-auto text-primary mb-4" />
              <h2 className="text-2xl font-bold text-foreground">Ready to go live!</h2>
              <p className="text-muted-foreground mt-1">We&apos;ll create your property and make it bookable instantly.</p>
            </div>

            <Button className="w-full h-12 text-base" onClick={handleCreate} disabled={creating}>
              {creating ? <><Spinner className="h-5 w-5" /> Creating your property...</> : <><Rocket size={18} /> Launch my property</>}
            </Button>
          </div>
        )}

        {step === 4 && created && (
          <div className="space-y-6">
            <div className="text-center">
              <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                <Check size={32} className="text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">You&apos;re live!</h2>
              <p className="text-muted-foreground mt-1">{propertyName} is now ready to accept bookings.</p>
            </div>

            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Link size={14} className="text-primary" /> Widget Link
                </div>
                <p className="text-sm text-muted-foreground">Share this link with your guests or add it to your Instagram bio, WhatsApp status, or QR code.</p>
                <div className="flex gap-2">
                  <Input value={`${baseUrl}/book/${propertyId}`} readOnly className="text-xs font-mono" />
                  <Button size="icon" variant="outline" onClick={() => handleCopy(`${baseUrl}/book/${propertyId}`, "link")}>
                    {copied === "link" ? <Check size={16} /> : <Copy size={16} />}
                  </Button>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Code size={14} className="text-primary" /> Embed on your website
                  </div>
                  <Button size="sm" variant="outline" onClick={() => handleCopy(`<iframe src="${baseUrl}/book/${propertyId}" width="100%" height="700" frameborder="0" style="border-radius:16px;max-width:420px;"></iframe>`, "embed")} className="h-7 text-xs">
                    {copied === "embed" ? <><Check size={14} /> Copied!</> : <><Copy size={14} /> Copy</>}
                  </Button>
                </div>
                <pre className="text-xs font-mono bg-muted/50 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all text-muted-foreground">
                  {`<iframe src="${baseUrl}/book/${propertyId}" width="100%" height="700" frameborder="0" style="border-radius:16px;max-width:420px;"></iframe>`}
                </pre>

                <Separator />

                <div className="flex gap-2">
                  <Button asChild className="flex-1">
                    <a href="/manager/login">Open Dashboard</a>
                  </Button>
                  <Button variant="outline" asChild className="flex-1">
                    <a href={`/book/${propertyId}`} target="_blank">Test Widget</a>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <p className="text-center text-sm text-muted-foreground">
              Prefer to chat? <a href="/onboarding" className="text-primary font-medium hover:underline">Set up with AI assistant</a>
            </p>
          </div>
        )}

        {/* Navigation */}
        {step < 4 && (
          <>
            <Separator className="my-8" />
            <div className="flex gap-3">
              {step > 0 && (
                <Button variant="outline" className="flex-1" onClick={() => setStep(step - 1)}>
                  <ArrowLeft size={16} /> Back
                </Button>
              )}
              <Button className="flex-1" onClick={() => {
                if (!canProceed()) {
                  setShowErrors(true);
                  return;
                }
                setShowErrors(false);
                step === 3 ? setStep(4) : setStep(step + 1);
              }}>
                {step === 3 ? "Go Live" : "Continue"} <ArrowRight size={16} />
              </Button>
            </div>

            {step === 0 && (
              <p className="text-center text-sm text-muted-foreground mt-6">
                Prefer to chat? <a href="/onboarding" className="text-primary font-medium hover:underline flex items-center justify-center gap-1 mt-1"><MessageCircle size={14} /> Set up with AI assistant</a>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
