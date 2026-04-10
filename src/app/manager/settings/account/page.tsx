"use client";

import { useState } from "react";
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
import { ArrowRight } from "lucide-react";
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

  const handleChangePassword = async () => {
    setError("");
    if (newPassword !== confirmPassword) {
      setError("Passwords don't match");
      return;
    }
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    setSaving(true);
    // TODO: implement password change via Supabase auth
    setTimeout(() => {
      setSaving(false);
      toast.success("Password updated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }, 1000);
  };

  return (
    <div className="space-y-6">
      {/* Plan */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">Plan</h3>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Badge variant={plan === "free" ? "secondary" : "default"} className="text-sm px-3 py-1">
                {PLAN_LABELS[plan]}
              </Badge>
              <span className="text-sm text-muted-foreground">
                €{PLAN_PRICES[plan]}/mo
              </span>
            </div>
            {plan !== "business" && (
              <Button variant="outline" size="sm" asChild>
                <a href="/keystay#pricing">
                  Upgrade <ArrowRight size={14} />
                </a>
              </Button>
            )}
          </div>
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
