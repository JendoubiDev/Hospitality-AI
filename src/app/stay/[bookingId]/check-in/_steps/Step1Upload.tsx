"use client";

import { useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Camera, Upload, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/i18n/translations";
import {
  type ExtractDocResponse,
  type WizardGuest,
  guestFromExtraction,
  emptyGuest,
} from "../types";

interface Step1UploadProps {
  bookingId: string;
  token: string;
  locale: Locale;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  onExtracted: (guest: WizardGuest) => void;
  onFallbackManual: () => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);

export function Step1Upload({
  bookingId,
  token,
  tt,
  onExtracted,
  onFallbackManual,
}: Step1UploadProps) {
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractFailed, setExtractFailed] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);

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

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    handleFiles(e.dataTransfer.files, "front");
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
      // Soft-fail handling: even with confidence "low" we proceed — the user
      // will see partial pre-fill and can correct anything. Only a totally
      // empty extraction triggers the explicit fallback CTA.
      const nonNull = Object.values(body.extracted).filter(Boolean).length;
      if (nonNull === 0 && body.confidence === "low") {
        setExtractFailed(true);
        return;
      }
      const guest = guestFromExtraction(body);
      onExtracted(guest);
    } catch {
      setExtractFailed(true);
    } finally {
      setExtracting(false);
    }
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

        {/* Front upload — drag-drop on desktop, native picker / camera on mobile */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => frontInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") frontInputRef.current?.click();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          className={cn(
            "flex flex-col items-center justify-center gap-3 p-8 rounded-xl border-2 border-dashed cursor-pointer transition-colors",
            dragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
            frontFile && "border-primary/50 bg-primary/5",
          )}
        >
          {frontFile ? (
            <>
              <Upload size={28} className="text-primary" />
              <p className="text-sm font-medium text-foreground">{frontFile.name}</p>
              <p className="text-xs text-muted-foreground">
                {Math.round(frontFile.size / 1024)} KB
              </p>
            </>
          ) : (
            <>
              <Camera size={28} className="text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">
                {tt("wizard.step1.uploadFront")}
              </p>
              <p className="text-xs text-muted-foreground text-center">
                {tt("wizard.step1.dragDrop")}
              </p>
            </>
          )}
          <input
            ref={frontInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            capture="environment"
            className="sr-only"
            onChange={(e) => handleFiles(e.target.files, "front")}
          />
        </div>

        {/* Optional back (for ID cards) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => backInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") backInputRef.current?.click();
          }}
          className={cn(
            "flex items-center gap-3 p-4 rounded-lg border border-border cursor-pointer hover:bg-muted/30 transition-colors",
            backFile && "bg-primary/5 border-primary/30",
          )}
        >
          <Upload size={16} className="text-muted-foreground shrink-0" />
          <span className="text-sm text-foreground flex-1">
            {backFile ? backFile.name : tt("wizard.step1.uploadBack")}
          </span>
          <input
            ref={backInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            capture="environment"
            className="sr-only"
            onChange={(e) => handleFiles(e.target.files, "back")}
          />
        </div>

        {/* Extract failure → offer manual fallback */}
        {extractFailed && (
          <Alert variant="warning">
            <AlertTriangle size={16} />
            <AlertDescription>
              {tt("wizard.step1.extractFailed")}
            </AlertDescription>
          </Alert>
        )}

        {/* Action row */}
        <div className="flex flex-col gap-2 pt-1">
          <Button
            className="w-full"
            disabled={!frontFile || extracting}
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
              onClick={() => {
                // Skip the extraction step entirely — wizard moves to Step 2
                // with empty guest, user fills manually. AI snapshot stays null.
                onFallbackManual();
              }}
            >
              {tt("wizard.step1.fillManual")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Re-export emptyGuest as a convenience for the parent route.
export { emptyGuest };
