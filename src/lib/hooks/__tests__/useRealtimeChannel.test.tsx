import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const subscribeCbs: Array<(status: string) => void> = [];
let channelCount = 0;
const removeChannel = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    channel: () => {
      channelCount += 1;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ch: any = {
        on: () => ch,
        subscribe: (cb: (status: string) => void) => {
          subscribeCbs.push(cb);
          return ch;
        },
      };
      return ch;
    },
    removeChannel,
  }),
}));

const { useRealtimeChannel } = await import("../useRealtimeChannel");

beforeEach(() => {
  subscribeCbs.length = 0;
  channelCount = 0;
  removeChannel.mockClear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useRealtimeChannel reconnect (E-4)", () => {
  it("subscribes once on mount", () => {
    renderHook(() => useRealtimeChannel("t", () => {}));
    expect(channelCount).toBe(1);
    expect(subscribeCbs).toHaveLength(1);
  });

  it("re-subscribes with backoff after CHANNEL_ERROR", () => {
    renderHook(() => useRealtimeChannel("t", () => {}));
    subscribeCbs[0]("CHANNEL_ERROR");
    expect(channelCount).toBe(1); // still waiting out the backoff
    vi.advanceTimersByTime(2000); // first backoff = 2s
    expect(removeChannel).toHaveBeenCalledTimes(1);
    expect(channelCount).toBe(2); // reconnected
    expect(subscribeCbs).toHaveLength(2);
  });

  it("fires onReconnect on a re-subscribe but not the first connect", () => {
    const onReconnect = vi.fn();
    renderHook(() => useRealtimeChannel("t", () => {}, [], { onReconnect }));
    subscribeCbs[0]("SUBSCRIBED"); // first connect
    expect(onReconnect).not.toHaveBeenCalled();
    subscribeCbs[0]("TIMED_OUT");
    vi.advanceTimersByTime(2000);
    subscribeCbs[1]("SUBSCRIBED"); // re-subscribe
    expect(onReconnect).toHaveBeenCalledTimes(1);
  });

  it("does not reconnect after unmount", () => {
    const { unmount } = renderHook(() => useRealtimeChannel("t", () => {}));
    unmount();
    subscribeCbs[0]("CLOSED"); // teardown-triggered CLOSED
    vi.advanceTimersByTime(60_000);
    expect(channelCount).toBe(1); // no reconnect after unmount
  });
});
