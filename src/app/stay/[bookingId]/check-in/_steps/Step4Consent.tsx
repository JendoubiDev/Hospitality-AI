"use client";

import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import type { WizardGuest } from "../types";

interface Step4ConsentProps {
  bookingId: string;
  token: string;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  guests: WizardGuest[];
  onBack: () => void;
  onSubmitted: () => void;
}

export function Step4Consent({
  bookingId,
  token,
  tt,
  guests,
  onBack,
  onSubmitted,
}: Step4ConsentProps) {
  const completedGuests = useMemo(() => guests.filter((g) => g.firstName !== ""), [guests]);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!consent) return;
    setSubmitting(true);
    try {
      // Map wizard guests onto the manifest PATCH contract. The BE accepts
      // extractedFields + documentId in the same payload so the AI snapshot
      // and the user-validated columns land in one round-trip.
      // Only send guests the booker completed in the wizard. Companions submit
      // their own data via /guest-doc/[token] — sending empty slots here would
      // create phantom compliance records.
      const payload = {
        // `final: true` tells the manifest endpoint this is the wizard's
        // final submission — stamps precheckin_completed_at + fires host push.
        final: true,
        guests: completedGuests.map((g) => ({
          id: g.id,
          isMinor: g.isMinor,
          firstName: g.firstName,
          lastName: g.lastName,
          sex: g.sex || undefined,
          birthDate: g.birthDate,
          nationality: g.nationality,
          birthPlaceCountry: g.birthPlaceCountry || undefined,
          residenceCountry: g.residenceCountry || undefined,
          docType: g.docType || undefined,
          docNumber: g.docNumber || undefined,
          docIssuingCountry: g.docIssuingCountry || undefined,
          email: g.email || undefined,
          extractedFields: g.extractedSnapshot ?? undefined,
          documentId: g.documentId ?? undefined,
          // Forward face/liveness scores so manifest PATCH can persist them.
          // Server recomputes face_verified from scores — never trusts client boolean.
          faceMatchScore: g.verification?.faceMatch?.score,
          faceMatchVerdict: g.verification?.faceMatch?.verdict,
          livenessScore: g.verification?.liveness?.score,
          livenessVerdict: g.verification?.liveness?.verdict,
        })),
      };
      const res = await fetch(
        `/api/stay/${bookingId}/manifest?token=${encodeURIComponent(token)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        // 422 = companions haven't uploaded yet (manifest gate). Show a
        // specific message so the booker knows what to do next.
        if (res.status === 422) {
          toast.error(tt("wizard.step4.companionsPending"), { duration: 8000 });
        } else {
          toast.error(body.error ?? tt("manifest.toastSaveFailed"));
        }
        return;
      }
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
      <CardContent className="space-y-5 pt-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-foreground">{tt("wizard.step4.title")}</h2>
        </div>

        {/* Summary */}
        <div className="rounded-xl border border-border p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Users size={16} />
            {tt("wizard.step4.summary")}
          </div>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.step4.guestsCount").replace("{n}", String(completedGuests.length))}
          </p>
          <ul className="text-sm text-foreground space-y-1 pt-1">
            {completedGuests.map((g, i) => (
              <li key={g.id} className="flex items-center gap-2">
                <span className="text-muted-foreground">{i + 1}.</span>
                <span>
                  {g.firstName} {g.lastName}
                  {g.isMinor && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      ({tt("manifest.minor")})
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* GDPR consent */}
        <Alert variant="info">
          <ShieldCheck size={16} />
          <AlertDescription className="space-y-2">
            <p className="font-medium text-foreground">{tt("wizard.step4.gdprTitle")}</p>
            <p className="text-xs">{tt("wizard.step4.gdprBody")}</p>
          </AlertDescription>
        </Alert>

        <div className="flex items-start gap-2">
          <Checkbox
            id="gdpr"
            checked={consent}
            onCheckedChange={(v) => setConsent(v === true)}
          />
          <Label htmlFor="gdpr" className="text-sm leading-relaxed cursor-pointer">
            {tt("wizard.step4.gdprCheckbox")}
          </Label>
        </div>

        {/* Navigation */}
        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={onBack} disabled={submitting}>
            {tt("wizard.back")}
          </Button>
          <Button className="flex-1" onClick={submit} disabled={!consent || submitting}>
            {submitting ? (
              <>
                <Spinner className="h-4 w-4" />
                {tt("wizard.step4.submitting")}
              </>
            ) : (
              tt("wizard.step4.submit")
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
