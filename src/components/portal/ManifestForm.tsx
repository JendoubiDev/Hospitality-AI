"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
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

const LOCALE_BCP47: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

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
  { value: "passport", labelKey: "manifest.docPassport" },
  { value: "identity_card", labelKey: "manifest.docIdCard" },
  { value: "drivers_license", labelKey: "manifest.docDriversLicense" },
  { value: "residence_permit", labelKey: "manifest.docResidencePermit" },
] as const;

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
  locale: Locale;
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
  locale,
}: ManifestFormProps) {
  const tt = useMemo(
    () => (key: Parameters<typeof translate>[0]) => translate(key, locale),
    [locale],
  );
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
        toast.error(body.error ?? tt("manifest.toastSaveFailed"));
        return;
      }
      initialSnapshotRef.current = JSON.stringify(guests);
      setAutosaveStatus("saved");
      toast.success(tt("manifest.toastConfirmed"));
      onSubmitted();
    } catch {
      toast.error(tt("manifest.toastNetwork"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex items-center gap-2">
          <Users size={20} className="text-primary shrink-0" />
          <h3 className="text-lg font-bold text-foreground">{tt("manifest.title")}</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          {tt("manifest.intro")}
        </p>

        {/* Booker can forward the same portal link to the rest of the
            party (e.g. WhatsApp). Anyone with the link can fill any row,
            so this avoids a "I have to type all my friends' passport
            numbers" UX. */}
        {expectedHeadcount > 1 && <ShareLink tt={tt} />}

        {guests.map((g, i) => (
          <Card key={g.id ?? `slot-${i}`} className="border-border">
            <CardContent className="space-y-3 pt-5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-foreground">
                  {tt("manifest.guestN").replace("{n}", String(i + 1))}
                </div>
                <div className="flex items-center gap-2">
                  <Label
                    htmlFor={`g-${i}-minor`}
                    className="text-xs text-muted-foreground"
                  >
                    {tt("manifest.minor")}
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
                  <Label htmlFor={`g-${i}-fn`}>{tt("manifest.firstName")}</Label>
                  <Input
                    id={`g-${i}-fn`}
                    value={g.firstName}
                    onChange={(e) => update(i, { firstName: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`g-${i}-ln`}>{tt("manifest.lastName")}</Label>
                  <Input
                    id={`g-${i}-ln`}
                    value={g.lastName}
                    onChange={(e) => update(i, { lastName: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`g-${i}-dob`}>{tt("manifest.dob")}</Label>
                  <DatePicker
                    id={`g-${i}-dob`}
                    value={g.birthDate}
                    onValueChange={(v) => update(i, { birthDate: v })}
                    maxDate={new Date()}
                    locale={LOCALE_BCP47[locale]}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`g-${i}-nat`}>{tt("manifest.nationality")}</Label>
                  <Select
                    value={g.nationality}
                    onValueChange={(v) => update(i, { nationality: v })}
                  >
                    <SelectTrigger id={`g-${i}-nat`}>
                      <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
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
                      <Label htmlFor={`g-${i}-sex`}>{tt("manifest.sex")}</Label>
                      <Select
                        value={g.sex || ""}
                        onValueChange={(v) => update(i, { sex: v })}
                      >
                        <SelectTrigger id={`g-${i}-sex`}>
                          <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
                        </SelectTrigger>
                        <SelectContent position="popper" sideOffset={4}>
                          <SelectItem value="M">{tt("manifest.sexMale")}</SelectItem>
                          <SelectItem value="F">{tt("manifest.sexFemale")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-bpc`}>{tt("manifest.birthPlace")}</Label>
                      <Select
                        value={g.birthPlaceCountry || ""}
                        onValueChange={(v) => update(i, { birthPlaceCountry: v })}
                      >
                        <SelectTrigger id={`g-${i}-bpc`}>
                          <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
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
                      <Label htmlFor={`g-${i}-rc`}>{tt("manifest.residence")}</Label>
                      <Select
                        value={g.residenceCountry || ""}
                        onValueChange={(v) => update(i, { residenceCountry: v })}
                      >
                        <SelectTrigger id={`g-${i}-rc`}>
                          <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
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
                      <Label htmlFor={`g-${i}-dt`}>{tt("manifest.docType")}</Label>
                      <Select
                        value={g.docType || ""}
                        onValueChange={(v) => update(i, { docType: v })}
                      >
                        <SelectTrigger id={`g-${i}-dt`}>
                          <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
                        </SelectTrigger>
                        <SelectContent position="popper" sideOffset={4}>
                          {DOC_TYPES.map((d) => (
                            <SelectItem key={d.value} value={d.value}>
                              {tt(d.labelKey)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-dn`}>{tt("manifest.docNumber")}</Label>
                      <Input
                        id={`g-${i}-dn`}
                        value={g.docNumber || ""}
                        onChange={(e) => update(i, { docNumber: e.target.value })}
                        placeholder="AB1234567"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-dic`}>{tt("manifest.docIssuingCountry")}</Label>
                      <Select
                        value={g.docIssuingCountry || ""}
                        onValueChange={(v) => update(i, { docIssuingCountry: v })}
                      >
                        <SelectTrigger id={`g-${i}-dic`}>
                          <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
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
                    <Label htmlFor={`g-${i}-email`}>{tt("manifest.email")}</Label>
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

        <AutosaveIndicator status={autosaveStatus} tt={tt} />

        <Button
          onClick={submit}
          disabled={!allValid || submitting}
          className="w-full"
        >
          {submitting ? (
            tt("manifest.saving")
          ) : (
            <>
              <CheckCircle2 size={16} className="mr-1" />
              {tt("manifest.confirmFinish")}
            </>
          )}
        </Button>

        {!allValid && (
          <p className="text-xs text-muted-foreground text-center">
            {tt("manifest.fillRequired")}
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
function AutosaveIndicator({
  status,
  tt,
}: {
  status: "idle" | "saving" | "saved" | "error";
  tt: (key: Parameters<typeof translate>[0]) => string;
}) {
  if (status === "idle") return null;
  const map = {
    saving: { text: tt("manifest.saving"), className: "text-muted-foreground" },
    saved: { text: tt("manifest.saved"), className: "text-emerald-600" },
    error: { text: tt("manifest.savedFailed"), className: "text-destructive" },
  } as const;
  const { text, className } = map[status];
  return <p className={`text-xs text-center ${className}`}>{text}</p>;
}

function ShareLink({
  tt,
}: {
  tt: (key: Parameters<typeof translate>[0]) => string;
}) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? window.location.href : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(tt("manifest.copiedToast"));
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error(tt("manifest.copyFailed"));
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap rounded-xl bg-muted/40 px-3 py-2 border border-border/60">
      <Link2 size={16} className="text-muted-foreground shrink-0" />
      <span className="text-xs text-muted-foreground flex-1 min-w-0">
        {tt("manifest.share")}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={copy}
        className="text-xs h-7"
      >
        {copied ? <Check size={12} /> : <Copy size={12} />}
        {copied ? tt("manifest.copied") : tt("manifest.copyLink")}
      </Button>
    </div>
  );
}
