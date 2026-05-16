"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Camera, RotateCcw, AlertTriangle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n/translations";
import {
  type DocFiles,
  type ExtractDocResponse,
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
  onCompleted: (guest: WizardGuest, faceVerdict: "pass" | "fail" | "review" | null) => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);

export function Step1bSelfie({
  bookingId,
  token,
  tt,
  docFiles,
  guestId,
  onBack,
  onCompleted,
}: Step1bSelfieProps) {
  const [selfie, setSelfie] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errored, setErrored] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);

  const validate = (file: File): string | null => {
    if (!ALLOWED_MIME.has(file.type)) return tt("wizard.step1.fileType");
    if (file.size > MAX_FILE_SIZE) return tt("wizard.step1.fileTooLarge");
    return null;
  };

  const handleSelfie = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const err = validate(file);
    if (err) {
      toast.error(err);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelfie(file);
    setPreviewUrl(URL.createObjectURL(file));
    setErrored(false);
  };

  const retake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelfie(null);
    setPreviewUrl(null);
    setErrored(false);
  };

  const submit = async () => {
    if (!selfie) return;
    setSubmitting(true);
    setErrored(false);
    try {
      const form = new FormData();
      form.append("file", docFiles.front);
      if (docFiles.back) form.append("back", docFiles.back);
      form.append("selfie", selfie);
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
      // If extraction failed to find a docType, fall back to the user's
      // explicit choice from Step 1 — they know what they uploaded.
      if (!guest.docType && docFiles.docType) {
        guest.docType = docFiles.docType;
      }
      onCompleted(guest, body.faceMatch?.verdict ?? null);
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
          <h2 className="text-xl font-bold text-foreground">{tt("wizard.selfie.title")}</h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.selfie.subtitle")}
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

        {!previewUrl && (
          <div className="space-y-3">
            <ul className="space-y-1.5 text-sm text-muted-foreground list-disc list-inside">
              <li>{tt("wizard.selfie.tip1")}</li>
              <li>{tt("wizard.selfie.tip2")}</li>
              <li>{tt("wizard.selfie.tip3")}</li>
            </ul>
            <Button
              type="button"
              variant="outline"
              className="w-full h-auto py-4 flex-col gap-1.5"
              onClick={() => cameraRef.current?.click()}
              disabled={submitting}
            >
              <Camera size={20} />
              <span className="text-sm font-medium">{tt("wizard.selfie.takeSelfie")}</span>
              <span className="text-xs text-muted-foreground font-normal">
                {tt("wizard.selfie.takeSelfieDesc")}
              </span>
            </Button>
          </div>
        )}

        <input
          ref={cameraRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          capture="user"
          className="sr-only"
          onChange={(e) => handleSelfie(e.target.files)}
        />

        {previewUrl && selfie && (
          <div className="space-y-3">
            <div className="relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-muted">
              <Image
                src={previewUrl}
                alt={tt("wizard.selfie.previewAlt")}
                fill
                className="object-cover"
                unoptimized
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={retake}
              disabled={submitting}
            >
              <RotateCcw size={14} />
              {tt("wizard.selfie.retake")}
            </Button>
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
            disabled={!selfie || submitting}
            onClick={submit}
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
