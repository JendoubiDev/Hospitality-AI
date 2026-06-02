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
import { toast } from "sonner";
import type { t as translate } from "@/lib/i18n/translations";

type Tt = (key: Parameters<typeof translate>[0]) => string;

interface Props {
  bookingId: string;
  token: string;
  guest: { id: string; name: string };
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
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [nationality, setNationality] = useState("IT");
  const [sex, setSex] = useState<"M" | "F" | "">("");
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
              <Label>Nome</Label>
              <Input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>
            <div>
              <Label>Cognome</Label>
              <Input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Data di nascita</Label>
              <Input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            </div>
            <div>
              <Label>Nazionalità (ISO-2)</Label>
              <Input
                value={nationality}
                onChange={(e) => setNationality(e.target.value.toUpperCase())}
                maxLength={2}
              />
            </div>
          </div>
          <div>
            <Label>Sesso</Label>
            <select
              value={sex}
              onChange={(e) => setSex(e.target.value as "M" | "F" | "")}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">—</option>
              <option value="M">M</option>
              <option value="F">F</option>
            </select>
          </div>
          {!isMinor && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Tipo documento</Label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="passport">Passaporto</option>
                    <option value="identity_card">Carta d&apos;identità</option>
                    <option value="drivers_license">Patente</option>
                    <option value="residence_permit">
                      Permesso di soggiorno
                    </option>
                  </select>
                </div>
                <div>
                  <Label>Numero documento</Label>
                  <Input
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label>Paese emissione (ISO-2)</Label>
                <Input
                  value={docCountry}
                  onChange={(e) =>
                    setDocCountry(e.target.value.toUpperCase())
                  }
                  maxLength={2}
                />
              </div>
              <label className="flex items-start gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={disclaimer}
                  onChange={(e) => setDisclaimer(e.target.checked)}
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
