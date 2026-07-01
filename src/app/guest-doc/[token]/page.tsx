"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  ShieldCheck,
  Camera,
  Upload,
  Check,
  CheckCircle2,
  X,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { LogoFull } from "@/components/Logo";
import { CameraCapture } from "@/components/portal/CameraCapture";
import { VideoSelfieCapture } from "@/components/portal/VideoSelfieCapture";
import { RequirePhone } from "@/components/portal/RequirePhone";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { t as translate, type Locale } from "@/lib/i18n/translations";

// ── Date formatter ────────────────────────────────────────────────────────────
const LOCALE_BCP47: Record<string, string> = {
  en: "en-GB", it: "it-IT", de: "de-DE", fr: "fr-FR",
};
function formatShort(date: string, locale: string): string {
  try {
    return new Date(`${date}T00:00:00`).toLocaleDateString(LOCALE_BCP47[locale] ?? "en-GB", {
      day: "numeric", month: "short",
    });
  } catch {
    return date;
  }
}

// ── Locale resolution (same pattern as check-in wizard) ──────────────────────
const VALID_LOCALES = ["en", "it", "de", "fr"] as const;
function isLocale(x: unknown): x is Locale {
  return typeof x === "string" && (VALID_LOCALES as readonly string[]).includes(x);
}
function resolveLocale(): Locale {
  if (typeof window === "undefined") return "en";
  const param = new URLSearchParams(window.location.search).get("lang");
  if (isLocale(param)) return param;
  const browser = (navigator.language || "en").toLowerCase().split("-")[0];
  return isLocale(browser) ? browser : "en";
}

// ── Types ─────────────────────────────────────────────────────────────────────
type WizStep = "doc" | "selfie" | "review" | "done" | "already" | "error";

interface GuestDocInfo {
  guestName: string | null;
  propertyName: string;
  status: string;
  alreadyUploaded: boolean;
  checkIn: string | null;
  checkOut: string | null;
  isMinor: boolean;
  guestPosition: number;
  totalGuests: number;
}

interface ExtractedFields {
  firstName: string | null;
  lastName: string | null;
  sex: string | null;
  birthDate: string | null;
  nationality: string | null;
  birthPlaceCountry: string | null;
  docType: string | null;
  docNumber: string | null;
  docIssuingCountry: string | null;
}

interface ExtractResult {
  extracted: ExtractedFields;
  confidence: "high" | "medium" | "low";
  documentId: string | null;
}

const ACTIVE_STEPS: WizStep[] = ["doc", "selfie", "review"];

export default function GuestDocPage() {
  const params = useParams();
  const token = params.token as string;
  const [locale] = useState<Locale>(() => resolveLocale());
  const tt = useMemo(
    () => (key: Parameters<typeof translate>[0]) => translate(key, locale),
    [locale],
  );

  const [info, setInfo] = useState<GuestDocInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<WizStep>("doc");

  // Step 1 — doc files + type
  type DocType = "passport" | "identity_card" | "drivers_license" | "residence_permit";
  const TWO_SIDED: Set<DocType> = new Set(["identity_card", "residence_permit"]);
  const [docType, setDocType] = useState<DocType | "">("");
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);

  // Step 2 — selfie + extraction
  const [selfie, setSelfie] = useState<File | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractResult, setExtractResult] = useState<ExtractResult | null>(null);

  // Step 3 — consent + submit
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!selfie) { setSelfieUrl(null); return; }
    const url = URL.createObjectURL(selfie);
    setSelfieUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selfie]);

  useEffect(() => {
    fetch(`/api/guest-doc/${encodeURIComponent(token)}`)
      .then(async (r) => {
        const json = await r.json() as GuestDocInfo & { error?: string };
        if (!r.ok) throw new Error(json.error ?? "Failed to load");
        setInfo(json);
        if (json.alreadyUploaded) setStep("already");
      })
      .catch((err) =>
        setLoadError(err instanceof Error ? err.message : "Failed to load"),
      );
  }, [token]);

  const requiresBack = docType && TWO_SIDED.has(docType as DocType);
  const canContinue = !!docType && !!front && (!requiresBack || !!back);

  const handleDocContinue = () => {
    if (!canContinue) return;
    setStep("selfie");
  };

  // Phase 1: capture → preview (no network call yet)
  const handleSelfieCapture = (file: File) => {
    setSelfie(file);
    setExtractError(null);
  };

  // Phase 2: user confirms selfie → run extraction
  const runExtraction = async (file: File) => {
    setExtractError(null);
    setExtracting(true);
    try {
      const fd = new FormData();
      fd.append("file", front!);
      if (back) fd.append("back", back);
      fd.append("selfie", file);
      if (docType) fd.append("docType", docType);
      const res = await fetch(`/api/guest-doc/${encodeURIComponent(token)}/extract`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json() as ExtractResult & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Extraction failed");
      setExtractResult(json);
      setStep("review");
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : tt("guestDoc.extractError"));
    } finally {
      setExtracting(false);
    }
  };

  const handleConfirm = async () => {
    if (!consent) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/guest-doc/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consent: true, locale }),
      });
      const json = await res.json() as { status?: string; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Submission failed");
      setStep("done");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : tt("guestDoc.submitError"));
    } finally {
      setSubmitting(false);
    }
  };

  // ── Loading ──────────────────────────────────────────────────────────────────
  if (!info && !loadError) {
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

  // ── Load error ───────────────────────────────────────────────────────────────
  if (loadError) {
    return (
      <PageShell>
        <Card className="max-w-md w-full">
          <CardContent className="text-center space-y-3 py-8">
            <AlertTriangle className="mx-auto text-destructive" size={40} />
            <h1 className="text-xl font-bold text-foreground">
              {tt("guestDoc.unavailableTitle")}
            </h1>
            <p className="text-sm text-muted-foreground">{loadError}</p>
            <p className="text-xs text-muted-foreground">
              {tt("guestDoc.unavailableBody")}
            </p>
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  // ── Already submitted ────────────────────────────────────────────────────────
  if (step === "already") {
    const firstName = info?.guestName?.split(" ")[0];
    return (
      <PageShell>
        <Card className="max-w-md w-full">
          <CardContent className="py-12 text-center space-y-4">
            <CheckCircle2 size={40} className="mx-auto text-primary" />
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-foreground">
                {tt("guestDoc.alreadyTitle")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {firstName
                  ? tt("guestDoc.alreadyBody").replace("{name}", firstName)
                  : tt("guestDoc.alreadyBodyAnon")}
              </p>
            </div>
            {info?.guestName && (
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-left space-y-1">
                <p className="text-xs uppercase tracking-wider font-medium text-muted-foreground">
                  {tt("guestDoc.alreadySummaryLabel")}
                </p>
                <p className="text-sm text-foreground">{info.guestName}</p>
                {info.propertyName && (
                  <p className="text-xs text-muted-foreground">
                    {tt("guestDoc.contextProperty").replace("{property}", info.propertyName)}
                  </p>
                )}
                {info.checkIn && info.checkOut && (
                  <p className="text-xs text-muted-foreground">
                    {tt("guestDoc.contextDates")
                      .replace("{checkIn}", formatShort(info.checkIn, locale))
                      .replace("{checkOut}", formatShort(info.checkOut, locale))}
                  </p>
                )}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {tt("guestDoc.alreadyHint")}
            </p>
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  // ── Done ─────────────────────────────────────────────────────────────────────
  if (step === "done") {
    return (
      <PageShell>
        <Card className="max-w-md w-full">
          <CardContent className="text-center space-y-4 py-10">
            <div className="mx-auto h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Check className="text-primary" size={32} />
            </div>
            <h1 className="text-xl font-bold text-foreground">
              {tt("guestDoc.doneTitle")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {tt("guestDoc.doneBody")}
            </p>
            {info?.propertyName && (
              <p className="text-xs text-muted-foreground">
                {tt("guestDoc.property").replace("{name}", info.propertyName)}
              </p>
            )}
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  // ── Wizard ───────────────────────────────────────────────────────────────────
  const firstName = info?.guestName?.split(" ")[0];
  const stepIndex = ACTIVE_STEPS.indexOf(step as WizStep);
  const progress = ((stepIndex + 1) / ACTIVE_STEPS.length) * 100;

  return (
    <RequirePhone tt={tt}>
    <div className="min-h-screen bg-background flex flex-col">
      <header className="px-6 py-4 border-b border-border">
        <div className="mx-auto max-w-md">
          <LogoFull />
        </div>
      </header>

      <main className="flex-1 px-6 py-6">
        <div className="mx-auto max-w-md space-y-5">
          {/* Booking context header */}
          {info && (
            <div className="mb-4 space-y-1 text-center">
              <h1 className="text-lg font-semibold text-foreground">
                {tt("guestDoc.contextProperty").replace("{property}", info.propertyName)}
              </h1>
              {info.checkIn && info.checkOut && (
                <p className="text-sm text-muted-foreground">
                  {tt("guestDoc.contextDates")
                    .replace("{checkIn}", formatShort(info.checkIn, locale))
                    .replace("{checkOut}", formatShort(info.checkOut, locale))}
                </p>
              )}
              {info.totalGuests > 1 && info.guestPosition > 0 && (
                <p className="text-xs text-muted-foreground">
                  {tt("guestDoc.contextPosition")
                    .replace("{n}", String(info.guestPosition))
                    .replace("{total}", String(info.totalGuests))}
                </p>
              )}
            </div>
          )}

          {/* Progress */}
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              {tt("guestDoc.stepLabel")
                .replace("{n}", String(stepIndex + 1))
                .replace("{total}", String(ACTIVE_STEPS.length))}
            </p>
            <Progress value={progress} />
          </div>

          {/* Step 1 — Document upload */}
          {step === "doc" && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-foreground">
                  {firstName
                    ? tt("guestDoc.greeting").replace("{name}", firstName)
                    : tt("guestDoc.greetingAnon")}
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {tt("guestDoc.subtitle").replace("{property}", info?.propertyName ?? "")}
                </p>
              </div>

              <Card>
                <CardContent className="space-y-4 py-5">
                  {/* Document type selector */}
                  <div className="space-y-1.5">
                    <Label htmlFor="guestDocType">{tt("manifest.docType")}</Label>
                    <Select value={docType} onValueChange={(v) => {
                      setDocType(v as DocType);
                      // Reset back photo when switching to single-sided doc
                      if (!TWO_SIDED.has(v as DocType)) setBack(null);
                    }}>
                      <SelectTrigger id="guestDocType">
                        <SelectValue placeholder={tt("manifest.selectPlaceholder")} />
                      </SelectTrigger>
                      <SelectContent position="popper" sideOffset={4}>
                        <SelectItem value="passport">{tt("manifest.docPassport")}</SelectItem>
                        <SelectItem value="identity_card">{tt("manifest.docIdCard")}</SelectItem>
                        <SelectItem value="drivers_license">{tt("manifest.docDriversLicense")}</SelectItem>
                        <SelectItem value="residence_permit">{tt("manifest.docResidencePermit")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Front photo — only shown once doc type is selected */}
                  {docType && (
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-foreground">
                        {tt("guestDoc.frontLabel")}
                      </label>
                      <FilePicker file={front} onChange={setFront} tt={tt} />
                    </div>
                  )}

                  {/* Back photo — only for two-sided docs */}
                  {docType && requiresBack && front && (
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-foreground">
                        {tt("guestDoc.backLabel")}
                      </label>
                      <FilePicker file={back} onChange={setBack} tt={tt} />
                    </div>
                  )}

                  <Button className="w-full" disabled={!canContinue} onClick={handleDocContinue}>
                    {tt("wizard.continue")}
                  </Button>
                </CardContent>
              </Card>
            </>
          )}

          {/* Step 2 — Selfie */}
          {step === "selfie" && (
            <Card>
              <CardContent className="space-y-4 py-5">
                <div className="space-y-1.5">
                  <h2 className="text-lg font-semibold text-foreground">
                    {tt("guestDoc.selfieTitle")}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {tt("guestDoc.selfieSubtitle")}
                  </p>
                </div>

                {extracting ? (
                  <div className="flex flex-col items-center gap-3 py-8">
                    <Loader2 className="animate-spin text-primary" size={32} />
                    <p className="text-sm text-muted-foreground">
                      {tt("guestDoc.reviewing")}
                    </p>
                  </div>
                ) : selfie ? (
                  // Preview — let user retake before we burn an extraction call
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-foreground">
                        {tt("guestDoc.selfiePreviewTitle")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tt("guestDoc.selfiePreviewHint")}
                      </p>
                    </div>
                    {/* Thumbnail preview */}
                    <div className="relative rounded-xl overflow-hidden bg-muted h-64 flex items-center justify-center">
                      {selfieUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={selfieUrl}
                          alt="Selfie preview"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={() => setSelfie(null)}
                      >
                        {tt("guestDoc.selfieRetake")}
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={() => void runExtraction(selfie)}
                      >
                        {tt("guestDoc.selfieConfirm")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <VideoSelfieCapture
                    tt={tt}
                    locale={locale}
                    onCapture={(frame) => handleSelfieCapture(frame)}
                  />
                )}

                {extractError && (
                  <Alert variant="destructive">
                    <AlertTriangle size={16} />
                    <AlertTitle>{tt("guestDoc.extractError")}</AlertTitle>
                    <AlertDescription>{extractError}</AlertDescription>
                  </Alert>
                )}

                {!extracting && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => { setStep("doc"); setSelfie(null); setExtractError(null); }}
                  >
                    {tt("wizard.back")}
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 3 — Review + consent */}
          {step === "review" && extractResult && (
            <Card>
              <CardContent className="space-y-5 py-5">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {tt("guestDoc.reviewTitle")}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {tt("guestDoc.reviewSubtitle")}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-muted/30 divide-y divide-border text-sm">
                  {extractResult.confidence !== "high" && (
                    <div className="px-4 py-3">
                      <Badge variant="outline" className="text-xs gap-1">
                        <AlertTriangle size={11} />
                        {tt("guestDoc.lowConfidence")}
                      </Badge>
                    </div>
                  )}
                  <FieldRow
                    label={tt("guestDoc.fieldName")}
                    value={[extractResult.extracted.firstName, extractResult.extracted.lastName]
                      .filter(Boolean).join(" ")}
                    notDetected={tt("guestDoc.fieldNotDetected")}
                  />
                  <FieldRow label={tt("manifest.dob")} value={extractResult.extracted.birthDate} notDetected={tt("guestDoc.fieldNotDetected")} />
                  <FieldRow label={tt("manifest.nationality")} value={extractResult.extracted.nationality} notDetected={tt("guestDoc.fieldNotDetected")} />
                  <FieldRow label={tt("manifest.docType")} value={extractResult.extracted.docType?.replace(/_/g, " ")} notDetected={tt("guestDoc.fieldNotDetected")} />
                  <FieldRow label={tt("manifest.docNumber")} value={extractResult.extracted.docNumber} notDetected={tt("guestDoc.fieldNotDetected")} />
                  <FieldRow label={tt("manifest.docIssuingCountry")} value={extractResult.extracted.docIssuingCountry} notDetected={tt("guestDoc.fieldNotDetected")} />
                </div>

                <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 shrink-0"
                  />
                  <span>{tt("guestDoc.consentText")}</span>
                </label>

                {submitError && (
                  <Alert variant="destructive">
                    <AlertTriangle size={16} />
                    <AlertTitle>{tt("guestDoc.submitError")}</AlertTitle>
                    <AlertDescription>{submitError}</AlertDescription>
                  </Alert>
                )}

                <Button
                  className="w-full"
                  disabled={!consent || submitting}
                  onClick={() => void handleConfirm()}
                >
                  {submitting ? (
                    <><Loader2 className="animate-spin mr-2" size={16} />{tt("guestDoc.submitting")}</>
                  ) : (
                    tt("guestDoc.confirmSubmit")
                  )}
                </Button>

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => { setStep("selfie"); setSelfie(null); }}
                  disabled={submitting}
                >
                  {tt("wizard.back")}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Privacy footnote */}
          {(step === "doc" || step === "selfie") && (
            <Alert>
              <AlertTitle className="text-xs font-medium uppercase tracking-wider">
                {tt("guestDoc.privacyTitle")}
              </AlertTitle>
              <AlertDescription className="text-xs">
                {tt("guestDoc.privacyBody")}
              </AlertDescription>
            </Alert>
          )}
        </div>
      </main>
    </div>
    </RequirePhone>
  );
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="px-6 py-4 border-b border-border">
        <div className="mx-auto max-w-md">
          <LogoFull />
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center p-6">{children}</main>
    </div>
  );
}

function FilePicker({
  file,
  onChange,
  tt,
}: {
  file: File | null;
  onChange: (f: File | null) => void;
  tt: (key: Parameters<typeof translate>[0]) => string;
}) {
  if (file) {
    return (
      <Card className="bg-muted/30 shadow-none">
        <CardContent className="flex items-center justify-between py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Check className="text-primary shrink-0" size={18} />
            <span className="text-sm font-medium text-foreground truncate">{file.name}</span>
          </div>
          <Button variant="ghost" size="icon" onClick={() => onChange(null)} aria-label="Remove">
            <X size={16} />
          </Button>
        </CardContent>
      </Card>
    );
  }
  return (
    <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-border p-4 cursor-pointer hover:bg-muted/30 transition-colors">
      <Camera className="text-muted-foreground shrink-0" size={20} />
      <span className="text-sm text-muted-foreground flex-1">
        {tt("guestDoc.filePicker")}
      </span>
      <Upload className="text-muted-foreground shrink-0" size={18} />
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="sr-only"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

function FieldRow({
  label,
  value,
  notDetected,
}: {
  label: string;
  value: string | null | undefined;
  notDetected: string;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3 gap-4">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-foreground text-right">
        {value || <span className="text-muted-foreground italic">{notDetected}</span>}
      </span>
    </div>
  );
}
