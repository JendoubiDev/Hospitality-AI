"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, BellRing, Mail, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { useDirtyForm } from "@/lib/hooks/use-dirty-form";
import { StickySaveBar } from "@/components/manager/StickySaveBar";
import { SettingsHeader } from "@/components/manager/SettingsHeader";
import {
  DEFAULT_PREFERENCES,
  CATEGORY_LABELS,
  CATEGORY_DESCRIPTIONS,
  type NotificationPreferences,
  type NotificationCategory,
  type NotificationChannel,
} from "@/lib/notifications/preferences";
import {
  isPushSupported,
  pushPermission,
  isCurrentlySubscribed,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push/client";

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

type PushStatus = "loading" | "unsupported" | "blocked" | "off" | "on";

export default function NotificationsSettingsPage() {
  const { t, locale } = useI18n();
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_PREFERENCES);
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const currentSnapshot = useMemo(() => JSON.stringify(prefs), [prefs]);
  const dirty = useDirtyForm(currentSnapshot, savedSnapshot);
  const [pushStatus, setPushStatus] = useState<PushStatus>("loading");
  const [pushBusy, setPushBusy] = useState(false);

  const refreshPushStatus = useCallback(async () => {
    if (!isPushSupported()) return setPushStatus("unsupported");
    const perm = pushPermission();
    if (perm === "denied") return setPushStatus("blocked");
    const subscribed = await isCurrentlySubscribed();
    setPushStatus(subscribed ? "on" : "off");
  }, []);

  useEffect(() => {
    fetch("/api/notification-preferences")
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) {
          setPrefs(data);
          // Capture the loaded state as baseline so dirty detection only
          // fires for user edits, not for the initial hydration.
          setSavedSnapshot(JSON.stringify(data));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    refreshPushStatus();
  }, [refreshPushStatus]);

  const handleEnablePush = async () => {
    setPushBusy(true);
    try {
      const result = await subscribeToPush();
      if (result.ok) {
        toast.success(t("notifications.push.enabled"));
      } else {
        // Surface the specific reason so the host (or support) can act on
        // it instead of staring at a generic "Could not enable push".
        // Common reasons returned by subscribeToPush:
        // - unsupported (iOS Safari before PWA install, browsers without push)
        // - no_vapid_key (env var missing — should never hit on prod)
        // - permission_denied (user clicked Block on the prompt)
        // - server_error (POST /api/push/subscribe non-2xx)
        // - aborterror / invalidstateerror / notallowederror (Safari throws)
        const friendly =
          result.reason === "unsupported" ? "Push notifications aren't supported here. On iOS, install Bedly to your Home Screen first."
          : result.reason === "permission_denied" ? "Permission denied. Enable notifications for Bedly in your device settings."
          : result.reason === "no_vapid_key" ? "Server is missing the push signing key. Contact support."
          : result.reason === "server_error" ? "Couldn't save the subscription on our server. Try again."
          : `Couldn't enable push (${result.reason}).`;
        toast.error(friendly);
      }
    } catch (err) {
      // subscribeToPush already catches internally, but defense-in-depth
      // keeps the button from sticking if a future refactor regresses.
      console.error("[handleEnablePush]", err);
      toast.error(t("notifications.push.enableFailed"));
    } finally {
      setPushBusy(false);
      refreshPushStatus();
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    try {
      await unsubscribeFromPush();
      toast.success(t("notifications.push.disabled"));
    } catch (err) {
      console.error("[handleDisablePush]", err);
    } finally {
      setPushBusy(false);
      refreshPushStatus();
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.sent > 0) toast.success(t("notifications.push.testSent"));
      else toast.error(t("notifications.push.testFailed"));
    } catch {
      toast.error(t("notifications.push.testFailed"));
    } finally {
      setPushBusy(false);
    }
  };

  // setDirty calls removed — useDirtyForm derives the boolean from
  // currentSnapshot vs savedSnapshot on every render.
  const toggle = (category: NotificationCategory, channel: NotificationChannel) => {
    setPrefs((prev) => ({
      ...prev,
      [category]: {
        ...prev[category],
        [channel]: !prev[category][channel],
      },
    }));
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
      // Re-baseline the saved snapshot so isDirty flips back to false.
      setSavedSnapshot(JSON.stringify(prefs));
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

      {/* Device-level push subscription. The per-category toggles below decide
          which categories trigger a push; this card decides whether this
          specific browser/device receives any push at all. */}
      <Card>
        <CardContent className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BellRing size={18} />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">
                {t("notifications.push.title")}
              </div>
              <div className="text-xs text-muted-foreground mt-1 max-w-md">
                {pushStatus === "unsupported"
                  ? t("notifications.push.unsupported")
                  : pushStatus === "blocked"
                  ? t("notifications.push.blocked")
                  : pushStatus === "on"
                  ? t("notifications.push.descOn")
                  : t("notifications.push.descOff")}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pushStatus === "on" && (
              <>
                <Button variant="outline" size="sm" onClick={handleTestPush} disabled={pushBusy}>
                  {t("notifications.push.test")}
                </Button>
                <Button variant="outline" size="sm" onClick={handleDisablePush} disabled={pushBusy}>
                  {t("notifications.push.disable")}
                </Button>
              </>
            )}
            {pushStatus === "off" && (
              <Button size="sm" onClick={handleEnablePush} disabled={pushBusy}>
                {t("notifications.push.enable")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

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

      <StickySaveBar visible={dirty} saving={saving} onSave={handleSave} />
    </div>
  );
}
