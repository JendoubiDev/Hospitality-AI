"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, AlertTriangle } from "lucide-react";
import type { DocFiles } from "../types";

interface Step5SaveProps {
  bookingId: string;
  token: string;
  tt: (key: Parameters<typeof import("@/lib/i18n/translations").t>[0]) => string;
  /** Doc photos from Step1Upload. */
  docFiles: DocFiles | null;
  /** Raw video blobs captured in Step1bSelfie (one per guest). */
  videoBlobs: Blob[];
  onCompleted: () => void;
}

type SaveState = "saving" | "done" | "error";

/**
 * Step5Save — uploads doc photos and selfie video(s) to Supabase Storage.
 *
 * This step always auto-advances once done. On error it allows the guest to
 * skip (non-blocking) — the host review queue catches missing media.
 *
 * Files are sent to POST /api/stay/[bookingId]/save-docs which stores them
 * under booking-docs/{bookingId}/ and updates the booking_guests row.
 */
export function Step5Save({
  bookingId,
  token,
  tt,
  docFiles,
  videoBlobs,
  onCompleted,
}: Step5SaveProps) {
  const [saveState, setSaveState] = useState<SaveState>("saving");

  useEffect(() => {
    void doSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doSave = async () => {
    setSaveState("saving");
    try {
      const form = new FormData();

      // Doc photos (required)
      if (docFiles?.front) {
        form.append("front", docFiles.front);
      }
      if (docFiles?.back) {
        form.append("back", docFiles.back);
      }

      // Selfie video — use the first (booker's) blob if available
      const videoBlob = videoBlobs[0];
      if (videoBlob && videoBlob.size > 0) {
        const ext = videoBlob.type.includes("mp4") ? "mp4" : "webm";
        form.append(
          "selfie_video",
          new File([videoBlob], `selfie.${ext}`, { type: videoBlob.type || "video/webm" }),
        );
      }

      // If there's nothing to upload (e.g. guest used file picker with empty blob),
      // skip the network call but still advance.
      if (!docFiles?.front && videoBlobs.length === 0) {
        setSaveState("done");
        setTimeout(onCompleted, 1200);
        return;
      }

      const res = await fetch(
        `/api/stay/${bookingId}/save-docs?token=${encodeURIComponent(token)}`,
        { method: "POST", body: form },
      );

      if (!res.ok) {
        setSaveState("error");
        return;
      }

      setSaveState("done");
      setTimeout(onCompleted, 1200);
    } catch {
      setSaveState("error");
    }
  };

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-foreground">
            {tt("wizard.save.title")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tt("wizard.save.subtitle")}
          </p>
        </div>

        {saveState === "saving" && (
          <div className="flex flex-col items-center gap-4 py-10">
            <Spinner className="h-10 w-10 text-primary" />
            <p className="text-sm text-muted-foreground">{tt("wizard.save.saving")}</p>
          </div>
        )}

        {saveState === "done" && (
          <div className="flex flex-col items-center gap-4 py-10">
            <CheckCircle size={48} className="text-green-500" />
            <p className="text-sm font-medium text-foreground">{tt("wizard.save.done")}</p>
            <Spinner className="h-4 w-4 text-muted-foreground mt-1" />
          </div>
        )}

        {saveState === "error" && (
          <div className="space-y-4">
            <Alert variant="warning">
              <AlertTriangle size={16} />
              <AlertDescription>{tt("wizard.save.error")}</AlertDescription>
            </Alert>
            <div className="flex flex-col gap-2">
              <Button className="w-full" onClick={() => void doSave()}>
                {tt("wizard.selfie.processing")}
              </Button>
              <Button variant="ghost" className="w-full" onClick={onCompleted}>
                {tt("wizard.save.skip")}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
