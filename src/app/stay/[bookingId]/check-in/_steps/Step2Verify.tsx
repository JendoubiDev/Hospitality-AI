"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sparkles } from "lucide-react";
import type { Locale } from "@/lib/i18n/translations";
import {
  type WizardGuest,
  isGuestComplete,
} from "../types";

// Country list mirrors the manifest form. Identifier in DB stays English,
// label is the country name + flag. Could be extracted to a shared util
// in a follow-up.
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

const LOCALE_BCP47: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

interface Step2VerifyProps {
  locale: Locale;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  guest: WizardGuest;
  onChange: (guest: WizardGuest) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function Step2Verify({
  locale,
  tt,
  guest,
  onChange,
  onBack,
  onContinue,
}: Step2VerifyProps) {
  const hasExtraction = guest.extractedSnapshot !== null;
  const valid = isGuestComplete(guest);

  const update = (patch: Partial<WizardGuest>) => onChange({ ...guest, ...patch });

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-foreground">{tt("wizard.step2.title")}</h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.step2.subtitle")}
          </p>
        </div>

        {hasExtraction && (
          <Badge variant="success" className="gap-1.5">
            <Sparkles size={12} />
            {tt("wizard.step2.extractedBadge")}
          </Badge>
        )}

        {/* Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="fname">{tt("manifest.firstName")}</Label>
            <Input
              id="fname"
              value={guest.firstName}
              onChange={(e) => update({ firstName: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lname">{tt("manifest.lastName")}</Label>
            <Input
              id="lname"
              value={guest.lastName}
              onChange={(e) => update({ lastName: e.target.value })}
            />
          </div>
        </div>

        {/* DOB + Nationality */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="dob">{tt("manifest.dob")}</Label>
            <DatePicker
              id="dob"
              value={guest.birthDate}
              onValueChange={(v) => update({ birthDate: v })}
              maxDate={new Date()}
              locale={LOCALE_BCP47[locale]}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nat">{tt("manifest.nationality")}</Label>
            <Select
              value={guest.nationality}
              onValueChange={(v) => update({ nationality: v })}
            >
              <SelectTrigger id="nat">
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

        {/* Adult-only fields */}
        {!guest.isMinor && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sex">{tt("manifest.sex")}</Label>
                <Select
                  value={guest.sex || ""}
                  onValueChange={(v) => update({ sex: v as "M" | "F" })}
                >
                  <SelectTrigger id="sex">
                    <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent position="popper" sideOffset={4}>
                    <SelectItem value="M">{tt("manifest.sexMale")}</SelectItem>
                    <SelectItem value="F">{tt("manifest.sexFemale")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bpc">{tt("manifest.birthPlace")}</Label>
                <Select
                  value={guest.birthPlaceCountry || ""}
                  onValueChange={(v) => update({ birthPlaceCountry: v })}
                >
                  <SelectTrigger id="bpc">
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
                <Label htmlFor="rc">{tt("manifest.residence")}</Label>
                <Select
                  value={guest.residenceCountry || ""}
                  onValueChange={(v) => update({ residenceCountry: v })}
                >
                  <SelectTrigger id="rc">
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
                <Label htmlFor="dt">{tt("manifest.docType")}</Label>
                <Select
                  value={guest.docType || ""}
                  onValueChange={(v) => update({ docType: v as WizardGuest["docType"] })}
                >
                  <SelectTrigger id="dt">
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
                <Label htmlFor="dn">{tt("manifest.docNumber")}</Label>
                <Input
                  id="dn"
                  value={guest.docNumber}
                  onChange={(e) => update({ docNumber: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dic">{tt("manifest.docIssuingCountry")}</Label>
                <Select
                  value={guest.docIssuingCountry || ""}
                  onValueChange={(v) => update({ docIssuingCountry: v })}
                >
                  <SelectTrigger id="dic">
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
          </>
        )}

        {/* Navigation row */}
        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={onBack}>
            {tt("wizard.back")}
          </Button>
          <Button className="flex-1" onClick={onContinue} disabled={!valid}>
            {tt("wizard.continue")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
