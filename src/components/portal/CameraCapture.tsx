"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Camera, Upload, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n/translations";

interface CameraCaptureProps {
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  locale: Locale;
  disabled?: boolean;
  /** "user" = front camera (selfie). "environment" = back camera (doc). */
  facingMode?: "user" | "environment";
  /** Aspect ratio for the preview box. Selfie ≈ 3/4 portrait, doc ≈ 4/3 landscape. */
  aspect?: "selfie" | "document";
  /** Called with a JPEG File once the user captures or selects an image. */
  onCapture: (file: File) => void;
}

/**
 * Live webcam capture with progressive enhancement and a file-picker
 * fallback. Used by both the selfie step (facingMode "user") and the
 * document upload step (facingMode "environment").
 *
 *   1. On mount, try `getUserMedia({ video: { facingMode } })`.
 *   2. If it resolves: live video preview + "Capture" button. Capture
 *      takes a canvas snapshot and emits a JPEG File.
 *   3. If it rejects (no permission, no camera, old browser): falls back
 *      to a file picker. Mobile keeps `capture` hint so the OS opens the
 *      front/back camera natively; desktop opens the standard chooser.
 *
 * "Upload a photo instead" is always reachable from the live view so
 * desktop-without-webcam and "I'll grab it from my phone via AirDrop"
 * users are never stuck.
 *
 * Voluntarily does NOT mirror the snapshot. Some browsers mirror the
 * preview via CSS — that's render-only; the captured canvas frame is
 * un-mirrored, which is what Rekognition / Claude Vision expect.
 */
export function CameraCapture({
  tt,
  disabled,
  facingMode = "user",
  aspect = "selfie",
  onCapture,
}: CameraCaptureProps) {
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
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        // Status flip first — the <video> element only renders in the
        // "live" branch, so it isn't in the DOM yet at this point.
        // A second useEffect below attaches the stream once the element
        // mounts (see srcObject attach effect).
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
  }, [facingMode]);

  // Attach the MediaStream to the <video> element AFTER the live-branch
  // render mounts it. Doing this inside the getUserMedia effect doesn't
  // work because `videoRef.current` is null while we're still in the
  // "starting" branch (no <video> in the DOM). React re-runs this effect
  // after status flips to "live", at which point the ref is populated.
  useEffect(() => {
    if (status !== "live") return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    void video.play().catch(() => {
      // Safari sometimes requires a user gesture — the capture button
      // still works (most browsers autoplay muted video).
    });
  }, [status]);

  const capture = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    if (!video.videoWidth || !video.videoHeight) {
      toast.error(tt("wizard.selfie.cameraNotReady"));
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          toast.error(tt("wizard.selfie.captureError"));
          return;
        }
        const file = new File([blob], `capture-${Date.now()}.jpg`, { type: "image/jpeg" });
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

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
      capture={facingMode}
      className="sr-only"
      onChange={(e) => onFileChosen(e.target.files)}
    />
  );

  const aspectClass = aspect === "document" ? "aspect-[4/3]" : "aspect-[3/4]";

  if (status === "starting") {
    return (
      <div className="space-y-3">
        <div className={`flex ${aspectClass} w-full items-center justify-center rounded-xl bg-muted`}>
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
            <AlertDescription className="text-xs space-y-1.5">
              <p>{tt("wizard.selfie.cameraDenied")}</p>
              <p className="text-muted-foreground">{tt("wizard.selfie.cameraEnableHint")}</p>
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
          <Upload size={20} />
          <span className="text-sm font-medium">{tt("wizard.step1.uploadFile")}</span>
          <span className="text-xs text-muted-foreground font-normal">
            {tt("wizard.step1.uploadFileDesc")}
          </span>
        </Button>
        {fileInput}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className={`relative ${aspectClass} w-full overflow-hidden rounded-xl bg-muted`}>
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
