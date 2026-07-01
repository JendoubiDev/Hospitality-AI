"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

/**
 * Subscribes to a Supabase realtime channel for the lifetime of the
 * consumer. The browser Supabase client is instantiated inside the hook
 * so pages/components never need to import `@/lib/supabase/client`.
 *
 * `setup` runs once per subscription with the channel object — register
 * `.on("postgres_changes", ...)` etc. inside. The hook calls `.subscribe()`
 * afterwards and removes the channel on unmount.
 *
 * E-4 (audit): the subscription is self-healing. `.subscribe()` reports its
 * status; on CHANNEL_ERROR / TIMED_OUT / CLOSED the hook tears the channel
 * down and re-subscribes with exponential backoff (2s→30s cap) instead of
 * silently going dead (which left the inbox frozen after any dropped socket).
 * Pass `options.onReconnect` to refetch anything missed during the outage —
 * it fires after a *re*-subscribe, not the first connect.
 *
 * The channel name is suffixed with a random id to avoid
 * "tried to subscribe multiple times" errors in React StrictMode
 * (which mounts → unmounts → mounts effects synchronously; Supabase
 * realtime tears down asynchronously, so reusing the same name across
 * the two cycles collides).
 *
 * `deps` works like useEffect deps — the subscription restarts when any
 * changes. Omit or pass an empty array to run once per component lifetime.
 *
 * Example:
 *   useRealtimeChannel("notification-bell-bookings", (channel) => {
 *     channel.on(
 *       "postgres_changes",
 *       { event: "INSERT", schema: "public", table: "bookings" },
 *       (payload) => { ... }
 *     );
 *   });
 */
export function useRealtimeChannel(
  name: string,
  setup: (channel: RealtimeChannel) => void,
  deps: unknown[] = [],
  options?: { onReconnect?: () => void }
): void {
  const onReconnect = options?.onReconnect;
  useEffect(() => {
    const supabase = createClient();
    let channel: RealtimeChannel | null = null;
    let attempts = 0;
    let hasConnected = false;
    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleReconnect = () => {
      if (cancelled || reconnectTimer) return;
      attempts += 1;
      // 2, 4, 8, 16, 32 → capped at 30s.
      const delay = Math.min(30_000, 1_000 * 2 ** Math.min(attempts, 5));
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (cancelled) return;
        if (channel) void supabase.removeChannel(channel);
        connect();
      }, delay);
    };

    const connect = () => {
      if (cancelled) return;
      const channelId = `${name}-${Math.random().toString(36).slice(2, 10)}`;
      channel = supabase.channel(channelId);
      setup(channel);
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          attempts = 0;
          if (hasConnected) onReconnect?.(); // catch up after a re-subscribe
          hasConnected = true;
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          // CLOSED also fires on our own teardown — the `cancelled` guard in
          // scheduleReconnect stops a reconnect loop on unmount.
          scheduleReconnect();
        }
      });
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (channel) void supabase.removeChannel(channel);
    };
    // setup, name, onReconnect are intentionally excluded — caller controls
    // restart via the `deps` array, same convention as useEffect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
