"use client";

import { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Users, CheckCircle2, Copy, Check, Link2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Manifest collection form rendered on the stay portal page.
 *
 * Why this lives on the portal (not the booking widget): at booking time
 * the guest rarely has their ID handy, and the lead-time between booking
 * and arrival is exactly when the host needs the police-registration data
 * (TULPS Art. 109 / Alloggiati / SIBA / ROS). Collecting it here keeps
 * the booking flow short and matches what the guest actually carries
 * (or photographs) before arrival.
 *
 * The form's submit calls `PATCH /api/stay/[bookingId]/manifest?token=…`
 * which upserts booking_guests rows. Once the manifest is complete, the
 * cron access-info-send releases the access code on the next tick.
 */

const COUNTRIES: Array<{ code: string; name: string; flag: string }> = [
  { code: "IT", name: "Italy", flag: "🇮🇹" },
  { code: "CH", name: "Switzerland", flag: "🇨🇭" },
  { code: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "FR", name: "France", flag: "🇫🇷" },
  { code: "AT", name: "Austria", flag: "🇦🇹" },
  { code: "ES", name: "Spain", flag: "🇪🇸" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "NL", name: "Netherlands", flag: "🇳🇱" },
  { code: "BE", name: "Belgium", flag: "🇧🇪" },
  { code: "PT", name: "Portugal", flag: "🇵🇹" },
  { code: "IE", name: "Ireland", flag: "🇮🇪" },
  { code: "DK", name: "Denmark", flag: "🇩🇰" },
  { code: "SE", name: "Sweden", flag: "🇸🇪" },
  { code: "NO", name: "Norway", flag: "🇳🇴" },
  { code: "FI", name: "Finland", flag: "🇫🇮" },
  { code: "PL", name: "Poland", flag: "🇵🇱" },
  { code: "US", name: "United States", flag: "🇺🇸" },
  { code: "CA", name: "Canada", flag: "🇨🇦" },
];

const DOC_TYPES = [
  { value: "passport", label: "Passport" },
  { value: "identity_card", label: "ID card" },
  { value: "drivers_license", label: "Driver's license" },
  { value: "residence_permit", label: "Residence permit" },
];

export type ManifestGuest = {
  id?: string;
  isMinor: boolean;
  email?: string | null;
  firstName: string;
  lastName: string;
  birthDate: string;
  nationality: string;
  sex?: string;
  birthPlaceCountry?: string;
  residenceCountry?: string;
  docType?: string;
  docNumber?: string;
  docIssuingCountry?: string;
};

interface ManifestFormProps {
  bookingId: string;
  token: string;
  initialGuests: ManifestGuest[];
  expectedHeadcount: number;
  onSubmitted: () => void;
}

function emptyAdult(): ManifestGuest {
  return {
    isMinor: false,
    firstName: "",
    lastName: "",
    birthDate: "",
    nationality: "",
    sex: "",
    birthPlaceCountry: "",
    residenceCountry: "",
    docType: "",
    docNumber: "",
    docIssuingCountry: "",
    email: "",
  };
}

export default function ManifestForm({
  bookingId,
  token,
  initialGuests,
  expectedHeadcount,
  onSubmitted,
}: ManifestFormProps) {
  // Start from the server's snapshot, pad with empty rows so the headcount
  // matches what the booking declared. Pre-existing rows keep their id so
  // the PATCH upserts in place.
  const [guests, setGuests] = useState<ManifestGuest[]>(() => {
    const padded = [...initialGuests];
    while (padded.length < expectedHeadcount) padded.push(emptyAdult());
    return padded;
  });
  const [submitting, setSubmitting] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const lastSavedAtRef = useRef<number>(Date.now());
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialSnapshotRef = useRef<string>(JSON.stringify(initialGuests));

  useEffect(() => {
    setGuests((curr) => {
      if (curr.length >= expectedHeadcount) return curr;
      const next = [...curr];
      while (next.length < expectedHeadcount) next.push(emptyAdult());
      return next;
    });
  }, [expectedHeadcount]);

  const update = (i: number, patch: Partial<ManifestGuest>) => {
    setGuests((curr) =>
      curr.map((g, idx) => (idx === i ? { ...g, ...patch } : g)),
    );
  };

  // Autosave with 1.5s debounce. Fires whenever guests state changes,
  // but skips the very first render (initial snapshot from server) so
  // we don't ping the API just for opening the page. The PATCH endpoint
  // accepts partial rows — see /api/stay/[id]/manifest/route.ts.
  useEffect(() => {
    const snapshot = JSON.stringify(guests);
    if (snapshot === initialSnapshotRef.current) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(async () => {
      setAutosaveStatus("saving");
      try {
        const res = await fetch(
          `/api/stay/${bookingId}/manifest?token=${encodeURIComponent(token)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ guests }),
          },
        );
        if (!res.ok) {
          setAutosaveStatus("error");
          return;
        }
        initialSnapshotRef.current = snapshot;
        lastSavedAtRef.current = Date.now();
        setAutosaveStatus("saved");
      } catch {
        setAutosaveStatus("error");
      }
    }, 1500);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [guests, bookingId, token]);

  const isRowValid = (g: ManifestGuest): boolean => {
    if (!g.firstName.trim() || !g.lastName.trim()) return false;
    if (!g.birthDate || !g.nationality) return false;
    if (g.isMinor) return true;
    if (!g.sex || !g.birthPlaceCountry || !g.residenceCountry) return false;
    if (!g.docType || !g.docNumber?.trim() || !g.docIssuingCountry) return false;
    return true;
  };

  const allValid = guests.length === expectedHeadcount && guests.every(isRowValid);

  const submit = async () => {
    setSubmitting(true);
    // Cancel any pending autosave so we don't double-fire.
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    try {
      const res = await fetch(
        `/api/stay/${bookingId}/manifest?token=${encodeURIComponent(token)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ guests }),
        },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error ?? "Save failed. Please try again.");
        return;
      }
      initialSnapshotRef.current = JSON.stringify(guests);
      setAutosaveStatus("saved");
      toast.success("Check-in confirmed. Access code will be released shortly.");
      onSubmitted();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex items-center gap-2">
          <Users size={20} className="text-primary shrink-0" />
          <h3 className="text-lg font-bold text-foreground">Check-in details</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Local law requires every overnight guest to be registered with the
          police before arrival. Fill in the details for each person on the
          booking. We&apos;ll submit the data to the relevant authority and
          release your access code once it&apos;s confirmed.
        </p>

        {/* Booker can forward the same portal link to the rest of the
            party (e.g. WhatsApp). Anyone with the link can fill any row,
            so this avoids a "I have to type all my friends' passport
            numbers" UX. */}
        {expectedHeadcount > 1 && <ShareLink />}

        {guests.map((g, i) => (
          <Card key={g.id ?? `slot-${i}`} className="border-border">
            <CardContent className="space-y-3 pt-5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-foreground">
                  Guest {i + 1}
                </div>
                <div className="flex items-center gap-2">
                  <Label
                    htmlFor={`g-${i}-minor`}
                    className="text-xs text-muted-foreground"
                  >
                    Minor (under 18)
                  </Label>
                  <input
                    id={`g-${i}-minor`}
                    type="checkbox"
                    checked={g.isMinor}
                    onChange={(e) =>
                      update(i, {
                        isMinor: e.target.checked,
                        ...(e.target.checked
                          ? {
                              sex: "",
                              birthPlaceCountry: "",
                              residenceCountry: "",
                              docType: "",
                              docNumber: "",
                              docIssuingCountry: "",
                              email: "",
                            }
                          : {}),
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`g-${i}-fn`}>First name</Label>
                  <Input
                    id={`g-${i}-fn`}
                    value={g.firstName}
                    onChange={(e) => update(i, { firstName: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`g-${i}-ln`}>Last name</Label>
                  <Input
                    id={`g-${i}-ln`}
                    value={g.lastName}
                    onChange={(e) => update(i, { lastName: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`g-${i}-dob`}>Date of birth</Label>
                  <Input
                    id={`g-${i}-dob`}
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={g.birthDate}
                    onChange={(e) => update(i, { birthDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`g-${i}-nat`}>Nationality</Label>
                  <Select
                    value={g.nationality}
                    onValueChange={(v) => update(i, { nationality: v })}
                  >
                    <SelectTrigger id={`g-${i}-nat`}>
                      <SelectValue placeholder="Select…" />
                    </SelectTrigger>
                    <SelectContent position="popper" sideOffset={4}>
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          <span className="flex items-center gap-2">
                            <span aria-hidden="true">{c.flag}</span>
                            <span>{c.name}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {!g.isMinor && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-sex`}>Sex</Label>
                      <Select
                        value={g.sex || ""}
                        onValueChange={(v) => update(i, { sex: v })}
                      >
                        <SelectTrigger id={`g-${i}-sex`}>
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent position="popper" sideOffset={4}>
                          <SelectItem value="M">Male</SelectItem>
                          <SelectItem value="F">Female</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-bpc`}>Country of birth</Label>
                      <Select
                        value={g.birthPlaceCountry || ""}
                        onValueChange={(v) => update(i, { birthPlaceCountry: v })}
                      >
                        <SelectTrigger id={`g-${i}-bpc`}>
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent position="popper" sideOffset={4}>
                          {COUNTRIES.map((c) => (
                            <SelectItem key={c.code} value={c.code}>
                              <span className="flex items-center gap-2">
                                <span aria-hidden="true">{c.flag}</span>
                                <span>{c.name}</span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-rc`}>Country of residence</Label>
                      <Select
                        value={g.residenceCountry || ""}
                        onValueChange={(v) => update(i, { residenceCountry: v })}
                      >
                        <SelectTrigger id={`g-${i}-rc`}>
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent position="popper" sideOffset={4}>
                          {COUNTRIES.map((c) => (
                            <SelectItem key={c.code} value={c.code}>
                              <span className="flex items-center gap-2">
                                <span aria-hidden="true">{c.flag}</span>
                                <span>{c.name}</span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-dt`}>Document type</Label>
                      <Select
                        value={g.docType || ""}
                        onValueChange={(v) => update(i, { docType: v })}
                      >
                        <SelectTrigger id={`g-${i}-dt`}>
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent position="popper" sideOffset={4}>
                          {DOC_TYPES.map((d) => (
                            <SelectItem key={d.value} value={d.value}>
                              {d.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-dn`}>Document number</Label>
                      <Input
                        id={`g-${i}-dn`}
                        value={g.docNumber || ""}
                        onChange={(e) => update(i, { docNumber: e.target.value })}
                        placeholder="AB1234567"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-dic`}>Document issuing country</Label>
                      <Select
                        value={g.docIssuingCountry || ""}
                        onValueChange={(v) => update(i, { docIssuingCountry: v })}
                      >
                        <SelectTrigger id={`g-${i}-dic`}>
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent position="popper" sideOffset={4}>
                          {COUNTRIES.map((c) => (
                            <SelectItem key={c.code} value={c.code}>
                              <span className="flex items-center gap-2">
                                <span aria-hidden="true">{c.flag}</span>
                                <span>{c.name}</span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-email`}>Email (optional)</Label>
                    <Input
                      id={`g-${i}-email`}
                      type="email"
                      value={g.email || ""}
                      onChange={(e) => update(i, { email: e.target.value })}
                      placeholder="guest@example.com"
                    />
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}

        <AutosaveIndicator status={autosaveStatus} />

        <Button
          onClick={submit}
          disabled={!allValid || submitting}
          className="w-full"
        >
          {submitting ? (
            "Saving…"
          ) : (
            <>
              <CheckCircle2 size={16} className="mr-1" />
              Confirm & finish check-in
            </>
          )}
        </Button>

        {!allValid && (
          <p className="text-xs text-muted-foreground text-center">
            Fill every required field for each guest to confirm. Your typing
            is auto-saved as you go — anyone you share the link with will
            see what&apos;s already filled.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Pasted into the manifest form when the booking has more than one
 * guest. Lets the booker forward the portal URL to their party so each
 * person can fill their own row from their own phone — instead of the
 * booker typing five passport numbers. Anyone with the link can edit
 * any row (the HMAC token authorizes the whole booking, not a single
 * row), which matches the trust model: the booker chose to share.
 */
function AutosaveIndicator({ status }: { status: "idle" | "saving" | "saved" | "error" }) {
  if (status === "idle") return null;
  const map = {
    saving: { text: "Saving…", className: "text-muted-foreground" },
    saved: { text: "✓ Saved automatically", className: "text-emerald-600" },
    error: { text: "Save failed — your changes will retry on next edit.", className: "text-destructive" },
  } as const;
  const { text, className } = map[status];
  return <p className={`text-xs text-center ${className}`}>{text}</p>;
}

function ShareLink() {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? window.location.href : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied — paste it wherever you chat with the others");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Couldn't copy. Long-press the URL bar and copy manually.");
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap rounded-xl bg-muted/40 px-3 py-2 border border-border/60">
      <Link2 size={16} className="text-muted-foreground shrink-0" />
      <span className="text-xs text-muted-foreground flex-1 min-w-0">
        Share this page with your travelling party so each person can fill
        their own row.
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={copy}
        className="text-xs h-7"
      >
        {copied ? <Check size={12} /> : <Copy size={12} />}
        {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}
