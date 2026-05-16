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
import { Camera, Upload, X } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n/translations";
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
  initial,
  onContinue,
}: Step1UploadProps) {
  const [docType, setDocType] = useState<DocType | "">(
    (initial?.docType as DocType | "") ?? "",
  );
  const [frontFile, setFrontFile] = useState<File | null>(initial?.front ?? null);
  const [backFile, setBackFile] = useState<File | null>(initial?.back ?? null);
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

  const requiresBack = docType && TWO_SIDED.has(docType as DocType);
  const canContinue = !!docType && !!frontFile;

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
                  >
                    <Camera size={14} />
                    {tt("wizard.step1.takePhoto")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => backFileRef.current?.click()}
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
                    >
                      <X size={16} />
                    </Button>
                  </div>
                )}
              </div>
            )}
          </>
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

export { emptyGuest };
