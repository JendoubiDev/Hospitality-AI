"use client";

import { useState, useRef } from "react";
import { useParams } from "next/navigation";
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

export default function VerifyPage() {
  const params = useParams();
  const token = params.token as string;

  const [step, setStep] = useState<Step>("info");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      .catch(() => setError("Could not read file."))
      .finally(() => setUploadingFront(false));
  }

  function handleBackChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBack(true);
    setError(null);
    processFile(file)
      .then(setBackPhoto)
      .catch(() => setError("Could not read file."))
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
        setError(data.error || "Verification failed");
      }
    } catch {
      setError("Something went wrong. Please try again.");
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
          <Badge variant="secondary" className="text-sm">Verification</Badge>
        </div>
        {/* Save & exit affordance — anyone in the funnel needs an emergency
            way out without losing the booking. The verification can be
            resumed via the same link from the email. */}
        {step !== "done" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (confirm("Leave verification? Your progress on this step won't be saved, but you can come back via the email link.")) {
                window.location.href = "https://staging.bedly.io";
              }
            }}
            className="text-muted-foreground"
          >
            Close
          </Button>
        )}
      </div>

      <Card className="w-full max-w-md">
        <CardContent className="p-6">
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
                  Step {current} of {steps.length}
                </p>
              </div>
            );
          })()}

          {/* Step 1: Document info */}
          {step === "info" && (
            <div className="space-y-5">
              <div className="text-center mb-2">
                <FileText size={32} className="mx-auto text-primary mb-2" />
                <h2 className="text-xl font-bold text-foreground">Document Details</h2>
                <p className="text-base text-muted-foreground mt-1">
                  Enter your ID information
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>Document Type</Label>
                <Select value={docType} onValueChange={setDocType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="passport">Passport</SelectItem>
                    <SelectItem value="id_card">ID Card</SelectItem>
                    <SelectItem value="driving_license">Driving License</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="doc-number">Document Number</Label>
                <Input
                  id="doc-number"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  placeholder="e.g. AB1234567"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nationality">Nationality</Label>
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
                  placeholder="e.g. Italian"
                />
              </div>

              <Button
                className="w-full"
                disabled={!docNumber.trim() || !nationality.trim()}
                onClick={() => setStep("photos")}
              >
                Continue
              </Button>
            </div>
          )}

          {/* Step 2: Photos */}
          {step === "photos" && (
            <div className="space-y-5">
              <div className="text-center mb-2">
                <Camera size={32} className="mx-auto text-primary mb-2" />
                <h2 className="text-xl font-bold text-foreground">Upload Document</h2>
                {/* The Photo/Image/PDF chips were removed: they looked
                    interactive but were purely decorative. The same info is
                    already in the helper sentence below + the file input
                    "accept" attribute. */}
                <p className="text-base text-muted-foreground mt-1">
                  Take a photo or upload an image/PDF of your document
                </p>
              </div>

              {/* Front */}
              <div>
                <p className="text-base font-medium text-foreground mb-2">Front of document</p>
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
                          <span className="text-sm text-muted-foreground">PDF uploaded</span>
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
                      <Badge variant="success" className="text-sm"><Check size={12} /> Captured</Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-sm"
                        onClick={() => frontInputRef.current?.click()}
                      >
                        Replace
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
                        <Spinner className="h-4 w-4" /> Processing…
                      </>
                    ) : (
                      <>
                        <Camera size={14} /> Upload front of document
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
                  <p className="text-base font-medium text-foreground mb-2">Back of document</p>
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
                            <span className="text-sm text-muted-foreground">PDF uploaded</span>
                          </div>
                        ) : (
                          <img src={backPhoto} alt="Back" className="w-full h-40 object-contain bg-muted/30" />
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <Badge variant="success" className="text-sm"><Check size={12} /> Captured</Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-sm"
                          onClick={() => backInputRef.current?.click()}
                        >
                          Replace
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
                          <Spinner className="h-4 w-4" /> Processing…
                        </>
                      ) : (
                        <>
                          <Camera size={14} /> Upload back of document
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setStep("info")}>
                  Back
                </Button>
                <Button
                  className="flex-1"
                  // Passport = front only; ID card / license = front + back.
                  disabled={!frontPhoto || (docType !== "passport" && !backPhoto)}
                  onClick={() => setStep("rules")}
                >
                  Continue
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: House rules + signature */}
          {step === "rules" && (
            <div className="space-y-5">
              <div className="text-center mb-2">
                <Shield size={32} className="mx-auto text-primary mb-2" />
                <h2 className="text-xl font-bold text-foreground">House Rules</h2>
                <p className="text-base text-muted-foreground mt-1">
                  Please read and accept our house rules
                </p>
              </div>

              <Card className="bg-muted/30">
                <CardContent className="p-4 text-base text-muted-foreground space-y-2">
                  <p>1. Check-in after 3:00 PM, check-out before 11:00 AM</p>
                  <p>2. No smoking inside the rooms</p>
                  <p>3. Quiet hours: 10:00 PM - 8:00 AM</p>
                  <p>4. No parties or events</p>
                  <p>5. Pets are welcome with prior arrangement</p>
                  <p>6. Please keep the room tidy</p>
                  <p>7. Report any damages immediately</p>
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
                  I have read and accept the house rules. I agree to comply with all regulations during my stay.
                </Label>
              </div>

              <Separator />

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="signature">Digital Signature</Label>
                <Input
                  id="signature"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder="Type your full name to sign"
                />
                <p className="text-xs text-muted-foreground">
                  By typing your name, you electronically sign this agreement.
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
                  Back
                </Button>
                <Button
                  className="flex-1"
                  disabled={!rulesAccepted || !signature.trim() || loading}
                  onClick={handleSubmit}
                >
                  {loading ? <><Spinner className="h-4 w-4" /> AI is verifying your document...</> : "Complete Verification"}
                </Button>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground justify-center">
                <Shield size={12} />
                <span>Your data is encrypted and auto-deleted after your stay</span>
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
                  {aiResult?.autoVerified ? "Identity Verified!" : "Document Submitted"}
                </h2>
                <p className="text-base text-muted-foreground">
                  {aiResult?.autoVerified
                    ? "AI has automatically verified your identity. You're all set for check-in."
                    : "Your document has been submitted and will be reviewed shortly."}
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
                        AI Verification: {aiResult.confidence} confidence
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
                        <span className="text-foreground">Name match</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {aiResult.documentNotExpired ? (
                          <Check size={14} className="text-success-foreground" />
                        ) : (
                          <Shield size={14} className="text-destructive" />
                        )}
                        <span className="text-foreground">Not expired</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {aiResult.imageQuality === "good" ? (
                          <Check size={14} className="text-success-foreground" />
                        ) : (
                          <Shield size={14} className="text-warning-foreground" />
                        )}
                        <span className="text-foreground">Image quality: {aiResult.imageQuality}</span>
                      </div>
                    </div>

                    {aiResult.extractedName && (
                      <div className="text-xs text-muted-foreground pt-1 border-t border-border">
                        Detected: {aiResult.extractedName} · {aiResult.extractedNationality} · {aiResult.extractedNumber}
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
                      <p>You&apos;re all set — nothing else to do before check-in.</p>
                      <p>Your host will reach out via email or WhatsApp with arrival details.</p>
                    </>
                  ) : (
                    <>
                      <p>Your host will review the document and confirm shortly.</p>
                      <p>If anything needs your attention they&apos;ll reach out via email or WhatsApp.</p>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
