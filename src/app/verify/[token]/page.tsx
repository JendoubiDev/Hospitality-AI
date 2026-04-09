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
import { Key, Camera, Check, Shield, FileText, FileUp } from "lucide-react";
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

  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);

  const [uploadingFront, setUploadingFront] = useState(false);
  const [uploadingBack, setUploadingBack] = useState(false);

  function handleFrontChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFront(true);
    setError(null);

    if (file.type === "application/pdf") {
      pdfToImage(file).then(setFrontPhoto).catch(() => setError("Could not read PDF.")).finally(() => setUploadingFront(false));
    } else {
      const reader = new FileReader();
      reader.onload = () => { setFrontPhoto(reader.result as string); setUploadingFront(false); };
      reader.onerror = () => { setError("Could not read file."); setUploadingFront(false); };
      reader.readAsDataURL(file);
    }
  }

  function handleBackChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBack(true);
    setError(null);

    if (file.type === "application/pdf") {
      pdfToImage(file).then(setBackPhoto).catch(() => setError("Could not read PDF.")).finally(() => setUploadingBack(false));
    } else {
      const reader = new FileReader();
      reader.onload = () => { setBackPhoto(reader.result as string); setUploadingBack(false); };
      reader.onerror = () => { setError("Could not read file."); setUploadingBack(false); };
      reader.readAsDataURL(file);
    }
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
      <div className="flex items-center gap-2 mb-8">
        <Key size={20} className="text-primary" />
        <span className="font-bold text-foreground">KeyStay</span>
        <Badge variant="secondary" className="text-xs">Verification</Badge>
      </div>

      <Card className="w-full max-w-md">
        <CardContent className="p-6">
          {/* Progress */}
          {step !== "done" && (
            <div className="flex gap-2 mb-6">
              {(["info", "photos", "rules"] as const).map((s, i) => (
                <div
                  key={s}
                  className={cn(
                    "flex-1 h-1.5 rounded-full transition-colors",
                    (["info", "photos", "rules"] as const).indexOf(step) >= i
                      ? "bg-primary"
                      : "bg-border"
                  )}
                />
              ))}
            </div>
          )}

          {/* Step 1: Document info */}
          {step === "info" && (
            <div className="space-y-5">
              <div className="text-center mb-2">
                <FileText size={32} className="mx-auto text-primary mb-2" />
                <h2 className="text-xl font-bold text-foreground">Document Details</h2>
                <p className="text-sm text-muted-foreground mt-1">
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
                  onChange={(e) => setNationality(e.target.value)}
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
                <p className="text-sm text-muted-foreground mt-1">
                  Take a photo or upload an image/PDF of your document
                </p>
                <div className="flex items-center justify-center gap-2 mt-2">
                  <Badge variant="secondary" className="text-xs"><Camera size={10} /> Photo</Badge>
                  <Badge variant="secondary" className="text-xs"><FileUp size={10} /> Image</Badge>
                  <Badge variant="secondary" className="text-xs"><FileText size={10} /> PDF</Badge>
                </div>
              </div>

              {/* Front */}
              <div>
                <Label className="mb-2 block">Front of document</Label>
                <input
                  ref={frontInputRef}
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  onChange={handleFrontChange}
                  className="hidden"
                />
                {frontPhoto ? (
                  <div className="relative rounded-xl overflow-hidden border border-border">
                    <img src={frontPhoto} alt="Front" className="w-full h-40 object-cover" />
                    <Badge variant="success" className="absolute top-2 right-2 text-xs">
                      <Check size={12} /> Captured
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute bottom-2 right-2 bg-background/80 text-xs"
                      onClick={() => frontInputRef.current?.click()}
                    >
                      Retake
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    className="w-full h-32 border-dashed flex-col gap-2"
                    disabled={uploadingFront}
                    onClick={() => frontInputRef.current?.click()}
                  >
                    {uploadingFront ? (
                      <><Spinner className="h-5 w-5" /><span className="text-sm text-muted-foreground">Processing...</span></>
                    ) : (
                      <><Camera size={24} className="text-muted-foreground" /><span className="text-sm text-muted-foreground">Photo, file, or PDF</span></>
                    )}
                  </Button>
                )}
              </div>

              {/* Back */}
              <div>
                <Label className="mb-2 block">Back of document</Label>
                <input
                  ref={backInputRef}
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  onChange={handleBackChange}
                  className="hidden"
                />
                {backPhoto ? (
                  <div className="relative rounded-xl overflow-hidden border border-border">
                    <img src={backPhoto} alt="Back" className="w-full h-40 object-cover" />
                    <Badge variant="success" className="absolute top-2 right-2 text-xs">
                      <Check size={12} /> Captured
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute bottom-2 right-2 bg-background/80 text-xs"
                      onClick={() => backInputRef.current?.click()}
                    >
                      Retake
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    className="w-full h-32 border-dashed flex-col gap-2"
                    disabled={uploadingBack}
                    onClick={() => backInputRef.current?.click()}
                  >
                    {uploadingBack ? (
                      <><Spinner className="h-5 w-5" /><span className="text-sm text-muted-foreground">Processing...</span></>
                    ) : (
                      <><Camera size={24} className="text-muted-foreground" /><span className="text-sm text-muted-foreground">Photo, file, or PDF</span></>
                    )}
                  </Button>
                )}
              </div>

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setStep("info")}>
                  Back
                </Button>
                <Button
                  className="flex-1"
                  disabled={!frontPhoto}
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
                <p className="text-sm text-muted-foreground mt-1">
                  Please read and accept our house rules
                </p>
              </div>

              <Card className="bg-muted/30">
                <CardContent className="p-4 text-sm text-muted-foreground space-y-2">
                  <p>1. Check-in after 3:00 PM, check-out before 11:00 AM</p>
                  <p>2. No smoking inside the rooms</p>
                  <p>3. Quiet hours: 10:00 PM - 8:00 AM</p>
                  <p>4. No parties or events</p>
                  <p>5. Pets are welcome with prior arrangement</p>
                  <p>6. Please keep the room tidy</p>
                  <p>7. Report any damages immediately</p>
                </CardContent>
              </Card>

              <div className="flex items-start gap-3">
                <Checkbox
                  checked={rulesAccepted}
                  onCheckedChange={(checked) => setRulesAccepted(checked === true)}
                  className="mt-0.5"
                />
                <Label className="text-sm leading-relaxed cursor-pointer" onClick={() => setRulesAccepted(!rulesAccepted)}>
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

              {error && (
                <div className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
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
                <div className={cn(
                  "h-16 w-16 rounded-full flex items-center justify-center mx-auto",
                  aiResult?.autoVerified ? "bg-green-100" : "bg-yellow-100"
                )}>
                  {aiResult?.autoVerified ? (
                    <Check size={32} className="text-green-600" />
                  ) : (
                    <Shield size={32} className="text-yellow-600" />
                  )}
                </div>
                <h2 className="text-xl font-bold text-foreground">
                  {aiResult?.autoVerified ? "Identity Verified!" : "Document Submitted"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {aiResult?.autoVerified
                    ? "AI has automatically verified your identity. You're all set for check-in."
                    : "Your document has been submitted and will be reviewed shortly."}
                </p>
              </div>

              {/* AI verification details */}
              {aiResult && (
                <Card className={cn(
                  "border",
                  aiResult.autoVerified ? "border-green-200 bg-green-50" : "border-yellow-200 bg-yellow-50"
                )}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Badge variant={aiResult.autoVerified ? "success" : "warning"} className="text-xs">
                        AI Verification: {aiResult.confidence} confidence
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="flex items-center gap-1.5">
                        {aiResult.nameMatch ? (
                          <Check size={14} className="text-green-600" />
                        ) : (
                          <Shield size={14} className="text-yellow-600" />
                        )}
                        <span className="text-foreground">Name match</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {aiResult.documentNotExpired ? (
                          <Check size={14} className="text-green-600" />
                        ) : (
                          <Shield size={14} className="text-red-600" />
                        )}
                        <span className="text-foreground">Not expired</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {aiResult.imageQuality === "good" ? (
                          <Check size={14} className="text-green-600" />
                        ) : (
                          <Shield size={14} className="text-yellow-600" />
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
                      <div className="text-xs text-yellow-700 pt-1">
                        {aiResult.issues.map((issue: string, i: number) => (
                          <p key={i}>• {issue}</p>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              <Card className="bg-muted/30">
                <CardContent className="p-4 text-sm text-muted-foreground space-y-1">
                  <p>Your smart access code will be sent 24 hours before arrival.</p>
                  <p>Check your WhatsApp or email for details.</p>
                </CardContent>
              </Card>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
