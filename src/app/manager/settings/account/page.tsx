"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/context";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { AlertCircle, CheckCircle2, ShieldCheck, ShieldOff, Shield, Mail, Globe } from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LOCALE_LABELS, type Locale } from "@/lib/i18n/translations";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";

const locales: Locale[] = ["en", "it", "de", "fr"];

export default function AccountSettingsPage() {
  const { t, locale, setLocale } = useI18n();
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
    if (data.error) setMfaError(data.error);
    else { setMfaQrCode(data.qrCode); setMfaSecret(data.secret); setMfaFactorId(data.factorId); }
    setMfaEnrolling(false);
  };

  const handleVerifyMfa = async () => {
    setMfaError("");
    if (mfaCode.length !== 6) { setMfaError(t("account.enter6digitError")); return; }
    const res = await fetch("/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", factorId: mfaFactorId, code: mfaCode }),
    });
    const data = await res.json();
    if (data.error) setMfaError(data.error);
    else { setMfaEnabled(true); setMfaQrCode(null); setMfaSecret(null); setMfaCode(""); toast.success(t("account.2faEnabled")); }
  };

  const handleDisableMfa = async () => {
    setMfaError("");
    const res = await fetch("/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unenroll", factorId: mfaFactorId }),
    });
    const data = await res.json();
    if (data.error) setMfaError(data.error);
    else { setMfaEnabled(false); setMfaFactorId(null); toast.success(t("account.2faDisabled")); }
  };

  const handleChangePassword = async () => {
    setError("");
    if (newPassword !== confirmPassword) { setError(t("account.passwordsMismatch")); return; }
    if (newPassword.length < 8) { setError(t("account.passwordTooShort")); return; }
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
        setError(t("account.currentPasswordIncorrect") || "Current password is incorrect");
        setSaving(false);
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;

      toast.success(t("account.passwordUpdated"));
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      {/* ══════ SECURITY ══════ */}
      <Card>
        <div className="flex items-center gap-3 px-5 pt-5 pb-3">
          <div className="h-9 w-9 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
            <Shield size={18} className="text-amber-500" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground text-sm">{t("account.sectionSecurity")}</h3>
            <p className="text-xs text-muted-foreground">{t("account.securityDesc")}</p>
          </div>
        </div>
        <CardContent className="px-5 pb-5 pt-2 space-y-6">
          {/* 2FA */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-foreground">{t("account.2faTitle")}</h4>
              {!mfaLoading && (
                <Badge variant={mfaEnabled ? "success" : "secondary"}>
                  {mfaEnabled ? t("account.enabled") : t("account.disabled")}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{t("account.2faDesc")}</p>

            {mfaLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Spinner className="h-4 w-4" /> {t("common.loading")}
              </div>
            ) : mfaEnabled ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <ShieldCheck size={16} className="text-primary" />
                  {t("account.2faProtected")}
                </div>
                <Button variant="outline" size="sm" onClick={handleDisableMfa}>
                  <ShieldOff size={14} /> {t("account.disable2fa")}
                </Button>
              </div>
            ) : mfaQrCode ? (
              <div className="space-y-4">
                <p className="text-sm text-foreground font-medium">{t("account.scanQr")}</p>
                <div className="flex justify-center">
                  <img src={mfaQrCode} alt="MFA QR Code" className="w-48 h-48 rounded-xl" />
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground mb-1">{t("account.manualCode")}</p>
                  <code className="text-xs bg-muted px-3 py-1.5 rounded-lg font-mono select-all">{mfaSecret}</code>
                </div>
                <div className="space-y-2 max-w-xs">
                  <Label>{t("account.enter6digit")}</Label>
                  <Input
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    maxLength={6}
                    className="font-mono text-center text-lg tracking-widest"
                  />
                </div>
                {mfaError && <Alert variant="destructive"><AlertCircle size={16} /><AlertTitle>{mfaError}</AlertTitle></Alert>}
                <Button onClick={handleVerifyMfa} disabled={mfaCode.length !== 6}>
                  {t("account.verifyEnable")}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {mfaError && <Alert variant="destructive"><AlertCircle size={16} /><AlertTitle>{mfaError}</AlertTitle></Alert>}
                <Button onClick={handleEnrollMfa} disabled={mfaEnrolling}>
                  {mfaEnrolling ? t("account.settingUp") : t("account.setup2fa")}
                </Button>
              </div>
            )}
          </div>

          <Separator />

          {/* Change Password */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-foreground">{t("account.changePassword")}</h4>

            {error && <Alert variant="destructive"><AlertCircle size={16} /><AlertTitle>{error}</AlertTitle></Alert>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2 sm:col-span-2">
                <Label>{t("account.currentPassword")}</Label>
                <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="max-w-sm" />
              </div>
              <div className="space-y-2">
                <Label>{t("account.newPassword")}</Label>
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>{t("account.confirmPassword")}</Label>
                <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
            </div>
            <Button onClick={handleChangePassword} disabled={saving || !currentPassword || !newPassword}>
              {saving ? "..." : t("account.updatePassword")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ══════ ACCOUNT ══════ */}
      <Card>
        <div className="flex items-center gap-3 px-5 pt-5 pb-3">
          <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
            <Mail size={18} className="text-blue-500" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground text-sm">{t("account.sectionAccount")}</h3>
            <p className="text-xs text-muted-foreground">{t("account.accountDesc")}</p>
          </div>
        </div>
        <CardContent className="px-5 pb-5 pt-2 space-y-6">
          {/* Change Email */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-foreground">{t("account.changeEmail")}</h4>

            {emailError && <Alert variant="destructive"><AlertCircle size={16} /><AlertTitle>{emailError}</AlertTitle></Alert>}
            {emailSuccess && <Alert variant="success"><CheckCircle2 size={16} /><AlertTitle>{t("alert.emailSent")}</AlertTitle></Alert>}

            {!emailSuccess && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t("account.newEmail")}</Label>
                    <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="new@email.com" />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("account.currentPassword")}</Label>
                    <Input type="password" value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} />
                  </div>
                </div>
                <Button
                  disabled={emailSaving || !newEmail || !emailPassword}
                  onClick={async () => {
                    setEmailError("");
                    if (!newEmail.includes("@")) { setEmailError(t("account.invalidEmail")); return; }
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
                      setEmailError(err instanceof Error ? err.message : t("common.error"));
                    }
                    setEmailSaving(false);
                  }}
                >
                  {emailSaving ? "..." : t("account.updateEmail")}
                </Button>
              </>
            )}
          </div>

          <Separator />

          {/* Language */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Globe size={16} className="text-muted-foreground" />
              <h4 className="text-sm font-medium text-foreground">{t("settings.language")}</h4>
            </div>
            <div className="max-w-xs">
              <Select value={locale} onValueChange={(v) => setLocale(v as Locale)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {locales.map((l) => (
                    <SelectItem key={l} value={l}>{LOCALE_LABELS[l]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
