"use client";

import { useState, useRef } from "react";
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
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Camera, Upload, AlertTriangle, X } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n/translations";
import {
  type ExtractDocResponse,
  type WizardGuest,
  guestFromExtraction,
  emptyGuest,
} from "../types";

type DocType = "passport" | "identity_card" | "drivers_license" | "residence_permit";

interface Step1UploadProps {
  bookingId: string;
  token: string;
  locale: Locale;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  onExtracted: (guest: WizardGuest) => void;
  onFallbackManual: (docType: DocType | "") => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);

// Docs that carry meaningful info on the back. Passport + driver's license
// don't need the back side for TULPS, so we don't ask for it.
const TWO_SIDED: Set<DocType> = new Set(["identity_card", "residence_permit"]);

const DOC_TYPE_KEYS: Record<DocType, string> = {
  passport: "manifest.docPassport",
  identity_card: "manifest.docIdCard",
  drivers_license: "manifest.docDriversLicense",
  residence_permit: "manifest.docResidencePermit",
};

export function Step1Upload({
  bookingId,
  token,
  tt,
  onExtracted,
  onFallbackManual,
}: Step1UploadProps) {
  const [docType, setDocType] = useState<DocType | "">("");
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractFailed, setExtractFailed] = useState(false);
  // Two refs per side: one with `capture=environment` for the OS camera,
  // one plain for the file picker. Same handler.
  const frontFileRef = useRef<HTMLInputElement>(null);
  const frontCameraRef = useRef<HTMLInputElement>(null);
  const backFileRef = useRef<HTMLInputElement>(null);
  const backCameraRef = useRef<HTMLInputElement>(null);

  const validate = (file: File): string | null => {
    if (!ALLOWED_MIME.has(file.type)) return tt("wizard.step1.fileType");
    if (file.size > MAX_FILE_SIZE) return tt("wizard.step1.fileTooLarge");
    return null;
  };

  const handleFiles = (files: FileList | null, side: "front" | "back") => {
    const file = files?.[0];
    if (!file) return;
    const err = validate(file);
    if (err) {
      toast.error(err);
      return;
    }
    if (side === "front") setFrontFile(file);
    else setBackFile(file);
  };

  const extract = async () => {
    if (!frontFile) return;
    setExtracting(true);
    setExtractFailed(false);
    try {
      const form = new FormData();
      form.append("file", frontFile);
      if (backFile) form.append("back", backFile);
      const res = await fetch(
        `/api/stay/${bookingId}/extract-doc?token=${encodeURIComponent(token)}`,
        { method: "POST", body: form },
      );
      if (!res.ok) {
        setExtractFailed(true);
        return;
      }
      const body = (await res.json()) as ExtractDocResponse;
      const nonNull = Object.values(body.extracted).filter(Boolean).length;
      if (nonNull === 0 && body.confidence === "low") {
        setExtractFailed(true);
        return;
      }
      const guest = guestFromExtraction(body);
      // If the user picked a docType but AI didn't extract one, fall back
      // to the user's choice — they know what document they uploaded.
      if (!guest.docType && docType) guest.docType = docType;
      onExtracted(guest);
    } catch {
      setExtractFailed(true);
    } finally {
      setExtracting(false);
    }
  };

  const requiresBack = docType && TWO_SIDED.has(docType as DocType);
  const canContinue = !!docType && !!frontFile && !extracting;

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-foreground">{tt("wizard.step1.title")}</h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.step1.subtitle")}
          </p>
        </div>

        {/* Step A — document type first. Drives whether we ask for the
            back photo and gives AI a hint for the extraction. */}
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

        {/* Step B — once docType is picked, expose the two upload methods.
            On mobile the camera button uses the native capture intent;
            on desktop both fall through to the file picker (which is fine). */}
        {docType && (
          <>
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">
                {tt("wizard.step1.howToProvide")}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto py-4 flex-col gap-1.5"
                  onClick={() => frontCameraRef.current?.click()}
                  disabled={extracting}
                >
                  <Camera size={20} />
                  <span className="text-sm font-medium">{tt("wizard.step1.takePhoto")}</span>
                  <span className="text-xs text-muted-foreground font-normal">
                    {tt("wizard.step1.takePhotoDesc")}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto py-4 flex-col gap-1.5"
                  onClick={() => frontFileRef.current?.click()}
                  disabled={extracting}
                >
                  <Upload size={20} />
                  <span className="text-sm font-medium">{tt("wizard.step1.uploadFile")}</span>
                  <span className="text-xs text-muted-foreground font-normal">
                    {tt("wizard.step1.uploadFileDesc")}
                  </span>
                </Button>
              </div>
            </div>

            <input
              ref={frontCameraRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              capture="environment"
              className="sr-only"
              onChange={(e) => handleFiles(e.target.files, "front")}
            />
            <input
              ref={frontFileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              className="sr-only"
              onChange={(e) => handleFiles(e.target.files, "front")}
            />

            {frontFile && (
              <div className="rounded-xl border border-border bg-muted/30 p-3 flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Upload size={16} className="text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    {tt("wizard.step1.frontPhoto")}
                  </p>
                  <p className="text-sm font-medium text-foreground truncate">{frontFile.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {Math.round(frontFile.size / 1024)} KB
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setFrontFile(null)}
                  aria-label={tt("wizard.step1.changePhoto")}
                  disabled={extracting}
                >
                  <X size={16} />
                </Button>
              </div>
            )}

            {requiresBack && frontFile && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  {tt("wizard.step1.backRequired")}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => backCameraRef.current?.click()}
                    disabled={extracting}
                  >
                    <Camera size={14} />
                    {tt("wizard.step1.takePhoto")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => backFileRef.current?.click()}
                    disabled={extracting}
                  >
                    <Upload size={14} />
                    {tt("wizard.step1.uploadFile")}
                  </Button>
                </div>
                <input
                  ref={backCameraRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => handleFiles(e.target.files, "back")}
                />
                <input
                  ref={backFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic"
                  className="sr-only"
                  onChange={(e) => handleFiles(e.target.files, "back")}
                />
                {backFile && (
                  <div className="rounded-xl border border-border bg-muted/30 p-3 flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Upload size={16} className="text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">
                        {tt("wizard.step1.backPhoto")}
                      </p>
                      <p className="text-sm font-medium text-foreground truncate">{backFile.name}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setBackFile(null)}
                      aria-label={tt("wizard.step1.changePhoto")}
                      disabled={extracting}
                    >
                      <X size={16} />
                    </Button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {extractFailed && (
          <Alert variant="warning">
            <AlertTriangle size={16} />
            <AlertDescription>
              {tt("wizard.step1.extractFailed")}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <Button
            className="w-full"
            disabled={!canContinue}
            onClick={extract}
          >
            {extracting ? (
              <>
                <Spinner className="h-4 w-4" />
                {tt("wizard.step1.processing")}
              </>
            ) : (
              tt("wizard.continue")
            )}
          </Button>
          {extractFailed && (
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => onFallbackManual(docType)}
            >
              {tt("wizard.step1.fillManual")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export { emptyGuest };
