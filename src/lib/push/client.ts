// Browser-side Web Push subscription helpers. Safe to import in client
// components; every entry point gates on `typeof window` and feature checks
// before touching the APIs.

export function isPushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function pushPermission(): NotificationPermission | "unsupported" {
  if (!isPushSupported()) return "unsupported";
  return Notification.permission;
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function ensureRegistration(): Promise<ServiceWorkerRegistration> {
  // Make sure /sw.js is registered. Some pages may have registered it already
  // (PWA install path), but settings is the most likely place a user lands
  // first after installing — so we register defensively here.
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export async function subscribeToPush(): Promise<{ ok: true } | { ok: false; reason: string }> {
  // Wrap the entire flow in try/catch — Safari throws DOMException
  // (AbortError when the user dismisses the permission prompt,
  // InvalidStateError if a stale subscription exists, NotAllowedError if
  // the page lost user-gesture context). Without a catch the rejection
  // propagated to the caller, leaving the page's `pushBusy` state stuck
  // at true and the Enable button permanently disabled.
  try {
    if (!isPushSupported()) return { ok: false, reason: "unsupported" };

    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) return { ok: false, reason: "no_vapid_key" };

    const permission = await Notification.requestPermission();
    if (permission !== "granted") return { ok: false, reason: "permission_denied" };

    const reg = await ensureRegistration();

    // If we already have a subscription on this device, reuse it. The browser
    // de-dupes by endpoint, but POSTing again is a cheap no-op on the server
    // (UPSERT) and refreshes the user_agent string.
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        // Cast: Uint8Array's TS type tracks ArrayBufferLike (incl. SharedArrayBuffer)
        // but PushSubscriptionOptionsInit requires the narrower BufferSource.
        // The runtime value is an ArrayBuffer-backed Uint8Array — safe.
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as unknown as BufferSource,
      });
    }

    const json = sub.toJSON();
    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: json.keys,
        userAgent: navigator.userAgent,
      }),
    });

    if (!res.ok) return { ok: false, reason: "server_error" };
    return { ok: true };
  } catch (err) {
    const name = err instanceof Error ? err.name : "UnknownError";
    console.error("[subscribeToPush]", name, err);
    return { ok: false, reason: name.toLowerCase() };
  }
}

export async function unsubscribeFromPush(): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!isPushSupported()) return { ok: false, reason: "unsupported" };

  const reg = await navigator.serviceWorker.getRegistration("/");
  if (!reg) return { ok: true }; // nothing to clean up

  const sub = await reg.pushManager.getSubscription();
  if (!sub) return { ok: true };

  const endpoint = sub.endpoint;
  await sub.unsubscribe();

  await fetch("/api/push/subscribe", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint }),
  });

  return { ok: true };
}

export async function isCurrentlySubscribed(): Promise<boolean> {
  if (!isPushSupported()) return false;
  if (Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration("/");
  if (!reg) return false;
  const sub = await reg.pushManager.getSubscription();
  return !!sub;
}

/**
 * Self-heal: if permission is already granted and the browser holds an active
 * subscription, silently re-POST it so the DB row exists even if it was lost
 * (e.g. deleted by a transient 410/404 in the server-side stale cleanup, or a
 * DB reset). Never prompts, never creates a new subscription — a pure no-op
 * when there's nothing to re-persist. Called on every manager page load.
 */
export async function resyncPushSubscription(): Promise<void> {
  try {
    if (!isPushSupported() || Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker.getRegistration("/");
    if (!reg) return;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const json = sub.toJSON();
    await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys, userAgent: navigator.userAgent }),
    });
  } catch {
    // Best-effort self-heal — never surface to the user.
  }
}
