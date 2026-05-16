"use client";

import { useState } from "react";
import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n/translations";
import { CameraCapture } from "@/components/portal/CameraCapture";
import { type DocFiles, emptyGuest } from "../types";

type DocType = "passport" | "identity_card" | "drivers_license" | "residence_permit";

interface Step1UploadProps {
  bookingId: string;
  token: string;
  locale: Locale;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  initial: DocFiles | null;
  onContinue: (files: DocFiles) => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);

const TWO_SIDED: Set<DocType> = new Set(["identity_card", "residence_permit"]);

const DOC_TYPE_KEYS: Record<DocType, string> = {
  passport: "manifest.docPassport",
  identity_card: "manifest.docIdCard",
  drivers_license: "manifest.docDriversLicense",
  residence_permit: "manifest.docResidencePermit",
};

export function Step1Upload({
  tt,
  locale,
  initial,
  onContinue,
}: Step1UploadProps) {
  const [docType, setDocType] = useState<DocType | "">(
    (initial?.docType as DocType | "") ?? "",
  );
  const [frontFile, setFrontFile] = useState<File | null>(initial?.front ?? null);
  const [backFile, setBackFile] = useState<File | null>(initial?.back ?? null);

  const validate = (file: File): string | null => {
    if (!ALLOWED_MIME.has(file.type)) return tt("wizard.step1.fileType");
    if (file.size > MAX_FILE_SIZE) return tt("wizard.step1.fileTooLarge");
    return null;
  };

  const acceptFile = (file: File, side: "front" | "back") => {
    const err = validate(file);
    if (err) {
      toast.error(err);
      return;
    }
    if (side === "front") setFrontFile(file);
    else setBackFile(file);
  };

  const requiresBack = docType && TWO_SIDED.has(docType as DocType);
  const canContinue = !!docType && !!frontFile && (!requiresBack || !!backFile);

  const handleContinue = () => {
    if (!docType || !frontFile) return;
    onContinue({
      docType,
      front: frontFile,
      back: requiresBack ? backFile : null,
    });
  };

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-foreground">{tt("wizard.step1.title")}</h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.step1.subtitle")}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="docType">{tt("wizard.step1.docType")}</Label>
          <Select value={docType} onValueChange={(v) => setDocType(v as DocType)}>
            <SelectTrigger id="docType">
              <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
            </SelectTrigger>
            <SelectContent position="popper" sideOffset={4}>
              {(Object.keys(DOC_TYPE_KEYS) as DocType[]).map((dt) => (
                <SelectItem key={dt} value={dt}>
                  {tt(DOC_TYPE_KEYS[dt] as Parameters<typeof import("@/lib/i18n/translations").t>[0])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">{tt("wizard.step1.docTypeHint")}</p>
        </div>

        {docType && (
          <DocSlot
            tt={tt}
            locale={locale}
            label={tt("wizard.step1.frontPhoto")}
            file={frontFile}
            onCapture={(f) => acceptFile(f, "front")}
            onRemove={() => setFrontFile(null)}
          />
        )}

        {docType && requiresBack && frontFile && (
          <DocSlot
            tt={tt}
            locale={locale}
            label={tt("wizard.step1.backPhoto")}
            hint={tt("wizard.step1.backRequired")}
            file={backFile}
            onCapture={(f) => acceptFile(f, "back")}
            onRemove={() => setBackFile(null)}
          />
        )}

        <div className="pt-1">
          <Button
            className="w-full"
            disabled={!canContinue}
            onClick={handleContinue}
          >
            {tt("wizard.continue")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface DocSlotProps {
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  locale: Locale;
  label: string;
  hint?: string;
  file: File | null;
  onCapture: (file: File) => void;
  onRemove: () => void;
}

/**
 * Single side of the document upload. Two visual states:
 *   - empty (no file)    → CameraCapture inline (live preview + buttons)
 *   - filled (file set)  → preview thumbnail + label + remove
 *
 * The CameraCapture instance is unmounted when filled, which stops the
 * webcam stream. This is what lets the back slot reuse the camera
 * cleanly once the front is captured.
 */
function DocSlot({ tt, locale, label, hint, file, onCapture, onRemove }: DocSlotProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Build preview URL lazily so we don't waste an ObjectURL when the
  // slot was filled from `initial` (preview will be rebuilt on next set).
  if (file && !previewUrl) {
    setPreviewUrl(URL.createObjectURL(file));
  }

  const remove = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    onRemove();
  };

  return (
    <div className="space-y-2 rounded-xl border border-border p-3">
      <div className="flex items-baseline justify-between">
        <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
          {label}
        </p>
        {hint && !file && (
          <p className="text-xs text-muted-foreground">{hint}</p>
        )}
      </div>
      {file && previewUrl ? (
        <div className="flex items-center gap-3 rounded-lg bg-muted/40 p-2">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md">
            <Image
              src={previewUrl}
              alt={label}
              fill
              className="object-cover"
              unoptimized
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {Math.round(file.size / 1024)} KB
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={remove}
            aria-label={tt("wizard.step1.changePhoto")}
          >
            <X size={16} />
          </Button>
        </div>
      ) : (
        <CameraCapture
          tt={tt}
          locale={locale}
          facingMode="environment"
          aspect="document"
          onCapture={onCapture}
        />
      )}
    </div>
  );
}

export { emptyGuest };
