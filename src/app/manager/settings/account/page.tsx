"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import { PLAN_LABELS, PLAN_PRICES } from "@/lib/plans/config";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LOCALE_LABELS, type Locale } from "@/lib/i18n/translations";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { ArrowRight, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";

const locales: Locale[] = ["en", "it", "de", "fr"];

export default function AccountSettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { plan } = usePlan();
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailSuccess, setEmailSuccess] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // MFA state
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaLoading, setMfaLoading] = useState(true);
  const [mfaQrCode, setMfaQrCode] = useState<string | null>(null);
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaError, setMfaError] = useState("");
  const [mfaEnrolling, setMfaEnrolling] = useState(false);

  useEffect(() => {
    fetch("/api/auth/mfa")
      .then((r) => r.json())
      .then((data) => {
        setMfaEnabled(data.enabled || false);
        setMfaFactorId(data.factorId || null);
      })
      .catch(() => {})
      .finally(() => setMfaLoading(false));
  }, []);

  const handleEnrollMfa = async () => {
    setMfaError("");
    setMfaEnrolling(true);
    const res = await fetch("/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "enroll" }),
    });
    const data = await res.json();
    if (data.error) {
      setMfaError(data.error);
    } else {
      setMfaQrCode(data.qrCode);
      setMfaSecret(data.secret);
      setMfaFactorId(data.factorId);
    }
    setMfaEnrolling(false);
  };

  const handleVerifyMfa = async () => {
    setMfaError("");
    if (mfaCode.length !== 6) { setMfaError("Enter a 6-digit code"); return; }
    const res = await fetch("/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", factorId: mfaFactorId, code: mfaCode }),
    });
    const data = await res.json();
    if (data.error) {
      setMfaError(data.error);
    } else {
      setMfaEnabled(true);
      setMfaQrCode(null);
      setMfaSecret(null);
      setMfaCode("");
      toast.success("Two-factor authentication enabled");
    }
  };

  const handleDisableMfa = async () => {
    setMfaError("");
    const res = await fetch("/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unenroll", factorId: mfaFactorId }),
    });
    const data = await res.json();
    if (data.error) {
      setMfaError(data.error);
    } else {
      setMfaEnabled(false);
      setMfaFactorId(null);
      toast.success("Two-factor authentication disabled");
    }
  };

  const handleChangePassword = async () => {
    setError("");
    if (newPassword !== confirmPassword) {
      setError("Passwords don't match");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setSaving(true);
    try {
      // C-10: Verify current password by re-authenticating before updating
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) throw new Error("Not authenticated");

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (signInError) {
        setError("Current password is incorrect");
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;

      toast.success("Password updated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Plan & Billing */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">Plan & Billing</h3>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Badge variant={plan === "free" ? "secondary" : "default"} className="text-sm px-3 py-1">
                {PLAN_LABELS[plan]}
              </Badge>
              <span className="text-sm text-muted-foreground">
                €{PLAN_PRICES[plan]}/mo
              </span>
            </div>
            <div className="flex items-center gap-2">
              {plan !== "free" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const res = await fetch("/api/stripe/portal", { method: "POST" });
                    const data = await res.json();
                    if (data.url) window.location.href = data.url;
                    else toast.error(data.error || "Failed to open billing portal");
                  }}
                >
                  Manage billing
                </Button>
              )}
              {plan !== "business" && (
                <Button
                  size="sm"
                  onClick={async () => {
                    const targetPlan = plan === "free" ? "pro" : "business";
                    const res = await fetch("/api/stripe/subscribe", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ plan: targetPlan }),
                    });
                    const data = await res.json();
                    if (data.url) window.location.href = data.url;
                    else toast.error(data.error || "Failed to start checkout");
                  }}
                >
                  Upgrade to {plan === "free" ? "Pro" : "Business"} <ArrowRight size={14} />
                </Button>
              )}
            </div>
          </div>
          {plan === "free" && (
            <p className="text-sm text-muted-foreground">
              You&apos;re on the Free plan (1 room, 10 bookings/month, 5% fee). Upgrade to Pro for unlimited bookings and 0% fees.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Two-Factor Authentication */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Two-Factor Authentication</h3>
            {!mfaLoading && (
              <Badge variant={mfaEnabled ? "success" : "secondary"}>
                {mfaEnabled ? "Enabled" : "Disabled"}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Add an extra layer of security to your account using an authenticator app like Google Authenticator or Authy.
          </p>

          {mfaLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner className="h-4 w-4" /> Loading...
            </div>
          ) : mfaEnabled ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-foreground">
                <ShieldCheck size={16} className="text-primary" />
                Your account is protected with two-factor authentication.
              </div>
              <Button variant="outline" size="sm" onClick={handleDisableMfa}>
                <ShieldOff size={14} /> Disable 2FA
              </Button>
            </div>
          ) : mfaQrCode ? (
            <div className="space-y-4">
              <p className="text-sm text-foreground font-medium">
                Scan this QR code with your authenticator app:
              </p>
              <div className="flex justify-center">
                <Image src={mfaQrCode} alt="MFA QR Code" width={192} height={192} className="w-48 h-48" />
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground mb-1">Or enter this code manually:</p>
                <code className="text-xs bg-muted px-3 py-1.5 rounded-lg font-mono select-all">{mfaSecret}</code>
              </div>
              <div className="space-y-2 max-w-xs">
                <Label>Enter the 6-digit code from your app</Label>
                <Input
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  maxLength={6}
                  className="font-mono text-center text-lg tracking-widest"
                />
              </div>
              {mfaError && (
                <Alert variant="destructive"><AlertDescription>{mfaError}</AlertDescription></Alert>
              )}
              <Button onClick={handleVerifyMfa} disabled={mfaCode.length !== 6}>
                Verify &amp; Enable 2FA
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {mfaError && (
                <Alert variant="destructive"><AlertDescription>{mfaError}</AlertDescription></Alert>
              )}
              <Button onClick={handleEnrollMfa} disabled={mfaEnrolling}>
                {mfaEnrolling ? "Setting up..." : "Set up 2FA"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Change Email */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">Change Email</h3>

          {emailError && (
            <Alert variant="destructive"><AlertDescription>{emailError}</AlertDescription></Alert>
          )}
          {emailSuccess && (
            <Alert><AlertDescription>Confirmation email sent to {newEmail}. Check your inbox to complete the change.</AlertDescription></Alert>
          )}

          {!emailSuccess && (
            <>
              <div className="space-y-2 max-w-xs">
                <Label>New Email</Label>
                <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="new@email.com" />
              </div>
              <div className="space-y-2 max-w-xs">
                <Label>Current Password</Label>
                <Input type="password" value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} />
              </div>
              <Button
                disabled={emailSaving || !newEmail || !emailPassword}
                onClick={async () => {
                  setEmailError("");
                  if (!newEmail.includes("@")) { setEmailError("Invalid email"); return; }
                  setEmailSaving(true);
                  try {
                    const res = await fetch("/api/auth/update-email", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ newEmail, password: emailPassword }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || "Failed");
                    setEmailSuccess(true);
                  } catch (err) {
                    setEmailError(err instanceof Error ? err.message : "Failed to update email");
                  }
                  setEmailSaving(false);
                }}
              >
                {emailSaving ? "..." : "Update Email"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* Language */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">{t("settings.language")}</h3>
          <div className="space-y-2 max-w-xs">
            <Label>{t("settings.language")}</Label>
            <Select value={locale} onValueChange={(v) => setLocale(v as Locale)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {locales.map((l) => (
                  <SelectItem key={l} value={l}>{LOCALE_LABELS[l]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">Change Password</h3>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2 max-w-xs">
            <Label>Current Password</Label>
            <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div className="space-y-2 max-w-xs">
            <Label>New Password</Label>
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <div className="space-y-2 max-w-xs">
            <Label>Confirm New Password</Label>
            <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>
          <Button onClick={handleChangePassword} disabled={saving || !currentPassword || !newPassword}>
            {saving ? "..." : "Update Password"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
