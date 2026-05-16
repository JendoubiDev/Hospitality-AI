"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Camera, Upload, AlertTriangle } from "lucide-react";
import type { Locale } from "@/lib/i18n/translations";

interface SelfieCaptureProps {
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  locale: Locale;
  disabled?: boolean;
  /** Called with a JPEG File once the user captures or selects a selfie. */
  onCapture: (file: File) => void;
}

/**
 * Selfie capture with progressive enhancement.
 *
 *   1. On mount, try `getUserMedia({ video: { facingMode: "user" } })`.
 *      Works on desktop (laptop webcam) and modern mobile browsers.
 *   2. If `getUserMedia` resolves: show a live video preview + "Capture"
 *      button. Capture takes a canvas snapshot and emits a JPEG File.
 *   3. If `getUserMedia` rejects (no permission, no camera, old browser
 *      with no MediaDevices API): fall back to a file input that on
 *      mobile triggers the front camera (`capture="user"`) and on
 *      desktop opens the OS file picker.
 *
 * The fallback path is always reachable via "Upload a photo instead"
 * even when the camera worked — useful for users on a desktop without
 * a webcam who'd rather grab a phone selfie and AirDrop it across.
 *
 * Voluntarily DOES NOT mirror the snapshot horizontally. Some browsers
 * mirror the *preview* by default (Chrome / Safari) — that's a render
 * trick that doesn't touch the underlying frame. The captured frame is
 * the un-mirrored one, which is what Rekognition / Claude Vision want
 * for accurate face comparison.
 */
export function SelfieCapture({ tt, disabled, onCapture }: SelfieCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"starting" | "live" | "denied" | "unsupported">(
    "starting",
  );

  useEffect(() => {
    let cancelled = false;

    async function start() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) setStatus("unsupported");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {
            // Safari requires a user gesture — falls through harmlessly,
            // capture button still works (most browsers autoplay muted).
          });
        }
        setStatus("live");
      } catch {
        if (!cancelled) setStatus("denied");
      }
    }

    void start();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const capture = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `selfie-${Date.now()}.jpg`, { type: "image/jpeg" });
        onCapture(file);
      },
      "image/jpeg",
      0.92,
    );
  };

  const onFileChosen = (files: FileList | null) => {
    const file = files?.[0];
    if (file) onCapture(file);
  };

  // Hidden file input always present so both the live-camera "Upload instead"
  // link and the denied/unsupported fallback can trigger the same picker.
  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/heic"
      capture="user"
      className="sr-only"
      onChange={(e) => onFileChosen(e.target.files)}
    />
  );

  if (status === "starting") {
    return (
      <div className="space-y-3">
        <div className="flex aspect-[3/4] w-full items-center justify-center rounded-xl bg-muted">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner className="h-4 w-4" />
            {tt("wizard.selfie.starting")}
          </div>
        </div>
        {fileInput}
      </div>
    );
  }

  if (status === "denied" || status === "unsupported") {
    return (
      <div className="space-y-3">
        {status === "denied" && (
          <Alert variant="warning">
            <AlertTriangle size={16} />
            <AlertDescription className="text-xs">
              {tt("wizard.selfie.cameraDenied")}
            </AlertDescription>
          </Alert>
        )}
        <Button
          type="button"
          variant="outline"
          className="w-full h-auto py-4 flex-col gap-1.5"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
        >
          <Camera size={20} />
          <span className="text-sm font-medium">{tt("wizard.selfie.takeSelfie")}</span>
          <span className="text-xs text-muted-foreground font-normal">
            {tt("wizard.selfie.takeSelfieDesc")}
          </span>
        </Button>
        {fileInput}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-muted">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-full w-full object-cover"
        />
      </div>
      <Button
        type="button"
        className="w-full"
        onClick={capture}
        disabled={disabled}
      >
        <Camera size={16} />
        {tt("wizard.selfie.capture")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full"
        onClick={() => fileInputRef.current?.click()}
        disabled={disabled}
      >
        <Upload size={14} />
        {tt("wizard.selfie.uploadInstead")}
      </Button>
      {fileInput}
    </div>
  );
}
