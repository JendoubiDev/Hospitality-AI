"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import type { t as translate } from "@/lib/i18n/translations";

type Tt = (key: Parameters<typeof translate>[0]) => string;

interface Props {
  bookingId: string;
  token: string;
  guest: {
    id: string;
    name: string;
    firstName?: string | null;
    lastName?: string | null;
    birthDate?: string | null;
    nationality?: string | null;
    sex?: string | null;
  };
  isMinor: boolean;
  tt: Tt;
  onClose: () => void;
  onSubmitted: () => void;
}

export function CompileSelfModal({
  bookingId,
  token,
  guest,
  isMinor,
  tt,
  onClose,
  onSubmitted,
}: Props) {
  // Pre-fill from existing row when reopening for edit. Falls back to
  // sensible defaults when the modal is opened for fresh entry.
  const [firstName, setFirstName] = useState(guest.firstName ?? "");
  const [lastName, setLastName] = useState(guest.lastName ?? "");
  const [birthDate, setBirthDate] = useState(guest.birthDate ?? "");
  const [nationality, setNationality] = useState(
    (guest.nationality ?? "IT").toUpperCase(),
  );
  const [sex, setSex] = useState<"M" | "F" | "">(
    guest.sex === "M" || guest.sex === "F" ? guest.sex : "",
  );
  const [docNumber, setDocNumber] = useState("");
  const [docType, setDocType] = useState<string>("passport");
  const [docCountry, setDocCountry] = useState("IT");
  const [disclaimer, setDisclaimer] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit =
    !!firstName &&
    !!lastName &&
    !!birthDate &&
    !!nationality &&
    (isMinor || disclaimer);

  async function handleSubmit() {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const guestPayload: Record<string, unknown> = {
        firstName,
        lastName,
        birthDate,
        nationality,
        sex: sex || undefined,
      };
      if (!isMinor) {
        guestPayload.docType = docType;
        guestPayload.docNumber = docNumber;
        guestPayload.docIssuingCountry = docCountry;
      }
      const body: Record<string, unknown> = { guest: guestPayload };
      if (!isMinor) body.disclaimerAccepted = true;
      const res = await fetch(
        `/api/stay/${bookingId}/guests/${guest.id}/fill?token=${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        toast.error(json.error ?? tt("guests.fill.errorToast"));
        return;
      }
      toast.success(tt("guests.fill.savedToast"));
      onSubmitted();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {(isMinor
              ? tt("guests.fill.title.minor")
              : tt("guests.fill.title.adult")
            ).replace("{name}", guest.name)}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {(isMinor
            ? tt("guests.fill.subtitle.minor")
            : tt("guests.fill.subtitle.adult")
          ).replace("{name}", guest.name)}
        </p>
        <div className="space-y-3 mt-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>{tt("guests.fill.firstName")}</Label>
              <Input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>
            <div>
              <Label>{tt("guests.fill.lastName")}</Label>
              <Input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>{tt("guests.fill.birthDate")}</Label>
              <Input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            </div>
            <div>
              <Label>{tt("guests.fill.nationality")}</Label>
              <Input
                value={nationality}
                onChange={(e) => setNationality(e.target.value.toUpperCase())}
                maxLength={2}
              />
            </div>
          </div>
          <div>
            <Label>{tt("guests.fill.sex")}</Label>
            <Select
              value={sex === "" ? undefined : sex}
              onValueChange={(v) => setSex(v as "M" | "F")}
            >
              <SelectTrigger>
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="M">{tt("guests.fill.sexMale")}</SelectItem>
                <SelectItem value="F">{tt("guests.fill.sexFemale")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {!isMinor && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>{tt("guests.fill.docType")}</Label>
                  <Select value={docType} onValueChange={setDocType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="passport">{tt("guests.fill.docPassport")}</SelectItem>
                      <SelectItem value="identity_card">{tt("guests.fill.docIdCard")}</SelectItem>
                      <SelectItem value="drivers_license">{tt("guests.fill.docDriversLicense")}</SelectItem>
                      <SelectItem value="residence_permit">{tt("guests.fill.docResidencePermit")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{tt("guests.fill.docNumber")}</Label>
                  <Input
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label>{tt("guests.fill.docCountry")}</Label>
                <Input
                  value={docCountry}
                  onChange={(e) =>
                    setDocCountry(e.target.value.toUpperCase())
                  }
                  maxLength={2}
                />
              </div>
              <label className="flex items-start gap-2 text-sm text-muted-foreground cursor-pointer">
                <Checkbox
                  checked={disclaimer}
                  onCheckedChange={(v) => setDisclaimer(v === true)}
                  className="mt-0.5"
                />
                <span>
                  {tt("guests.fill.disclaimer").replace("{name}", guest.name)}
                </span>
              </label>
            </>
          )}
        </div>
        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {tt("guests.fill.cancel")}
          </Button>
          <Button disabled={!canSubmit || submitting} onClick={handleSubmit}>
            {tt("guests.fill.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
