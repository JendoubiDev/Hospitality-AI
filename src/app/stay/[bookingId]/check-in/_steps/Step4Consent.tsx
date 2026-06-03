"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { ShieldCheck, Users, FileText, Camera } from "lucide-react";
import { toast } from "sonner";
import { COUNTRIES } from "@/lib/countries";
import type { Locale } from "@/lib/i18n/translations";
import type { WizardGuest } from "../types";

interface Step4ConsentProps {
  bookingId: string;
  token: string;
  locale: Locale;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  guests: WizardGuest[];
  /** Front-of-document file collected in Step1 — used for the preview
   *  thumbnail. Null when the user re-entered the wizard via Edit mode
   *  (no fresh files in memory). */
  docFront: File | null;
  /** First video blob captured in Step1bSelfie — the wizard renders one
   *  selfie frame from it. Null in Edit mode. */
  selfieBlob: Blob | null;
  onBack: () => void;
  onSubmitted: () => void;
}

const LOCALE_BCP47: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

function countryLabel(code: string): string {
  if (!code) return "";
  return COUNTRIES.find((c) => c.code === code)?.name ?? code;
}

function countryFlag(code: string): string {
  if (!code) return "";
  return COUNTRIES.find((c) => c.code === code)?.flag ?? "";
}

export function Step4Consent({
  bookingId,
  token,
  locale,
  tt,
  guests,
  docFront,
  selfieBlob,
  onBack,
  onSubmitted,
}: Step4ConsentProps) {
  const completedGuests = useMemo(
    () => guests.filter((g) => g.firstName !== ""),
    [guests],
  );
  const booker = completedGuests[0] ?? null;

  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const checkboxRowRef = useRef<HTMLDivElement>(null);

  // Object URL for the doc front thumbnail. Created lazily, revoked on unmount.
  const [docUrl, setDocUrl] = useState<string | null>(null);
  // Data URL for the extracted selfie frame.
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!docFront) return;
    const url = URL.createObjectURL(docFront);
    setDocUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [docFront]);

  // Extract first frame from the selfie video blob. We seek to 0.1s (not 0)
  // because some encoders emit a blank initial frame.
  useEffect(() => {
    if (!selfieBlob || selfieBlob.size === 0) return;
    const url = URL.createObjectURL(selfieBlob);
    const video = document.createElement("video");
    video.src = url;
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";

    const draw = () => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 320;
      canvas.height = video.videoHeight || 240;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      setSelfieUrl(canvas.toDataURL("image/jpeg", 0.75));
      URL.revokeObjectURL(url);
    };

    const onSeeked = () => {
      draw();
      video.removeEventListener("seeked", onSeeked);
    };

    video.addEventListener("loadedmetadata", () => {
      try {
        video.currentTime = Math.min(0.1, (video.duration || 1) / 4);
      } catch {
        draw();
      }
    });
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", () => URL.revokeObjectURL(url));

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selfieBlob]);

  const handleConfirmClick = async () => {
    if (!consent) {
      // Nudge the user to the checkbox instead of silently doing nothing.
      // Both feedback channels matter: toast for screen-readers / first-time
      // users, scroll for visual continuity.
      toast.error(tt("wizard.step4.tickFirst"));
      checkboxRowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    await submit();
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      const payload = {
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

  const formatDate = (iso: string): string => {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString(LOCALE_BCP47[locale], {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return iso;
    }
  };

  type DocKey = "passport" | "identity_card" | "drivers_license" | "residence_permit";
  const docTypeLabel = (docType: WizardGuest["docType"]): string => {
    if (!docType) return "";
    const map: Record<DocKey, Parameters<typeof tt>[0]> = {
      passport: "manifest.docPassport",
      identity_card: "manifest.docIdCard",
      drivers_license: "manifest.docDriversLicense",
      residence_permit: "manifest.docResidencePermit",
    };
    return tt(map[docType as DocKey]);
  };

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-foreground">{tt("wizard.step4.title")}</h2>
        </div>

        {/* Identity proof preview: doc photo + selfie frame side by side.
            Only shown for fresh wizard runs (Edit mode lacks blobs). */}
        {(docUrl || selfieUrl) && (
          <div className="grid grid-cols-2 gap-3">
            {docUrl && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <FileText size={12} />
                  {tt("wizard.step4.docPreview")}
                </div>
                <div className="aspect-[4/3] overflow-hidden rounded-lg border border-border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={docUrl} alt="" className="h-full w-full object-cover" />
                </div>
              </div>
            )}
            {selfieUrl && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Camera size={12} />
                  {tt("wizard.step4.selfiePreview")}
                </div>
                <div className="aspect-[4/3] overflow-hidden rounded-lg border border-border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={selfieUrl} alt="" className="h-full w-full object-cover" />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Field summary */}
        <div className="rounded-xl border border-border p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Users size={16} />
            {tt("wizard.step4.summary")}
            <span className="ml-auto text-xs font-normal text-muted-foreground">
              {tt("wizard.step4.guestsCount").replace("{n}", String(completedGuests.length))}
            </span>
          </div>

          {booker && (
            <div className="space-y-1.5 text-sm">
              <p className="font-semibold text-foreground">
                {booker.firstName} {booker.lastName}
                {booker.isMinor && (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    ({tt("manifest.minor")})
                  </span>
                )}
              </p>
              <div className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm text-muted-foreground sm:grid-cols-2">
                <div>
                  <span className="text-foreground/70">{tt("manifest.dob")}:</span>{" "}
                  {formatDate(booker.birthDate)}
                </div>
                <div>
                  <span className="text-foreground/70">{tt("manifest.nationality")}:</span>{" "}
                  {countryFlag(booker.nationality)} {countryLabel(booker.nationality)}
                </div>
                {!booker.isMinor && booker.docType && (
                  <div className="sm:col-span-2">
                    <span className="text-foreground/70">{docTypeLabel(booker.docType)}:</span>{" "}
                    {booker.docNumber}{" "}
                    {booker.docIssuingCountry && (
                      <span className="text-foreground/50">
                        · {countryFlag(booker.docIssuingCountry)} {booker.docIssuingCountry}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {completedGuests.length > 1 && (
            <ul className="space-y-1 border-t border-border pt-2 text-sm">
              {completedGuests.slice(1).map((g) => (
                <li key={g.id} className="text-foreground/80">
                  · {g.firstName} {g.lastName}
                  {g.isMinor && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      ({tt("manifest.minor")})
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* GDPR consent */}
        <Alert variant="info">
          <ShieldCheck size={16} />
          <AlertDescription className="space-y-2">
            <p className="font-medium text-foreground">{tt("wizard.step4.gdprTitle")}</p>
            <p className="text-xs">{tt("wizard.step4.gdprBody")}</p>
          </AlertDescription>
        </Alert>

        <div
          ref={checkboxRowRef}
          className="flex items-start gap-2 rounded-lg border border-border p-3"
        >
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
          <Button
            className="flex-1"
            onClick={handleConfirmClick}
            disabled={submitting}
            aria-disabled={!consent}
          >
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
