"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Building2, Copy, Check as CheckIcon, Clock, Upload, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { formatMoney, normalizeCurrency, type BookingCurrency } from "@/lib/currency";

interface TransferInfo {
  booking_ref: string;
  status: string;
  guest_name: string;
  room_name: string;
  property_name: string;
  check_in: string;
  amount_due: number;
  currency?: BookingCurrency;
  payment_due_at: string | null;
  receipt_uploaded: boolean;
  bank: {
    iban: string;
    iban_pretty: string;
    account_holder: string;
    bank_name: string | null;
    bic: string | null;
    instructions: string | null;
  };
}

function BankTransferContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const ref = params.ref as string;

  const emailFromUrl = searchParams.get("email") ?? "";

  const [email, setEmail] = useState(emailFromUrl);
  const [emailInput, setEmailInput] = useState("");
  const [info, setInfo] = useState<TransferInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!emailFromUrl);
  const [copied, setCopied] = useState<"iban" | "ref" | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(false);

  useEffect(() => {
    if (!email) return;
    setLoading(true);
    setError(null);
    fetch(`/api/bookings/bank-transfer-info?ref=${ref}&email=${encodeURIComponent(email)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else {
          setInfo(data);
          setUploaded(data.receipt_uploaded);
        }
      })
      .catch(() => setError("Failed to load booking"))
      .finally(() => setLoading(false));
  }, [ref, email]);

  const copy = async (value: string, label: "iban" | "ref") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error("Copy failed");
    }
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("ref", ref);
      const res = await fetch("/api/bookings/receipt", { method: "POST", body: fd });
      if (!res.ok) throw new Error("upload failed");
      setUploaded(true);
      toast.success("Receipt uploaded — the host will confirm your booking shortly.");
    } catch {
      toast.error("Upload failed. Try again.");
    }
    setUploading(false);
  };

  // No email available yet — show verification form
  if (!email) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-6 space-y-4">
            <h1 className="text-xl font-bold text-foreground">Verify your booking</h1>
            <p className="text-muted-foreground text-sm">Enter the email address you used when booking to view your transfer details.</p>
            <Input
              type="email"
              placeholder="your@email.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && emailInput) setEmail(emailInput.trim()); }}
            />
            <Button
              className="w-full"
              disabled={!emailInput}
              onClick={() => setEmail(emailInput.trim())}
            >
              Continue
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-muted-foreground">Loading…</p>
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-6 text-center space-y-3">
            <h1 className="text-xl font-bold text-foreground">Booking not found</h1>
            <p className="text-muted-foreground">{error || "We couldn't find this reservation."}</p>
            {emailFromUrl && (
              <Button variant="outline" onClick={() => { setEmail(""); setError(null); setInfo(null); }}>
                Try a different email
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const dueDate = info.payment_due_at ? new Date(info.payment_due_at) : null;

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-lg mx-auto space-y-4 pt-8">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
            <Building2 size={28} className="text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Complete your bank transfer</h1>
          <p className="text-muted-foreground mt-1">Booking <strong>#{info.booking_ref}</strong> at {info.property_name}</p>
        </div>

        {dueDate && (
          <Card className="bg-warning border-warning-foreground/20">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Clock size={18} className="text-warning-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-900">
                    Transfer due by {dueDate.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
                  </p>
                  <p className="text-xs text-warning-foreground mt-0.5">
                    If the payment doesn&apos;t arrive by this date, your booking will be automatically cancelled.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-5 space-y-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Amount to transfer</div>
              <div className="text-3xl font-bold text-foreground mt-1">{formatMoney(info.amount_due, info.currency ?? "EUR", { decimals: 2 })}</div>
            </div>

            <div className="pt-3 border-t border-border space-y-3">
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">IBAN</div>
                <div className="flex items-center gap-2 mt-1">
                  <code className="font-mono text-base text-foreground flex-1 select-all">{info.bank.iban_pretty}</code>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => copy(info.bank.iban, "iban")}
                    aria-label="Copy IBAN"
                  >
                    {copied === "iban" ? <CheckIcon size={14} className="text-success-foreground" /> : <Copy size={14} />}
                  </Button>
                </div>
              </div>

              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Account holder</div>
                <div className="text-base text-foreground mt-1">{info.bank.account_holder}</div>
              </div>

              {info.bank.bank_name && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">Bank</div>
                  <div className="text-base text-foreground mt-1">{info.bank.bank_name}</div>
                </div>
              )}

              {info.bank.bic && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">BIC / SWIFT</div>
                  <div className="font-mono text-base text-foreground mt-1">{info.bank.bic}</div>
                </div>
              )}

              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">Reference (use in the description)</div>
                <div className="flex items-center gap-2 mt-1">
                  <code className="font-mono text-base text-foreground flex-1 select-all">
                    {info.booking_ref} {info.guest_name}
                  </code>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => copy(`${info.booking_ref} ${info.guest_name}`, "ref")}
                    aria-label="Copy reference"
                  >
                    {copied === "ref" ? <CheckIcon size={14} className="text-success-foreground" /> : <Copy size={14} />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Include this exact text so we can match your payment.
                </p>
              </div>
            </div>

            {info.bank.instructions && (
              <div className="pt-3 border-t border-border">
                <div className="text-xs uppercase tracking-wider text-muted-foreground mb-1.5">Additional instructions</div>
                <p className="text-sm text-foreground">{info.bank.instructions}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Receipt upload */}
        <Card>
          <CardContent className="p-5 space-y-3">
            <div>
              <h3 className="font-semibold text-foreground">Upload receipt (optional)</h3>
              <p className="text-sm text-muted-foreground mt-0.5">
                Speeds up confirmation. Your host will check the transfer anyway.
              </p>
            </div>
            {uploaded ? (
              <div className="flex items-center gap-2 text-sm text-success-foreground">
                <CheckCircle2 size={16} />
                Receipt uploaded — awaiting host confirmation.
              </div>
            ) : (
              <label className="block">
                <Button variant="outline" asChild disabled={uploading} className="w-full">
                  <span>
                    <Upload size={14} className="mr-1.5" />
                    {uploading ? "Uploading…" : "Choose file (PDF or image)"}
                  </span>
                </Button>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload(file);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </CardContent>
        </Card>

        <div className="text-center pt-2">
          <Badge variant="secondary" className="mb-3">Status: {info.status}</Badge>
          <div>
            <Button variant="ghost" asChild>
              <Link href="/">Back to home</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BankTransferPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-muted-foreground">Loading…</p>
      </div>
    }>
      <BankTransferContent />
    </Suspense>
  );
}
