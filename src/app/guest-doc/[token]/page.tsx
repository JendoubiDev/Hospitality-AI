"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  ShieldCheck,
  Camera,
  Upload,
  Check,
  X,
  AlertTriangle,
} from "lucide-react";
import { LogoFull } from "@/components/Logo";

interface GuestDocInfo {
  guestName: string;
  propertyName: string;
  checkIn: string | null;
  checkOut: string | null;
  status: "pending" | "verified" | "rejected" | "manual_review" | "manual_uploaded";
  alreadyUploaded: boolean;
}

export default function GuestDocPage() {
  const params = useParams();
  const token = params.token as string;
  const [info, setInfo] = useState<GuestDocInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedStatus, setSubmittedStatus] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/guest-doc/${encodeURIComponent(token)}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || "Failed to load");
        setInfo(json);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Failed to load"));
  }, [token]);

  const handleSubmit = async () => {
    if (!front) {
      setSubmitError("Please upload the front of your document");
      return;
    }
    if (!consent) {
      setSubmitError("Please confirm you consent to data processing");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const fd = new FormData();
      fd.append("file", front);
      if (back) fd.append("back", back);
      fd.append("consent", "true");
      const res = await fetch(`/api/guest-doc/${encodeURIComponent(token)}`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");
      setSubmittedStatus(json.status);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="text-center space-y-3 py-8">
            <AlertTriangle className="mx-auto text-destructive" />
            <h1 className="text-xl font-bold text-foreground">Link unavailable</h1>
            <p className="text-sm text-muted-foreground">{loadError}</p>
            <p className="text-xs text-muted-foreground">
              If you think this is wrong, contact your host directly.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!info) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="mx-auto max-w-md space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (submittedStatus) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="text-center space-y-4 py-10">
            <div className="mx-auto h-16 w-16 rounded-full bg-success-foreground flex items-center justify-center">
              <Check className="text-white" />
            </div>
            <h1 className="text-xl font-bold text-foreground">
              {submittedStatus === "verified"
                ? "Document verified"
                : submittedStatus === "manual_review"
                  ? "Document received"
                  : "Document submitted"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {submittedStatus === "verified"
                ? "Your document was verified successfully. You're all set for your stay."
                : submittedStatus === "manual_review"
                  ? "Your host will take a quick look and confirm before check-in."
                  : "Your host has been notified. They'll be in touch if anything is needed."}
            </p>
            <p className="text-xs text-muted-foreground">
              Property: {info.propertyName}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (info.alreadyUploaded) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="text-center space-y-3 py-8">
            <ShieldCheck className="mx-auto text-primary" />
            <h1 className="text-xl font-bold text-foreground">Already submitted</h1>
            <p className="text-sm text-muted-foreground">
              Thanks {info.guestName.split(" ")[0]}! Your document is on file.
            </p>
            <p className="text-xs text-muted-foreground">
              Status: {info.status.replace("_", " ")}. If you need to re-upload,
              ask your host to issue a new link.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="px-6 py-4 border-b border-border">
        <div className="mx-auto max-w-md flex items-center justify-between">
          <LogoFull />
        </div>
      </header>

      <main className="flex-1 px-6 py-6">
        <div className="mx-auto max-w-md space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Hi {info.guestName.split(" ")[0]} 👋
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {info.propertyName} needs to register your stay with the
              authorities (Italian law). Upload a photo of your ID or
              passport — takes 30 seconds.
            </p>
          </div>

          <Card>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  ID / Passport — front
                </label>
                <FilePicker
                  file={front}
                  onChange={setFront}
                  label="Take photo or upload"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  Back side <span className="text-muted-foreground">(if any)</span>
                </label>
                <FilePicker
                  file={back}
                  onChange={setBack}
                  label="Take photo or upload"
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I consent to my document being processed for the sole purpose
                  of guest registration with Italian authorities (TULPS Art. 109).
                  Data is encrypted, retained 6 months, then deleted.
                </span>
              </label>

              {submitError && (
                <Alert variant="destructive">
                  <AlertTriangle />
                  <AlertTitle>Couldn&apos;t submit</AlertTitle>
                  <AlertDescription>{submitError}</AlertDescription>
                </Alert>
              )}

              <Button
                onClick={handleSubmit}
                disabled={submitting || !front || !consent}
                className="w-full"
              >
                {submitting ? "Uploading…" : "Submit document"}
              </Button>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground text-center">
            🔒 Encrypted. Visible only to {info.propertyName}.
          </p>
        </div>
      </main>
    </div>
  );
}

function FilePicker({
  file,
  onChange,
  label,
}: {
  file: File | null;
  onChange: (f: File | null) => void;
  label: string;
}) {
  return (
    <div>
      {file ? (
        <Card className="bg-muted/30 shadow-none">
          <CardContent className="flex items-center justify-between py-3">
            <div className="flex items-center gap-2 min-w-0">
              <Check className="text-success-foreground shrink-0" />
              <span className="text-sm font-medium text-foreground truncate">
                {file.name}
              </span>
            </div>
            <Button variant="ghost" size="icon" onClick={() => onChange(null)} aria-label="Remove">
              <X />
            </Button>
          </CardContent>
        </Card>
      ) : (
        <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-border p-4 cursor-pointer hover:bg-muted/30 transition-colors">
          <Camera className="text-muted-foreground" />
          <span className="text-sm text-muted-foreground flex-1">{label}</span>
          <Upload className="text-muted-foreground" />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            capture="environment"
            className="sr-only"
            onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          />
        </label>
      )}
    </div>
  );
}
