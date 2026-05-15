"use client";

import { useEffect, useMemo } from "react";
import { useBookingStore, type AdditionalGuest } from "../store";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Users } from "lucide-react";

// Reuse the same country list as the phone prefix selector to avoid
// shipping yet another locale dataset. Covers EU + IT + nearby — fine
// for the pilot host (Italian agriturismo); we'll widen post-launch.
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
  { value: "identity_card", label: "Identity card" },
  { value: "drivers_license", label: "Driver's license" },
  { value: "residence_permit", label: "Residence permit" },
] as const;

/**
 * Compute is_minor relative to the booking's check-in date — a guest
 * who turns 18 between booking and arrival is recorded as adult so the
 * email-link flow can reach them. Comuni accept either "age at
 * booking" or "age at check-in"; we standardize on check-in.
 */
function isMinorOnDate(birthDate: string, checkIn: string): boolean {
  if (!birthDate || !checkIn) return false;
  const dob = new Date(birthDate);
  const ci = new Date(checkIn);
  if (isNaN(dob.getTime()) || isNaN(ci.getTime())) return false;
  let age = ci.getFullYear() - dob.getFullYear();
  const m = ci.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && ci.getDate() < dob.getDate())) age--;
  return age < 18;
}

/** Derive full_name from split fields when both are present. */
function deriveFullName(firstName: string | undefined, lastName: string | undefined, fallback: string): string {
  if (firstName?.trim() && lastName?.trim()) {
    return `${firstName.trim()} ${lastName.trim()}`;
  }
  return fallback;
}

export default function GuestListStep() {
  const {
    adults,
    children: childrenCount,
    additionalGuests,
    setAdditionalGuests,
    next,
    checkIn,
  } = useBookingStore();
  const locale: Locale = (() => {
    if (typeof window === "undefined") return "en";
    const saved = localStorage.getItem("locale") as Locale | null;
    return saved && ["en", "it", "de", "fr"].includes(saved) ? saved : "en";
  })();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  // Booker is one of the adults already; the manifest beyond them is
  // (adults - 1) more adults + childrenCount minors.
  const expectedAdditional = Math.max(0, adults - 1) + childrenCount;
  const checkInISO = useMemo(
    () => (checkIn ? checkIn.toISOString().slice(0, 10) : ""),
    [checkIn],
  );

  // Sync the array length to the declared party size when the user
  // navigates here (e.g. they bumped the adult count after a back).
  useEffect(() => {
    if (additionalGuests.length === expectedAdditional) return;
    if (additionalGuests.length < expectedAdditional) {
      const toAdd: AdditionalGuest[] = [];
      for (let i = additionalGuests.length; i < expectedAdditional; i++) {
        // First (adults-1) entries are adults, the rest are minors —
        // but we let the user override per-row via the DOB. The default
        // is just a hint, not a constraint.
        const isAdultSlot = i < Math.max(0, adults - 1);
        toAdd.push({
          fullName: "",
          firstName: "",
          lastName: "",
          birthDate: "",
          nationality: "",
          email: isAdultSlot ? "" : undefined,
          isMinor: !isAdultSlot,
          parentRef: !isAdultSlot ? "self" : undefined,
          sex: "",
          birthPlaceCountry: "",
          residenceCountry: "",
          docType: "",
          docNumber: "",
          docIssuingCountry: "",
        });
      }
      setAdditionalGuests([...additionalGuests, ...toAdd]);
    } else {
      setAdditionalGuests(additionalGuests.slice(0, expectedAdditional));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expectedAdditional]);

  const updateGuest = (index: number, patch: Partial<AdditionalGuest>) => {
    const updated = additionalGuests.map((g, i) => {
      if (i !== index) return g;
      const merged = { ...g, ...patch };
      // Auto-derive fullName from split fields
      if (patch.firstName !== undefined || patch.lastName !== undefined) {
        merged.fullName = deriveFullName(
          merged.firstName,
          merged.lastName,
          merged.fullName,
        );
      }
      // Auto-flip isMinor based on DOB + check-in. If the user
      // explicitly overrode (e.g. because of a comune-specific rule)
      // they can change it again with the dropdown after.
      if (patch.birthDate && checkInISO) {
        merged.isMinor = isMinorOnDate(patch.birthDate, checkInISO);
        if (merged.isMinor) {
          merged.email = undefined;
          merged.parentRef = merged.parentRef ?? "self";
        }
      }
      return merged;
    });
    setAdditionalGuests(updated);
  };

  // All adult rows must have name (first+last each ≥1 char, or fullName ≥2
  // chars for backward-compat) + DOB + nationality + email. Minor rows
  // skip email. The booker's own data is validated in GuestInfo.
  const canContinue = additionalGuests.every((g) => {
    // Name: either both first+last filled, or legacy fullName ≥2 chars
    const nameOk =
      (g.firstName && g.firstName.trim().length >= 1 &&
       g.lastName && g.lastName.trim().length >= 1) ||
      (g.fullName && g.fullName.trim().length >= 2);
    if (!nameOk) return false;
    if (!g.birthDate || !g.nationality) return false;
    if (!g.isMinor && !g.email) return false;
    // Cross-field: doc number required when doc type is selected
    if (g.docType && !g.docNumber?.trim()) return false;
    return true;
  });

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <div className="flex items-center gap-2 mb-1">
          <Users size={20} className="text-primary shrink-0" />
          <h2 className="text-xl font-bold text-foreground">{tt("widget.guestList.title")}</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-5">
          Italian law requires every overnight guest to be registered. Adults
          will receive a private link by email to upload their ID; minors
          only need their date of birth and nationality.
        </p>

        <div className="space-y-3">
          {additionalGuests.map((g, i) => (
            <Card key={i}>
              <CardContent className="space-y-4">
                {/* Guest header */}
                <div className="flex items-center justify-between">
                  <div className="text-sm font-medium text-foreground">
                    Guest {i + 2}
                    {g.isMinor && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        (minor — under 18 on check-in)
                      </span>
                    )}
                  </div>
                </div>

                {/* First name + Last name */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-fname`}>{tt("manifest.firstName")}</Label>
                    <Input
                      id={`g-${i}-fname`}
                      value={g.firstName ?? ""}
                      onChange={(e) =>
                        updateGuest(i, { firstName: e.target.value })
                      }
                      placeholder="Mario"
                      autoComplete="given-name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-lname`}>{tt("manifest.lastName")}</Label>
                    <Input
                      id={`g-${i}-lname`}
                      value={g.lastName ?? ""}
                      onChange={(e) =>
                        updateGuest(i, { lastName: e.target.value })
                      }
                      placeholder="Rossi"
                      autoComplete="family-name"
                    />
                  </div>
                </div>

                {/* Sex */}
                <div className="space-y-1.5">
                  <Label>{tt("manifest.sex")}</Label>
                  <RadioGroup
                    value={g.sex ?? ""}
                    onValueChange={(v) =>
                      updateGuest(i, { sex: v as "M" | "F" })
                    }
                    className="flex gap-6"
                  >
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="M" id={`g-${i}-sex-m`} />
                      <Label htmlFor={`g-${i}-sex-m`} className="cursor-pointer font-normal">
                        {tt("manifest.sexMale")}
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="F" id={`g-${i}-sex-f`} />
                      <Label htmlFor={`g-${i}-sex-f`} className="cursor-pointer font-normal">
                        {tt("manifest.sexFemale")}
                      </Label>
                    </div>
                  </RadioGroup>
                </div>

                {/* DOB + Nationality */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-dob`}>{tt("manifest.dob")}</Label>
                    <DatePicker
                      id={`g-${i}-dob`}
                      value={g.birthDate}
                      onValueChange={(v) => updateGuest(i, { birthDate: v })}
                      maxDate={new Date()}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-nat`}>{tt("manifest.nationality")}</Label>
                    <Select
                      value={g.nationality}
                      onValueChange={(v) => updateGuest(i, { nationality: v })}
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

                {/* Country of birth + Country of residence */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-bpc`}>{tt("manifest.birthPlace")}</Label>
                    <Select
                      value={g.birthPlaceCountry ?? ""}
                      onValueChange={(v) =>
                        updateGuest(i, { birthPlaceCountry: v })
                      }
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
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-rc`}>{tt("manifest.residence")}</Label>
                    <Select
                      value={g.residenceCountry ?? ""}
                      onValueChange={(v) =>
                        updateGuest(i, { residenceCountry: v })
                      }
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
                </div>

                {/* Email (adults only) */}
                {!g.isMinor && (
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-email`}>{tt("widget.guestInfo.email")}</Label>
                    <Input
                      id={`g-${i}-email`}
                      type="email"
                      value={g.email ?? ""}
                      onChange={(e) =>
                        updateGuest(i, { email: e.target.value })
                      }
                      placeholder="adult@example.com"
                      autoComplete="email"
                    />
                  </div>
                )}

                {/* Identity document section — adults only */}
                {!g.isMinor && (
                  <div className="space-y-3 pt-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Identity document{" "}
                      <span className="normal-case font-normal">
                        (required for police registration)
                      </span>
                    </p>

                    {/* Document type */}
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-dtype`}>{tt("manifest.docType")}</Label>
                      <Select
                        value={g.docType ?? ""}
                        onValueChange={(v) =>
                          updateGuest(i, {
                            docType: v as AdditionalGuest["docType"],
                          })
                        }
                      >
                        <SelectTrigger id={`g-${i}-dtype`}>
                          <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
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

                    {/* Document number + issuing country — shown when doc type is set */}
                    {g.docType && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor={`g-${i}-dnum`}>{tt("manifest.docNumber")}</Label>
                          <Input
                            id={`g-${i}-dnum`}
                            value={g.docNumber ?? ""}
                            onChange={(e) =>
                              updateGuest(i, { docNumber: e.target.value })
                            }
                            placeholder="AB1234567"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`g-${i}-dic`}>{tt("manifest.docIssuingCountry")}</Label>
                          <Select
                            value={g.docIssuingCountry ?? ""}
                            onValueChange={(v) =>
                              updateGuest(i, { docIssuingCountry: v })
                            }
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
                    )}
                  </div>
                )}

                {/* Minor notice */}
                {g.isMinor && (
                  <p className="text-xs text-muted-foreground">
                    Minors don&apos;t receive an upload link. The parent (you)
                    covers them in their own document.
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {expectedAdditional === 0 && (
          <p className="text-sm text-muted-foreground">
            You&apos;re traveling solo — no additional guests to register.
          </p>
        )}
      </div>

      <div className="border-t border-border px-6 py-4 bg-card">
        <Button
          onClick={next}
          disabled={!canContinue}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          {tt("widget.common.continue")}
        </Button>
      </div>
    </div>
  );
}
