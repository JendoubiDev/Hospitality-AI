"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import type { Locale } from "@/lib/i18n/translations";
import { VideoSelfieCapture } from "@/components/portal/VideoSelfieCapture";
import {
  type DocFiles,
  type ExtractDocResponse,
  type VerificationData,
  type WizardGuest,
  guestFromExtraction,
  emptyGuest,
} from "../types";

interface Step1bSelfieProps {
  bookingId: string;
  token: string;
  locale: Locale;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  docFiles: DocFiles;
  guestId: string | undefined;
  onBack: () => void;
  /**
   * Called after successful extract-doc.
   * verification contains face/liveness scores from extract-doc — forwarded
   * through wizard state so manifest PATCH can persist them on the
   * booking_guests row (which doesn't exist until consent step).
   * videoBlob is the raw 3-second recording for Step5Save storage.
   */
  onCompleted: (
    guest: WizardGuest,
    verification: VerificationData | null,
    videoBlob: Blob | null,
  ) => void;
}

export function Step1bSelfie({
  bookingId,
  token,
  locale,
  tt,
  docFiles,
  guestId,
  onBack,
  onCompleted,
}: Step1bSelfieProps) {
  // frame = JPEG for extract-doc / Didit face match
  // videoBlob = raw WebM for storage in Step5Save
  const [frame, setFrame] = useState<File | null>(null);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errored, setErrored] = useState(false);

  const handleCapture = (capturedFrame: File, capturedVideo: Blob) => {
    setFrame(capturedFrame);
    setVideoBlob(capturedVideo);
    setErrored(false);
  };

  const submit = async () => {
    if (!frame) return;
    setSubmitting(true);
    setErrored(false);
    try {
      const form = new FormData();
      form.append("file", docFiles.front);
      if (docFiles.back) form.append("back", docFiles.back);
      form.append("selfie", frame);
      if (guestId) form.append("guestId", guestId);
      const res = await fetch(
        `/api/stay/${bookingId}/extract-doc?token=${encodeURIComponent(token)}`,
        { method: "POST", body: form },
      );
      if (!res.ok) {
        setErrored(true);
        return;
      }
      const body = (await res.json()) as ExtractDocResponse;
      const nonNull = Object.values(body.extracted).filter(Boolean).length;
      const guest =
        nonNull === 0 && body.confidence === "low"
          ? { ...emptyGuest(), docType: docFiles.docType }
          : guestFromExtraction(body);
      // Fall back to the user's explicit docType choice if AI couldn't detect it.
      if (!guest.docType && docFiles.docType) {
        guest.docType = docFiles.docType;
      }
      const verification: VerificationData | null =
        body.faceMatch !== null || body.liveness !== null
          ? { faceMatch: body.faceMatch ?? null, liveness: body.liveness ?? null }
          : null;
      onCompleted(guest, verification, videoBlob);
    } catch {
      setErrored(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-foreground">
            {tt("wizard.selfie.videoTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.selfie.videoSubtitle")}
          </p>
        </div>

        <Alert>
          <ShieldCheck size={16} />
          <AlertTitle className="text-xs font-medium uppercase tracking-wider">
            {tt("wizard.selfie.whyTitle")}
          </AlertTitle>
          <AlertDescription className="text-xs">
            {tt("wizard.selfie.whyBody")}
          </AlertDescription>
        </Alert>

        {!frame && (
          <div className="space-y-3">
            <ul className="space-y-1.5 text-sm text-muted-foreground list-disc list-inside">
              <li>{tt("wizard.selfie.tip1")}</li>
              <li>{tt("wizard.selfie.tip2")}</li>
              <li>{tt("wizard.selfie.tip3")}</li>
            </ul>
            <VideoSelfieCapture
              tt={tt}
              locale={locale}
              onCapture={handleCapture}
            />
          </div>
        )}

        {/* Once a frame is captured, show the captured indicator + submit button */}
        {frame && (
          <div className="rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-800 flex items-center gap-2">
            <ShieldCheck size={16} className="shrink-0 text-green-600" />
            {tt("wizard.selfie.videoReview")}
          </div>
        )}

        {errored && (
          <Alert variant="warning">
            <AlertTriangle size={16} />
            <AlertDescription>
              {tt("wizard.selfie.failed")}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <Button
            className="w-full"
            disabled={!frame || submitting}
            onClick={() => void submit()}
          >
            {submitting ? (
              <>
                <Spinner className="h-4 w-4" />
                {tt("wizard.selfie.processing")}
              </>
            ) : (
              tt("wizard.continue")
            )}
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            onClick={onBack}
            disabled={submitting}
          >
            {tt("wizard.back")}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground text-center">
          {tt("wizard.selfie.legalHint")}
        </p>
      </CardContent>
    </Card>
  );
}
