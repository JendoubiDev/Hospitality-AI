import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  shouldNotify,
  DEFAULT_PREFERENCES,
  type NotificationCategory,
  type NotificationPreferences,
} from "@/lib/notifications/preferences";

let configured = false;

function configure(): boolean {
  if (configured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:hello@bedly.io";
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
  return true;
}

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  category?: NotificationCategory;
};

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<{ sent: number; removed: number }> {
  if (!configure()) return { sent: 0, removed: 0 };

  const admin = createAdminClient();

  // If the payload carries a category, honour the user's per-category push
  // preference. No category means "infrastructure" (e.g. test push) and we
  // always deliver — gating those would make the test button useless.
  if (payload.category) {
    const { data: userRow } = await admin.auth.admin.getUserById(userId);
    const prefs = (userRow?.user?.user_metadata?.notification_preferences as NotificationPreferences) || DEFAULT_PREFERENCES;
    if (!shouldNotify(prefs, payload.category, "push")) return { sent: 0, removed: 0 };
  }

  const { data: subs, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);

  if (error || !subs || subs.length === 0) return { sent: 0, removed: 0 };

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/manager/home",
    tag: payload.tag,
  });

  let sent = 0;
  const stale: string[] = [];

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
          { TTL: 60 * 60 * 24 } // 24h — push services drop after this anyway
        );
        sent++;
      } catch (err: unknown) {
        const status = (err as { statusCode?: number }).statusCode;
        // 404 = endpoint gone (user revoked / cleared site data),
        // 410 = expired. Both mean we should drop the row.
        if (status === 404 || status === 410) stale.push(s.id);
        else console.error("[push.send] error", { endpoint: s.endpoint, err });
      }
    })
  );

  if (stale.length > 0) {
    await admin.from("push_subscriptions").delete().in("id", stale);
  }

  return { sent, removed: stale.length };
}
