"use client";

import { useEffect, useMemo } from "react";
import { useBookingStore, type AdditionalGuest } from "../store";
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
import { Users, X } from "lucide-react";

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

export default function GuestListStep() {
  const {
    adults,
    children: childrenCount,
    additionalGuests,
    setAdditionalGuests,
    next,
    checkIn,
  } = useBookingStore();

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
          birthDate: "",
          nationality: "",
          email: isAdultSlot ? "" : undefined,
          isMinor: !isAdultSlot,
          parentRef: !isAdultSlot ? "self" : undefined,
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

  // All adult rows must have name (≥2 chars after trim, mirrors the
  // server's Zod constraint) + DOB + nationality + email. Minor rows
  // skip email. The booker's own data is validated in GuestInfo.
  // Without the trim+length check the Continue button would activate
  // on a 1-char name, the user would proceed, and the API rejection
  // would surface as the raw Zod "Too small" message in ReviewStep.
  const canContinue = additionalGuests.every((g) => {
    if (!g.fullName || g.fullName.trim().length < 2) return false;
    if (!g.birthDate || !g.nationality) return false;
    if (!g.isMinor && !g.email) return false;
    return true;
  });

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <div className="flex items-center gap-2 mb-1">
          <Users size={20} className="text-primary shrink-0" />
          <h2 className="text-xl font-bold text-foreground">Guest manifest</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-5">
          Italian law requires every overnight guest to be registered. Adults
          will receive a private link by email to upload their ID; minors
          only need their date of birth and nationality.
        </p>

        <div className="space-y-3">
          {additionalGuests.map((g, i) => (
            <Card key={i}>
              <CardContent className="space-y-3">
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-name`}>Full name</Label>
                    <Input
                      id={`g-${i}-name`}
                      value={g.fullName}
                      onChange={(e) => updateGuest(i, { fullName: e.target.value })}
                      placeholder="Mario Rossi"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-dob`}>Date of birth</Label>
                    <Input
                      id={`g-${i}-dob`}
                      type="date"
                      max={new Date().toISOString().slice(0, 10)}
                      value={g.birthDate}
                      onChange={(e) => updateGuest(i, { birthDate: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor={`g-${i}-nat`}>Nationality</Label>
                    <Select
                      value={g.nationality}
                      onValueChange={(v) => updateGuest(i, { nationality: v })}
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
                  {!g.isMinor && (
                    <div className="space-y-1.5">
                      <Label htmlFor={`g-${i}-email`}>Email</Label>
                      <Input
                        id={`g-${i}-email`}
                        type="email"
                        value={g.email ?? ""}
                        onChange={(e) => updateGuest(i, { email: e.target.value })}
                        placeholder="adult@example.com"
                      />
                    </div>
                  )}
                </div>

                {g.isMinor && (
                  <p className="text-xs text-muted-foreground">
                    Minors don&apos;t receive an upload link. The parent (you) covers
                    them in their own document.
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
          Continue
        </Button>
      </div>
    </div>
  );
}
