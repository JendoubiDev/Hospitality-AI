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
  deps: unknown[] = []
): void {
  useEffect(() => {
    const supabase = createClient();
    const channelId = `${name}-${Math.random().toString(36).slice(2, 10)}`;
    const channel = supabase.channel(channelId);
    setup(channel);
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
    // setup and name are intentionally excluded — caller controls
    // restart via the `deps` array, same convention as useEffect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
