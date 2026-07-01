"use client";

import { useEffect } from "react";
import { resyncPushSubscription } from "@/lib/push/client";

/**
 * Mounted once in the manager layout. On load, idempotently re-persists this
 * device's existing push subscription so the `push_subscriptions` DB row
 * self-heals if it was ever lost (transient 410/404 cleanup, DB reset). Renders
 * nothing and never prompts — pure no-op when there's no granted subscription.
 */
export function PushResync() {
  useEffect(() => {
    void resyncPushSubscription();
  }, []);
  return null;
}
