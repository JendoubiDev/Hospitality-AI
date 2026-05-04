"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LogoFull } from "@/components/Logo";
import { Camera, Check, Shield, FileText, AlertCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { t as translate, type Locale, type TranslationKey } from "@/lib/i18n/translations";

async function pdfToImage(file: File): Promise<string> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2 });

  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d")!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await page.render({ canvasContext: ctx, viewport } as any).promise;

  return canvas.toDataURL("image/jpeg", 0.9);
}

type Step = "info" | "photos" | "rules" | "done";

const SUPPORTED_LOCALES: Locale[] = ["en", "it", "de", "fr"];

function normalizeLocale(raw: string | null | undefined): Locale {
  if (!raw) return "en";
  const lower = raw.toLowerCase() as Locale;
  return (SUPPORTED_LOCALES as string[]).includes(lower) ? lower : "en";
}

export default function VerifyPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const token = params.token as string;

  // Locale resolution: URL ?lang=xx wins for first paint (the verification
  // email bakes the guest's language into the link). The /context endpoint
  // is fetched on mount and overrides if it differs (defensive — the URL
  // could be edited).
  const [locale, setLocale] = useState<Locale>(normalizeLocale(searchParams.get("lang")));
  const tt = (key: TranslationKey) => translate(key, locale);

  // Property-customised house rules pulled from /context. Falls back to the
  // 7 default rules in i18n if the host hasn't set their own.
  const [houseRules, setHouseRules] = useState<string[] | null>(null);
  const [contextLoading, setContextLoading] = useState(true);
  const [linkError, setLinkError] = useState<string | null>(null);

  const [step, setStep] = useState<Step>("info");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLinkError(tt("verify.error.invalidLink"));
      setContextLoading(false);
      return;
    }
    setContextLoading(true);
    setLinkError(null);
    fetch(`/api/verify/${encodeURIComponent(token)}/context`)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          throw new Error(typeof data?.error === "string" ? data.error : tt("verify.error.invalidLink"));
        }
        return data;
      })
      .then((data: { locale?: string; houseRules?: string[] | null } | null) => {
        if (!data) return;
        if (data.locale) setLocale(normalizeLocale(data.locale));
        if (Array.isArray(data.houseRules) && data.houseRules.length > 0) {
          setHouseRules(data.houseRules);
        }
      })
      .catch((err) => {
        setLinkError(err instanceof Error ? err.message : tt("verify.error.invalidLink"));
      })
      .finally(() => setContextLoading(false));
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Form state
  const [docType, setDocType] = useState("passport");
  const [docNumber, setDocNumber] = useState("");
  const [nationality, setNationality] = useState("");
  const [frontPhoto, setFrontPhoto] = useState<string | null>(null);
  const [backPhoto, setBackPhoto] = useState<string | null>(null);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [signature, setSignature] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [aiResult, setAiResult] = useState<any>(null);

  const [uploadingFront, setUploadingFront] = useState(false);
  const [uploadingBack, setUploadingBack] = useState(false);
  // Hidden file inputs — opened programmatically by the visible DS Button
  // so the consumer-facing UI is a clean Bedly-styled control instead of
  // the browser's native "Choose file / No file chosen" widget (which
  // looked broken next to the "Captured" badge once a file was uploaded
  // because the input always reads "No file chosen" after the file is
  // consumed into state).
  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);

  function readFileAsDataURL(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });
  }

  async function processFile(file: File): Promise<string> {
    if (file.type === "application/pdf") {
      try {
        return await pdfToImage(file);
      } catch {
        // PDF conversion failed — store as data URL anyway, AI will handle it
        return readFileAsDataURL(file);
      }
    }
    return readFileAsDataURL(file);
  }

  function handleFrontChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFront(true);
    setError(null);
    processFile(file)
      .then(setFrontPhoto)
      .catch(() => setError(tt("verify.error.unexpected")))
      .finally(() => setUploadingFront(false));
  }

  function handleBackChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBack(true);
    setError(null);
    processFile(file)
      .then(setBackPhoto)
      .catch(() => setError(tt("verify.error.unexpected")))
      .finally(() => setUploadingBack(false));
  }

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          docType,
          docNumber,
          nationality,
          frontPhoto: frontPhoto || "",
          backPhoto: backPhoto || "",
          signature,
          houseRulesAccepted: rulesAccepted,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAiResult(data.aiVerification);
        setStep("done");
      } else {
        setError(data.error || tt("verify.error.fallback"));
      }
    } catch {
      setError(tt("verify.error.unexpected"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col items-center justify-start p-4 pt-8 lg:pt-16">
      {/* Header */}
      <div className="w-full max-w-md flex items-center justify-between mb-8">
        <div className="flex items-center gap-2">
          <LogoFull />
          <Badge variant="secondary" className="text-sm">{tt("verify.badge")}</Badge>
        </div>
        {/* Save & exit affordance — anyone in the funnel needs an emergency
            way out without losing the booking. The verification can be
            resumed via the same link from the email. */}
        {step !== "done" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (confirm(tt("verify.leaveConfirm"))) {
                window.location.href = "/";
              }
            }}
            className="text-muted-foreground"
          >
            {tt("verify.close")}
          </Button>
        )}
      </div>

      <Card className="w-full max-w-md">
        <CardContent className="p-6">
          {contextLoading && (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Spinner className="h-5 w-5" />
              <p className="text-base">{tt("verify.loadingLink")}</p>
            </div>
          )}

          {!contextLoading && linkError && (
            <div className="space-y-5 py-6 text-center">
              <AlertCircle size={32} className="mx-auto text-destructive" />
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-foreground">{tt("verify.error.linkTitle")}</h2>
                <p className="text-base text-muted-foreground">{linkError}</p>
              </div>
              <Alert variant="destructive" className="text-left">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{tt("verify.error.contactHost")}</AlertDescription>
              </Alert>
            </div>
          )}

          {!contextLoading && !linkError && (
          <>
          {/* Progress with explicit step label so the guest can orient
              themselves. The 3 segments alone left people guessing how
              many steps remained. */}
          {step !== "done" && (() => {
            const steps = ["info", "photos", "rules"] as const;
            const current = steps.indexOf(step) + 1;
            return (
              <div className="mb-6 space-y-2">
                <div className="flex gap-2">
                  {steps.map((s, i) => (
                    <div
                      key={s}
                      className={cn(
                        "flex-1 h-1.5 rounded-full transition-colors",
                        steps.indexOf(step) >= i ? "bg-primary" : "bg-border"
                      )}
                    />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  {tt("verify.stepOf").replace("{current}", String(current)).replace("{total}", String(steps.length))}
                </p>
              </div>
            );
          })()}

          {/* Step 1: Document info */}
          {step === "info" && (
            <div className="space-y-5">
              <div className="text-center mb-2">
                <FileText size={32} className="mx-auto text-primary mb-2" />
                <h2 className="text-xl font-bold text-foreground">{tt("verify.docDetails.title")}</h2>
                <p className="text-base text-muted-foreground mt-1">
                  {tt("verify.docDetails.subtitle")}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>{tt("verify.docDetails.docType")}</Label>
                <Select value={docType} onValueChange={setDocType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="passport">{tt("verify.docDetails.passport")}</SelectItem>
                    <SelectItem value="id_card">{tt("verify.docDetails.idCard")}</SelectItem>
                    <SelectItem value="driving_license">{tt("verify.docDetails.drivingLicense")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="doc-number">{tt("verify.docDetails.docNumber")}</Label>
                <Input
                  id="doc-number"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  placeholder={tt("verify.docDetails.docNumberPlaceholder")}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nationality">{tt("verify.docDetails.nationality")}</Label>
                <Input
                  id="nationality"
                  value={nationality}
                  onChange={(e) => {
                    const next = e.target.value;
                    setNationality(next);
                    // Lightweight heuristic: most EU nationals carry a national
                    // ID card, while non-EU travellers typically present a
                    // passport. Only auto-suggest when the user hasn't already
                    // moved away from the default — never overwrite a manual
                    // pick.
                    if (docType === "passport") {
                      const lower = next.toLowerCase();
                      const euLikely = ["italian","french","german","spanish","austrian","portuguese","greek","dutch","belgian","irish","swedish","danish","finnish","polish","czech","slovak","hungarian","romanian","croatian","slovenian","estonian","latvian","lithuanian","maltese","cypriot","luxembourgish","swiss"]
                        .some(n => lower.includes(n));
                      if (euLikely) setDocType("id_card");
                    }
                  }}
                  placeholder={tt("verify.docDetails.nationalityPlaceholder")}
                />
              </div>

              <Button
                className="w-full"
                disabled={!docNumber.trim() || !nationality.trim()}
                onClick={() => setStep("photos")}
              >
                {tt("verify.continue")}
              </Button>
            </div>
          )}

          {/* Step 2: Photos */}
          {step === "photos" && (
            <div className="space-y-5">
              <div className="text-center mb-2">
                <Camera size={32} className="mx-auto text-primary mb-2" />
                <h2 className="text-xl font-bold text-foreground">{tt("verify.photos.title")}</h2>
                {/* The Photo/Image/PDF chips were removed: they looked
                    interactive but were purely decorative. The same info is
                    already in the helper sentence below + the file input
                    "accept" attribute. */}
                <p className="text-base text-muted-foreground mt-1">
                  {tt("verify.photos.subtitle")}
                </p>
              </div>

              {/* Front */}
              <div>
                <p className="text-base font-medium text-foreground mb-2">{tt("verify.photos.front")}</p>
                {/* Hidden native input — reused for both empty-state upload and
                    captured-state replace. Visible UI is a DS Button. */}
                <input
                  ref={frontInputRef}
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  onChange={handleFrontChange}
                  className="hidden"
                />
                {frontPhoto ? (
                  <div className="space-y-2">
                    <div className="rounded-xl overflow-hidden border border-border">
                      {frontPhoto.startsWith("data:application/pdf") ? (
                        <div className="w-full h-40 bg-muted/50 flex flex-col items-center justify-center gap-2">
                          <FileText size={32} className="text-primary" />
                          <span className="text-sm text-muted-foreground">{tt("verify.pdfUploaded")}</span>
                        </div>
                      ) : (
                        // object-contain (not object-cover) so a portrait phone
                        // photo isn't cropped, and the box stays at h-40 even
                        // for a tiny synthetic image that would otherwise span
                        // the whole card.
                        <img src={frontPhoto} alt="Front" className="w-full h-40 object-contain bg-muted/30" />
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <Badge variant="success" className="text-sm"><Check size={12} /> {tt("verify.captured")}</Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-sm"
                        onClick={() => frontInputRef.current?.click()}
                      >
                        {tt("verify.replace")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="default"
                    className="w-full"
                    onClick={() => frontInputRef.current?.click()}
                    disabled={uploadingFront}
                  >
                    {uploadingFront ? (
                      <>
                        <Spinner className="h-4 w-4" /> {tt("verify.processing")}
                      </>
                    ) : (
                      <>
                        <Camera size={14} /> {tt("verify.photos.uploadFront")}
                      </>
                    )}
                  </Button>
                )}
              </div>

              {/* Back of document — only required for documents that have
                  two sides (ID card, driving license). Passports are a single
                  page so we hide the back uploader entirely for them. */}
              {docType !== "passport" && (
                <div>
                  <p className="text-base font-medium text-foreground mb-2">{tt("verify.photos.back")}</p>
                  <input
                    ref={backInputRef}
                    type="file"
                    accept="image/*,.pdf,application/pdf"
                    onChange={handleBackChange}
                    className="hidden"
                  />
                  {backPhoto ? (
                    <div className="space-y-2">
                      <div className="rounded-xl overflow-hidden border border-border">
                        {backPhoto.startsWith("data:application/pdf") ? (
                          <div className="w-full h-40 bg-muted/50 flex flex-col items-center justify-center gap-2">
                            <FileText size={32} className="text-primary" />
                            <span className="text-sm text-muted-foreground">{tt("verify.pdfUploaded")}</span>
                          </div>
                        ) : (
                          <img src={backPhoto} alt="Back" className="w-full h-40 object-contain bg-muted/30" />
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <Badge variant="success" className="text-sm"><Check size={12} /> {tt("verify.captured")}</Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-sm"
                          onClick={() => backInputRef.current?.click()}
                        >
                          {tt("verify.replace")}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      variant="default"
                      className="w-full"
                      onClick={() => backInputRef.current?.click()}
                      disabled={uploadingBack}
                    >
                      {uploadingBack ? (
                        <>
                          <Spinner className="h-4 w-4" /> {tt("verify.processing")}
                        </>
                      ) : (
                        <>
                          <Camera size={14} /> {tt("verify.photos.uploadBack")}
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setStep("info")}>
                  {tt("verify.back")}
                </Button>
                <Button
                  className="flex-1"
                  // Passport = front only; ID card / license = front + back.
                  disabled={!frontPhoto || (docType !== "passport" && !backPhoto)}
                  onClick={() => setStep("rules")}
                >
                  {tt("verify.continue")}
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: House rules + signature */}
          {step === "rules" && (
            <div className="space-y-5">
              <div className="text-center mb-2">
                <Shield size={32} className="mx-auto text-primary mb-2" />
                <h2 className="text-xl font-bold text-foreground">{tt("verify.rules.title")}</h2>
                <p className="text-base text-muted-foreground mt-1">
                  {tt("verify.rules.subtitle")}
                </p>
              </div>

              {/* Property-customised rules win when the host typed their own
                  in the setup wizard / property settings. Otherwise we show
                  the 7 default rules from the i18n table — already translated
                  in the active locale. */}
              <Card className="bg-muted/30">
                <CardContent className="p-4 text-base text-muted-foreground space-y-2">
                  {(houseRules ?? [
                    tt("verify.rules.default1"),
                    tt("verify.rules.default2"),
                    tt("verify.rules.default3"),
                    tt("verify.rules.default4"),
                    tt("verify.rules.default5"),
                    tt("verify.rules.default6"),
                    tt("verify.rules.default7"),
                  ]).map((rule, i) => (
                    <p key={i}>{i + 1}. {rule}</p>
                  ))}
                </CardContent>
              </Card>

              {/* Increased the gap so the checkbox + statement breathe a bit,
                  and added top/bottom padding so it doesn't feel crammed
                  against the rules card above and the signature input below. */}
              <div className="flex items-start gap-3 py-2">
                <Checkbox
                  checked={rulesAccepted}
                  onCheckedChange={(checked) => setRulesAccepted(checked === true)}
                  className="mt-1"
                />
                <Label className="text-base leading-relaxed cursor-pointer" onClick={() => setRulesAccepted(!rulesAccepted)}>
                  {tt("verify.rules.accept")}
                </Label>
              </div>

              <Separator />

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="signature">{tt("verify.rules.signature")}</Label>
                <Input
                  id="signature"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder={tt("verify.rules.signaturePlaceholder")}
                />
                <p className="text-xs text-muted-foreground">
                  {tt("verify.rules.signatureHelp")}
                </p>
              </div>

              {/* Error surface: full Alert with icon + heading instead of the
                  previous plain pink banner so it's unmissable. */}
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setStep("photos")}>
                  {tt("verify.back")}
                </Button>
                <Button
                  className="flex-1"
                  disabled={!rulesAccepted || !signature.trim() || loading}
                  onClick={handleSubmit}
                >
                  {loading ? <><Spinner className="h-4 w-4" /> {tt("verify.rules.aiVerifying")}</> : tt("verify.rules.complete")}
                </Button>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground justify-center">
                <Shield size={12} />
                <span>{tt("verify.rules.encrypted")}</span>
              </div>
            </div>
          )}

          {/* Done */}
          {step === "done" && (
            <div className="space-y-4 py-4">
              <div className="text-center space-y-2">
                {/* Aligned to the DS Badge `success`/`warning` palette
                    (emerald/amber). Until the DS exposes semantic
                    --success / --warning tokens we reuse the same Tailwind
                    palette the DS itself uses, instead of mixing green-*
                    with emerald-* and yellow-* with amber-*. */}
                <div className={cn(
                  "h-16 w-16 rounded-full flex items-center justify-center mx-auto",
                  aiResult?.autoVerified ? "bg-success" : "bg-warning"
                )}>
                  {aiResult?.autoVerified ? (
                    <Check size={32} className="text-success-foreground" />
                  ) : (
                    <Shield size={32} className="text-warning-foreground" />
                  )}
                </div>
                <h2 className="text-xl font-bold text-foreground">
                  {aiResult?.autoVerified ? tt("verify.done.verifiedTitle") : tt("verify.done.submittedTitle")}
                </h2>
                <p className="text-base text-muted-foreground">
                  {aiResult?.autoVerified
                    ? tt("verify.done.verifiedBody")
                    : tt("verify.done.submittedBody")}
                </p>
              </div>

              {/* AI verification details */}
              {aiResult && (
                <Card className={cn(
                  aiResult.autoVerified
                    ? "border-success-foreground/20 bg-success/50"
                    : "border-warning-foreground/20 bg-warning/50"
                )}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Badge variant={aiResult.autoVerified ? "success" : "warning"} className="text-sm">
                        {tt("verify.done.aiConfidence").replace(
                          "{confidence}",
                          tt(`verify.done.confidence.${(aiResult.confidence as "high" | "medium" | "low") ?? "medium"}` as TranslationKey)
                        )}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="flex items-center gap-1.5">
                        {/* X icon (destructive) for failed name match — was
                            previously a warning shield, easy to confuse with
                            the success check. The other two checks (expired,
                            image quality) keep the warning-shield treatment
                            because they're soft fails, not hard rejections. */}
                        {aiResult.nameMatch ? (
                          <Check size={14} className="text-success-foreground" />
                        ) : (
                          <X size={14} className="text-destructive" />
                        )}
                        <span className="text-foreground">{tt("verify.done.nameMatch")}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {aiResult.documentNotExpired ? (
                          <Check size={14} className="text-success-foreground" />
                        ) : (
                          <Shield size={14} className="text-destructive" />
                        )}
                        <span className="text-foreground">{tt("verify.done.notExpired")}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {aiResult.imageQuality === "good" ? (
                          <Check size={14} className="text-success-foreground" />
                        ) : (
                          <Shield size={14} className="text-warning-foreground" />
                        )}
                        <span className="text-foreground">{tt("verify.done.imageQuality").replace(
                          "{quality}",
                          tt(`verify.done.quality.${(aiResult.imageQuality as "good" | "medium" | "poor") ?? "medium"}` as TranslationKey)
                        )}</span>
                      </div>
                    </div>

                    {aiResult.extractedName && (
                      <div className="text-xs text-muted-foreground pt-1 border-t border-border">
                        {tt("verify.done.detected")}: {aiResult.extractedName} · {aiResult.extractedNationality} · {aiResult.extractedNumber}
                      </div>
                    )}

                    {aiResult.issues?.length > 0 && (
                      <div className="text-xs text-warning-foreground pt-1">
                        {/* Dedupe near-identical issue strings. The AI
                            sometimes emits the same finding twice with
                            slightly different wording (e.g. both "Name on
                            document does not match booking name" and "Name
                            mismatch: document says X, booking says Y").
                            Collapse on the leading 30 chars to deduplicate. */}
                        {Array.from(
                          new Map<string, string>(
                            (aiResult.issues as string[]).map((issue) => [
                              issue.toLowerCase().slice(0, 30),
                              issue,
                            ])
                          ).values()
                        ).map((issue: string, i: number) => (
                          <p key={i}>• {issue}</p>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* What-happens-next copy. Replaces the previous "smart access
                  code" card which promised a feature we don't ship for the
                  pilot (smart lock is scope-cut). Honest about both auto and
                  manual paths so the guest knows whether to expect anything
                  else. */}
              <Card className="bg-muted/30">
                <CardContent className="p-4 text-base text-muted-foreground space-y-1">
                  {aiResult?.autoVerified ? (
                    <>
                      <p>{tt("verify.done.nextAuto1")}</p>
                      <p>{tt("verify.done.nextAuto2")}</p>
                    </>
                  ) : (
                    <>
                      <p>{tt("verify.done.nextManual1")}</p>
                      <p>{tt("verify.done.nextManual2")}</p>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
          </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
