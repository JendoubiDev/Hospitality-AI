"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Video, RotateCcw, CheckCircle, Upload, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n/translations";

// Recording duration in ms (3 seconds of video)
const RECORD_DURATION_MS = 3_000;

/** Ordered list of MIME types to try for MediaRecorder. Safari supports mp4. */
function chooseMimeType(): string {
  for (const mt of [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ]) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mt)) {
      return mt;
    }
  }
  return "video/webm"; // best-effort fallback
}

/** Extract a JPEG snapshot from a <video> element via an off-screen canvas.
 *  Waits for the video to reach HAVE_CURRENT_DATA so the drawImage call
 *  actually has visual data to draw — on slow mobile browsers the recorded
 *  blob can mount with readyState=0 and produce an all-black canvas. */
function extractFrame(video: HTMLVideoElement): Promise<File> {
  return new Promise((resolve, reject) => {
    const proceed = () => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("2d context unavailable"));
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("canvas.toBlob returned null"));
            return;
          }
          resolve(new File([blob], `selfie-frame-${Date.now()}.jpg`, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.92,
      );
    };

    if (video.readyState >= 2 /* HAVE_CURRENT_DATA */) {
      proceed();
      return;
    }
    const onReady = () => {
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("error", onError);
      proceed();
    };
    const onError = () => {
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("error", onError);
      reject(new Error("Video failed to load"));
    };
    video.addEventListener("loadeddata", onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
    // Kick the load in case the element hasn't started fetching yet.
    if (video.readyState === 0) video.load();
  });
}

type CaptureStatus =
  | "starting"
  | "live"
  | "recording"
  | "review"
  | "denied"
  | "busy"
  | "no-camera"
  | "unsupported";

interface VideoSelfieCaptureProps {
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  locale: Locale;
  /** Called with a JPEG frame (for Didit API) and the raw video Blob (for storage). */
  onCapture: (frame: File, videoBlob: Blob) => void;
}

/**
 * VideoSelfieCapture — records a 3-second front-camera video for liveness.
 *
 * Flow:
 *   1. Live camera preview
 *   2. "Start recording" button → 3s MediaRecorder session with progress bar
 *   3. Shows recorded video for review
 *   4. "Use this video" → extracts a JPEG frame + emits (frame, videoBlob)
 *   5. Fallback to file picker if getUserMedia/MediaRecorder unavailable
 */
export function VideoSelfieCapture({ tt, onCapture }: VideoSelfieCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);       // live preview
  const previewRef = useRef<HTMLVideoElement>(null);     // recorded video review
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [status, setStatus] = useState<CaptureStatus>("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0); // 0-100 during recording
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  // Frame captured from the LIVE preview at recording start (not from the
  // recorded blob). Avoids mobile-Safari webm decoding issues that would
  // otherwise leave the review <video> at readyState=0 forever.
  const capturedFrameRef = useRef<File | null>(null);

  // ── Start camera ─────────────────────────────────────────────────────────
  const startCamera = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setStatus("unsupported");
      return;
    }
    setStatus("starting");
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setStatus("live");
    } catch (err) {
      const name = (err as { name?: string } | null)?.name ?? "Unknown";
      const message = (err as { message?: string } | null)?.message ?? "";
      setCameraError(`${name}: ${message}`);
      if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") {
        setStatus("busy");
      } else if (name === "NotFoundError" || name === "OverconstrainedError" || name === "DevicesNotFoundError") {
        setStatus("no-camera");
      } else {
        // NotAllowedError, SecurityError, PermissionDeniedError, unknown → denied
        setStatus("denied");
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await startCamera();
      if (cancelled && streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [startCamera]);

  // ── Attach stream to live video element once "live" ────────────────────
  useEffect(() => {
    if (status !== "live") return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    video.play().catch(() => {/* autoplay blocked — user gesture required */});
  }, [status]);

  // ── Clean up on unmount ────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearTimeout(timerRef.current);
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      if (posterUrl) URL.revokeObjectURL(posterUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Start recording ───────────────────────────────────────────────────
  const startRecording = async () => {
    const stream = streamRef.current;
    if (!stream) return;

    // Capture the still frame NOW from the live preview while we know it
    // has visible pixels. Doing this after the fact (from the recorded
    // blob) is fragile on mobile Safari where webm is not decodable.
    try {
      if (videoRef.current) {
        capturedFrameRef.current = await extractFrame(videoRef.current);
      }
    } catch {
      capturedFrameRef.current = null;
    }

    const mimeType = chooseMimeType();
    const recorder = new MediaRecorder(stream, { mimeType });
    recorderRef.current = recorder;
    chunksRef.current = [];

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const url = URL.createObjectURL(blob);
      setRecordedBlob(blob);
      setRecordedUrl(url);
      // Use the captured-at-record-start frame as the video poster so the
      // review shows the user's face even before the first frame is decoded.
      if (capturedFrameRef.current) {
        const posterBlobUrl = URL.createObjectURL(capturedFrameRef.current);
        setPosterUrl(posterBlobUrl);
      }
      setStatus("review");
    };

    recorder.start();
    setProgress(0);
    setStatus("recording");

    // Auto-stop after RECORD_DURATION_MS
    timerRef.current = setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
      setProgress(100);
    }, RECORD_DURATION_MS);

    // Progress ticker
    const start = Date.now();
    progressTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, (elapsed / RECORD_DURATION_MS) * 100);
      setProgress(pct);
    }, 50);
  };

  const stopEarly = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    recorderRef.current?.stop();
    setProgress(100);
  };

  // ── Attach blob URL to review video element ────────────────────────────
  useEffect(() => {
    if (status !== "review" || !recordedUrl) return;
    const pv = previewRef.current;
    if (!pv) return;

    // MediaRecorder webm output is missing the duration header — without
    // this workaround the duration reads as Infinity, the timeline is
    // broken, autoplay is unreliable, and some browsers show a black
    // frame until the user manually seeks. The trick: after metadata
    // loads, seek to a huge value (clamped by the browser to the real
    // end), wait for the seeked event, then seek back to 0 and play.
    let cancelled = false;

    const onLoadedMetadata = () => {
      if (cancelled) return;
      try {
        pv.currentTime = 1e101;
      } catch {
        // Some browsers reject the huge seek — fall back to play immediately.
        void pv.play().catch(() => {});
      }
    };

    const onSeeked = () => {
      if (cancelled) return;
      pv.removeEventListener("seeked", onSeeked);
      pv.currentTime = 0;
      void pv.play().catch(() => {});
    };

    pv.addEventListener("loadedmetadata", onLoadedMetadata, { once: true });
    pv.addEventListener("seeked", onSeeked);
    pv.src = recordedUrl;
    pv.load();

    return () => {
      cancelled = true;
      pv.removeEventListener("loadedmetadata", onLoadedMetadata);
      pv.removeEventListener("seeked", onSeeked);
    };
  }, [status, recordedUrl]);

  // ── Release the live camera as soon as we leave recording state ─────────
  // Recording is the only state that needs the live stream. After "review"
  // the user is watching the recorded blob, so holding the camera open
  // would (a) waste battery, (b) leave the device handle busy and block
  // a second tab/window (same browser) from acquiring it. Crucial for the
  // companion mini-wizard which often opens while the booker tab is still
  // sitting on the review screen.
  useEffect(() => {
    if (status !== "review" && status !== "starting" && status !== "live" && status !== "recording") {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (status === "review") {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, [status]);

  // ── Confirm — extract frame + call onCapture ──────────────────────────
  const confirmVideo = async () => {
    if (!recordedBlob) return;
    try {
      // Prefer the frame we captured from the LIVE preview at the moment
      // recording started. Fall back to extracting from the recorded blob
      // only if that path failed — which on mobile Safari can happen if
      // the live preview <video> wasn't ready yet (race with the click).
      const frame =
        capturedFrameRef.current ??
        (previewRef.current ? await extractFrame(previewRef.current) : null);
      if (!frame) {
        toast.error(tt("wizard.selfie.videoFrameError"));
        return;
      }
      onCapture(frame, recordedBlob);
    } catch {
      toast.error(tt("wizard.selfie.videoFrameError"));
    }
  };

  const retake = () => {
    // Revoke old URL
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    if (posterUrl) {
      URL.revokeObjectURL(posterUrl);
      setPosterUrl(null);
    }
    setRecordedBlob(null);
    setProgress(0);
    // Resume live preview (stream still running)
    setStatus("live");
  };

  // ── File picker fallback ──────────────────────────────────────────────
  const onFileChosen = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    // Convert image → use as frame, no video blob
    onCapture(file, new Blob([], { type: "image/jpeg" }));
  };

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
      className="sr-only"
      onChange={(e) => onFileChosen(e.target.files)}
    />
  );

  // ── States ────────────────────────────────────────────────────────────

  if (status === "starting") {
    return (
      <div className="flex aspect-[3/4] w-full items-center justify-center rounded-xl bg-muted">
        <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="h-5 w-5" />
          {tt("wizard.selfie.starting")}
        </div>
        {fileInput}
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="space-y-3">
        <Alert variant="warning">
          <AlertTriangle size={16} />
          <AlertDescription className="text-xs space-y-1.5">
            <p>{tt("wizard.selfie.cameraDenied")}</p>
            <p className="text-muted-foreground">{tt("wizard.selfie.cameraEnableHint")}</p>
          </AlertDescription>
        </Alert>
        <Button
          type="button"
          className="w-full"
          onClick={() => void startCamera()}
        >
          {tt("wizard.selfie.retryCamera")}
        </Button>
      </div>
    );
  }

  if (status === "busy") {
    return (
      <div className="space-y-3">
        <Alert variant="warning">
          <AlertTriangle size={16} />
          <AlertDescription className="text-xs space-y-1.5">
            <p>{tt("wizard.selfie.cameraBusy")}</p>
            <p className="text-muted-foreground">{tt("wizard.selfie.cameraBusyHint")}</p>
          </AlertDescription>
        </Alert>
        <Button
          type="button"
          className="w-full"
          onClick={() => void startCamera()}
        >
          {tt("wizard.selfie.retryCamera")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full h-auto py-4 flex-col gap-1.5"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={20} />
          <span className="text-sm font-medium">{tt("wizard.selfie.uploadInstead")}</span>
        </Button>
        {fileInput}
      </div>
    );
  }

  if (status === "no-camera") {
    return (
      <div className="space-y-3">
        <Alert variant="warning">
          <AlertTriangle size={16} />
          <AlertDescription className="text-xs">
            {tt("wizard.selfie.cameraNotFound")}
          </AlertDescription>
        </Alert>
        <Button
          type="button"
          variant="outline"
          className="w-full h-auto py-4 flex-col gap-1.5"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={20} />
          <span className="text-sm font-medium">{tt("wizard.selfie.uploadInstead")}</span>
        </Button>
        {fileInput}
      </div>
    );
  }

  if (status === "unsupported") {
    return (
      <div className="space-y-3">
        <Alert variant="warning">
          <AlertTriangle size={16} />
          <AlertDescription className="text-xs">
            {tt("wizard.selfie.videoNoSupport")}
          </AlertDescription>
        </Alert>
        <Button
          type="button"
          variant="outline"
          className="w-full h-auto py-4 flex-col gap-1.5"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={20} />
          <span className="text-sm font-medium">{tt("wizard.selfie.uploadInstead")}</span>
        </Button>
        {fileInput}
      </div>
    );
  }

  if (status === "review") {
    return (
      <div className="space-y-3">
        {/* Recorded video preview */}
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-black">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video
            ref={previewRef}
            className="h-full w-full object-contain bg-black"
            playsInline
            loop
            autoPlay
            muted
            controls
            poster={posterUrl ?? undefined}
          />
        </div>
        <Alert variant="success">
          <CheckCircle size={14} />
          <AlertDescription className="text-sm">
            {tt("wizard.selfie.videoReview")}
          </AlertDescription>
        </Alert>

        <Button className="w-full gap-2" onClick={() => void confirmVideo()}>
          <CheckCircle size={16} />
          {tt("wizard.selfie.videoUse")}
        </Button>
        <Button variant="ghost" className="w-full gap-2" onClick={retake}>
          <RotateCcw size={14} />
          {tt("wizard.selfie.videoRetake")}
        </Button>
        {fileInput}
      </div>
    );
  }

  // ── Live view (status: live | recording) ────────────────────────────
  return (
    <div className="space-y-3">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-black">
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-full w-full object-cover scale-x-[-1]" /* mirror for natural selfie feel */
        />
        {status === "recording" && (
          <div className="absolute inset-x-0 bottom-0">
            <Progress value={progress} className="h-1.5 rounded-none bg-white/20 [&>*]:bg-red-500" />
          </div>
        )}
        {status === "recording" && (
          <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-red-600/90 px-3 py-1.5 text-xs font-semibold text-white shadow">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            {tt("wizard.selfie.videoRecording")}
          </div>
        )}
      </div>

      {status === "live" ? (
        <Button className="w-full gap-2" onClick={startRecording}>
          <Video size={16} />
          {tt("wizard.selfie.videoRecord")}
        </Button>
      ) : (
        <Button variant="destructive" className="w-full gap-2" onClick={stopEarly}>
          {tt("wizard.selfie.videoStop")}
        </Button>
      )}
      {/* Upload-instead CTA intentionally NOT shown on the live/recording
          screens: when the camera works we want the user to record video
          (liveness signal). The fallback is reachable only from the
          "denied" / "unsupported" states. */}
      {fileInput}
    </div>
  );
}
