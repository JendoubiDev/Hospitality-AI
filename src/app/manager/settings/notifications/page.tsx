"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, Mail, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { SettingsHeader } from "@/components/manager/SettingsHeader";
import {
  DEFAULT_PREFERENCES,
  CATEGORY_LABELS,
  CATEGORY_DESCRIPTIONS,
  type NotificationPreferences,
  type NotificationCategory,
  type NotificationChannel,
} from "@/lib/notifications/preferences";

const CATEGORIES: NotificationCategory[] = [
  "new_booking",
  "cancellation",
  "check_in",
  "check_out",
  "new_message",
  "new_review",
  "task_due",
  "payment_received",
  "weekly_summary",
];

export default function NotificationsSettingsPage() {
  const { t, locale } = useI18n();
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    fetch("/api/notification-preferences")
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) setPrefs(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggle = (category: NotificationCategory, channel: NotificationChannel) => {
    setPrefs((prev) => ({
      ...prev,
      [category]: {
        ...prev[category],
        [channel]: !prev[category][channel],
      },
    }));
    setDirty(true);
  };

  const toggleAllChannel = (channel: NotificationChannel) => {
    const allOn = CATEGORIES.every((c) => prefs[c]?.[channel]);
    setPrefs((prev) => {
      const updated = { ...prev };
      for (const c of CATEGORIES) {
        updated[c] = { ...updated[c], [channel]: !allOn };
      }
      return updated;
    });
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/notification-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (!res.ok) throw new Error();
      toast.success(t("notifications.saved"));
      setDirty(false);
    } catch {
      toast.error(t("notifications.saveFailed"));
    }
    setSaving(false);
  };

  const allPushOn = CATEGORIES.every((c) => prefs[c]?.push);
  const allEmailOn = CATEGORIES.every((c) => prefs[c]?.email);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="space-y-1.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-56" /></div>
        </div>
        <Skeleton className="h-[400px] rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SettingsHeader icon={Bell} title={t("notifications.title")} subtitle={t("settings.notificationsSubtitle")} />
      {/* Section icon row — kept for visual continuity with the other settings cards */}
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-violet-500/10 flex items-center justify-center shrink-0">
          <Bell size={18} className="text-violet-500" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground text-sm">{t("notifications.title")}</h3>
          <p className="text-xs text-muted-foreground">{t("notifications.desc")}</p>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {/* Column headers */}
          <div className="grid grid-cols-[1fr_72px_72px] sm:grid-cols-[1fr_90px_90px] items-center px-5 py-3 border-b border-border bg-muted/30">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t("notifications.event")}
            </div>
            <div className="text-center">
              <button
                type="button"
                onClick={() => toggleAllChannel("push")}
                className="text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                title={allPushOn ? t("notifications.disableAll") : t("notifications.enableAll")}
              >
                <Smartphone size={13} className="inline mr-1 -mt-0.5" />
                {t("notifications.inApp")}
              </button>
            </div>
            <div className="text-center">
              <button
                type="button"
                onClick={() => toggleAllChannel("email")}
                className="text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors"
                title={allEmailOn ? t("notifications.disableAll") : t("notifications.enableAll")}
              >
                <Mail size={13} className="inline mr-1 -mt-0.5" />
                {t("notifications.email")}
              </button>
            </div>
          </div>

          {/* Rows */}
          {CATEGORIES.map((category, i) => (
            <div
              key={category}
              className={`grid grid-cols-[1fr_72px_72px] sm:grid-cols-[1fr_90px_90px] items-center px-5 py-3.5 ${
                i < CATEGORIES.length - 1 ? "border-b border-border" : ""
              }`}
            >
              <div>
                <div className="text-sm font-medium text-foreground">
                  {CATEGORY_LABELS[category]?.[locale] || CATEGORY_LABELS[category]?.en}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5 hidden sm:block">
                  {CATEGORY_DESCRIPTIONS[category]?.[locale] || CATEGORY_DESCRIPTIONS[category]?.en}
                </div>
              </div>
              <div className="flex justify-center">
                <Switch
                  checked={prefs[category]?.push ?? false}
                  onCheckedChange={() => toggle(category, "push")}
                />
              </div>
              <div className="flex justify-center">
                <Switch
                  checked={prefs[category]?.email ?? false}
                  onCheckedChange={() => toggle(category, "email")}
                />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Sticky Save */}
      {dirty && (
        <div className="sticky bottom-4 z-10">
          <Card className="shadow-lg border-primary/20 bg-background">
            <CardContent className="p-3 flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{t("property.unsavedChanges")}</p>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "..." : t("settings.save")}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
