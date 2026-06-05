"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useI18n } from "@/lib/i18n/context";
import { createClient } from "@/lib/supabase/client";
import { useDirtyForm } from "@/lib/hooks/use-dirty-form";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { AlertCircle, CheckCircle2, ShieldCheck, ShieldOff, Shield, Mail, Globe, UserCircle, Trash2 } from "lucide-react";
import {
  ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader,
  ResponsiveDialogTitle, ResponsiveDialogDescription, ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LOCALE_LABELS, type Locale } from "@/lib/i18n/translations";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";
import { SettingsHeader } from "@/components/manager/SettingsHeader";

const locales: Locale[] = ["en", "it", "de", "fr"];

// Each section on this page is intentionally atomic:
//   - MFA: discrete actions (enroll / verify / disable) — no save needed
//   - Change Email: sub-form with own submit
//   - Language: immediate switcher (correct UX — user wants to SEE the change now)
//
// We do NOT want a global "Save changes" sticky bar here: there is no batch
// state to save. Instead the only place dirty-state matters is the email
// change sub-form: if the user types new email + password and navigates away,
// we should warn them so they don't silently lose the input.
export default function AccountSettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailSuccess, setEmailSuccess] = useState(false);

  // Dirty detection scoped to the Change Email sub-form. Triggers a
  // beforeunload prompt when both fields are partially filled.
  const emailFormSnapshot = useMemo(
    () => JSON.stringify({ newEmail, emailPassword }),
    [newEmail, emailPassword],
  );
  const emailFormBaseline = JSON.stringify({ newEmail: "", emailPassword: "" });
  // Reset baseline once the email change succeeds so the warning stops.
  const emailFormDirty = useDirtyForm(
    emailSuccess ? emailFormBaseline : emailFormSnapshot,
    emailFormBaseline,
  );

  // MFA state
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaLoading, setMfaLoading] = useState(true);
  const [mfaQrCode, setMfaQrCode] = useState<string | null>(null);
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaError, setMfaError] = useState("");
  const [mfaEnrolling, setMfaEnrolling] = useState(false);

  // Delete account state
  const router = useRouter();
  const [currentEmail, setCurrentEmail] = useState("");
  const [delOpen, setDelOpen] = useState(false);
  const [delCodeSent, setDelCodeSent] = useState(false);
  const [delSending, setDelSending] = useState(false);
  const [delCode, setDelCode] = useState("");
  const [delConfirmWord, setDelConfirmWord] = useState("");
  const [delBusy, setDelBusy] = useState(false);

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setCurrentEmail(data.user?.email ?? ""));
  }, []);

  async function sendDeleteCode() {
    setDelSending(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: currentEmail }),
      });
      const data = (await res.json().catch(() => ({}))) as { otpSent?: boolean };
      // send-otp returns 200 with otpSent:false when rate-limited or the
      // address is a Google-only account — don't claim a code was sent.
      if (!res.ok || !data.otpSent) {
        toast.error(t("common.error"));
      } else {
        setDelCodeSent(true);
        toast.success(t("account.deleteCodeSent"));
      }
    } catch {
      toast.error(t("common.error"));
    }
    setDelSending(false);
  }

  async function confirmDelete() {
    setDelBusy(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: delCode.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || t("account.deleteFailed"));
      }
      await createClient().auth.signOut();
      router.push("/account-deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("account.deleteFailed"));
      setDelBusy(false);
    }
  }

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

  return (
    <div className="space-y-6">
      <SettingsHeader icon={UserCircle} title={t("settings.account")} subtitle={t("settings.accountSubtitle")} />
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

        </CardContent>
      </Card>

      {/* ══════ ACCOUNT ══════ */}
      <Card>
        <div className="flex items-center gap-3 px-5 pt-5 pb-3">
          <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
            <Mail size={18} className="text-info-foreground" />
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
                  disabled={emailSaving || !emailFormDirty || !newEmail || !emailPassword}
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

      {/* ══════ DANGER ZONE ══════ */}
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <Trash2 size={16} className="text-destructive" />
            <h4 className="text-sm font-medium text-foreground">{t("account.deleteTitle")}</h4>
          </div>
          <p className="text-sm text-muted-foreground">{t("account.deleteDesc")}</p>
          <Button variant="destructive" onClick={() => setDelOpen(true)}>
            {t("account.deleteButton")}
          </Button>
        </CardContent>
      </Card>

      <ResponsiveDialog open={delOpen} onOpenChange={(o) => { if (!delBusy) { setDelOpen(o); if (!o) { setDelCodeSent(false); setDelCode(""); setDelConfirmWord(""); } } }}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("account.deleteDialogTitle")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{t("account.deleteDialogDesc")}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <div className="px-4 pb-2 space-y-3">
            {!delCodeSent ? (
              <Button variant="outline" onClick={sendDeleteCode} disabled={delSending || !currentEmail}>
                {delSending ? "..." : t("account.deleteSendCode")}
              </Button>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label>{t("account.deleteCodeLabel")}</Label>
                  <Input value={delCode} onChange={(e) => setDelCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("account.deleteConfirmLabel")}</Label>
                  <Input value={delConfirmWord} onChange={(e) => setDelConfirmWord(e.target.value)} />
                </div>
              </>
            )}
          </div>
          <ResponsiveDialogFooter>
            <Button variant="outline" onClick={() => { setDelOpen(false); setDelCodeSent(false); setDelCode(""); setDelConfirmWord(""); }} disabled={delBusy}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={delBusy || !delCodeSent || delCode.trim().length === 0 || delConfirmWord.trim().toUpperCase() !== t("account.deleteConfirmWord").toUpperCase()}
            >
              {delBusy ? "..." : t("account.deleteConfirmButton")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
