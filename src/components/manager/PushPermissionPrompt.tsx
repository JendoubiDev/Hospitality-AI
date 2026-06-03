"use client";

import { useState, useEffect } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Bell, X } from "lucide-react";
import { isPushSupported, subscribeToPush } from "@/lib/push/client";
import { useI18n } from "@/lib/i18n/context";

const DISMISSED_KEY = "bedly.push.prompt.dismissed";

/**
 * One-time dismissible prompt that appears on the manager home page when:
 * - The browser supports push notifications
 * - The user hasn't granted permission yet
 * - The user hasn't previously dismissed this prompt
 *
 * On "Enable": calls subscribeToPush() which requests permission + registers
 * the service worker subscription and POSTs to /api/push/subscribe.
 */
export function PushPermissionPrompt() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(DISMISSED_KEY)) return;
    if (!isPushSupported()) return;
    if (window.Notification.permission !== "default") return;
    setShow(true);
  }, []);

  if (!show) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, "1");
    setShow(false);
  };

  const enable = async () => {
    setBusy(true);
    try {
      await subscribeToPush();
    } finally {
      dismiss();
    }
  };

  return (
    <Alert className="flex items-center gap-3 py-3">
      <Bell size={16} className="shrink-0 text-primary" />
      <AlertDescription className="flex-1 text-sm">
        {t("notifications.push.descOff")}
      </AlertDescription>
      <div className="flex gap-2 shrink-0">
        <Button size="sm" disabled={busy} onClick={() => void enable()}>
          {t("notifications.push.enable")}
        </Button>
        <Button size="sm" variant="ghost" onClick={dismiss} aria-label={t("common.close")}>
          <X size={14} />
        </Button>
      </div>
    </Alert>
  );
}
