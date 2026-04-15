"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { Bell, Mail, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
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

const pageLabels: Record<string, Record<string, string>> = {
  title: { en: "Notifications", it: "Notifiche", de: "Benachrichtigungen", fr: "Notifications" },
  subtitle: {
    en: "Choose how and when you want to be notified.",
    it: "Scegli come e quando vuoi essere avvisato.",
    de: "Wählen Sie, wie und wann Sie benachrichtigt werden möchten.",
    fr: "Choisissez comment et quand vous souhaitez être notifié.",
  },
  push: { en: "In-app", it: "In-app", de: "In-App", fr: "In-app" },
  email: { en: "Email", it: "Email", de: "E-Mail", fr: "Email" },
  save: { en: "Save Changes", it: "Salva modifiche", de: "Änderungen speichern", fr: "Enregistrer" },
  saved: { en: "Preferences saved", it: "Preferenze salvate", de: "Einstellungen gespeichert", fr: "Préférences enregistrées" },
};

export default function NotificationsSettingsPage() {
  const { locale } = useI18n();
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

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/notification-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (!res.ok) throw new Error();
      toast.success(pageLabels.saved[locale] || pageLabels.saved.en);
      setDirty(false);
    } catch {
      toast.error("Failed to save preferences");
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          {pageLabels.title[locale] || pageLabels.title.en}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {pageLabels.subtitle[locale] || pageLabels.subtitle.en}
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          {/* Header */}
          <div className="grid grid-cols-[1fr_80px_80px] items-center px-5 py-3 border-b border-border bg-muted/30">
            <div className="text-sm font-medium text-muted-foreground">
              <Bell size={14} className="inline mr-1.5 -mt-0.5" />
              Event
            </div>
            <div className="text-center text-sm font-medium text-muted-foreground">
              <Smartphone size={14} className="inline mr-1 -mt-0.5" />
              {pageLabels.push[locale] || pageLabels.push.en}
            </div>
            <div className="text-center text-sm font-medium text-muted-foreground">
              <Mail size={14} className="inline mr-1 -mt-0.5" />
              {pageLabels.email[locale] || pageLabels.email.en}
            </div>
          </div>

          {/* Rows */}
          {CATEGORIES.map((category, i) => (
            <div
              key={category}
              className={`grid grid-cols-[1fr_80px_80px] items-center px-5 py-4 ${
                i < CATEGORIES.length - 1 ? "border-b border-border" : ""
              }`}
            >
              <div>
                <div className="text-sm font-medium text-foreground">
                  {CATEGORY_LABELS[category]?.[locale] || CATEGORY_LABELS[category]?.en}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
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

      <Button onClick={handleSave} disabled={saving || !dirty}>
        {saving ? <Spinner className="h-4 w-4 mr-2" /> : null}
        {pageLabels.save[locale] || pageLabels.save.en}
      </Button>
    </div>
  );
}
