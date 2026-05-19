import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ────────────────────────────────────────────────────────────────
// Each helper resolves owner_user_id via the admin client then calls
// sendPushToUser. We mock both — the admin client returns a fixed
// owner, and sendPushToUser captures the payload for assertion.

const sendPushMock = vi.fn().mockResolvedValue({ sent: 1, removed: 0 });

vi.mock("@/lib/push/server", () => ({
  sendPushToUser: (...args: unknown[]) => sendPushMock(...args),
}));

const propertyMock = vi.fn().mockResolvedValue({
  data: { owner_user_id: "owner-1", settings: null },
  error: null,
});

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (_table: string) => ({
      select: (_cols: string) => ({
        eq: (_c: string, _v: string) => ({
          single: () => propertyMock(),
        }),
      }),
    }),
  }),
}));

// Import AFTER mocks so the module under test wires to the stubs.
import {
  notifyHostCheckIn,
  notifyHostCheckOut,
  notifyHostTaskCompleted,
  notifyHostGuestPreCheckinComplete,
} from "../notify-host";

// fireAndForget swallows promises; use a microtask flush so the inner
// async closures get a chance to run before assertions.
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("notifyHostCheckIn", () => {
  beforeEach(() => {
    sendPushMock.mockClear();
    propertyMock.mockResolvedValue({ data: { owner_user_id: "owner-1", settings: null }, error: null });
  });

  it("dispatches a check_in push to the property owner", async () => {
    notifyHostCheckIn("prop-1", {
      guestName: "Mario Rossi",
      roomName: "Suite 2",
      bookingRef: "BK-001",
      bookingId: "bk-1",
    });
    await flush();
    expect(sendPushMock).toHaveBeenCalledTimes(1);
    expect(sendPushMock).toHaveBeenCalledWith("owner-1", expect.objectContaining({
      category: "check_in",
      title: "Check-in: Mario Rossi",
      body: "Suite 2 · #BK-001",
      url: "/manager/bookings/bk-1",
      tag: "checkin-bk-1",
    }));
  });

  it("falls back to 'Guest' / 'Room' when names are null", async () => {
    notifyHostCheckIn("prop-1", { guestName: null, roomName: null, bookingRef: "BK-002", bookingId: "bk-2" });
    await flush();
    expect(sendPushMock).toHaveBeenCalledWith("owner-1", expect.objectContaining({
      title: "Check-in: Guest",
      body: "Room · #BK-002",
    }));
  });

  it("skips push when property has no owner", async () => {
    propertyMock.mockResolvedValueOnce({ data: { owner_user_id: null, settings: null }, error: null });
    notifyHostCheckIn("prop-1", { guestName: "X", roomName: "Y", bookingRef: "BK-3", bookingId: "bk-3" });
    await flush();
    expect(sendPushMock).not.toHaveBeenCalled();
  });
});

describe("notifyHostCheckOut", () => {
  beforeEach(() => sendPushMock.mockClear());

  it("dispatches a check_out push", async () => {
    notifyHostCheckOut("prop-1", {
      guestName: "Anna",
      roomName: "Camera Verde",
      bookingRef: "BK-99",
      bookingId: "bk-99",
    });
    await flush();
    expect(sendPushMock).toHaveBeenCalledWith("owner-1", expect.objectContaining({
      category: "check_out",
      title: "Check-out: Anna",
      body: "Camera Verde · #BK-99",
      tag: "checkout-bk-99",
    }));
  });
});

describe("notifyHostTaskCompleted", () => {
  beforeEach(() => sendPushMock.mockClear());

  it("dispatches task_completed with assignee name", async () => {
    notifyHostTaskCompleted("prop-1", {
      taskDescription: "Clean room 3",
      assigneeName: "Lucia",
      taskId: "task-1",
    });
    await flush();
    expect(sendPushMock).toHaveBeenCalledWith("owner-1", expect.objectContaining({
      category: "task_completed",
      title: "Task completed",
      body: "Lucia · Clean room 3",
      url: "/manager/tasks",
      tag: "task-done-task-1",
    }));
  });

  it("uses 'Someone' fallback when assignee is null", async () => {
    notifyHostTaskCompleted("prop-1", { taskDescription: "x", assigneeName: null, taskId: "t" });
    await flush();
    expect(sendPushMock).toHaveBeenCalledWith("owner-1", expect.objectContaining({
      body: "Someone · x",
    }));
  });

  it("truncates long descriptions to 80 chars with ellipsis", async () => {
    const long = "a".repeat(120);
    notifyHostTaskCompleted("prop-1", { taskDescription: long, assigneeName: "L", taskId: "t" });
    await flush();
    const call = sendPushMock.mock.calls[0]?.[1] as { body: string };
    // 77 chars + "..." = 80 total after the "{name} · " prefix
    expect(call.body).toMatch(/^L · a{77}\.{3}$/);
  });
});

describe("notifyHostGuestPreCheckinComplete", () => {
  beforeEach(() => sendPushMock.mockClear());

  it("pluralizes guest count", async () => {
    notifyHostGuestPreCheckinComplete("prop-1", {
      guestName: "Marco",
      bookingRef: "BK-7",
      bookingId: "bk-7",
      totalGuests: 3,
    });
    await flush();
    expect(sendPushMock).toHaveBeenCalledWith("owner-1", expect.objectContaining({
      category: "guest_precheckin_complete",
      title: "Pre-check-in complete",
      body: "Marco completed pre-check-in for 3 guests · #BK-7",
      url: "/manager/bookings/bk-7",
      tag: "precheckin-bk-7",
    }));
  });

  it("uses singular 'guest' when totalGuests is 1", async () => {
    notifyHostGuestPreCheckinComplete("prop-1", {
      guestName: "Marco",
      bookingRef: "BK-7",
      bookingId: "bk-7",
      totalGuests: 1,
    });
    await flush();
    expect(sendPushMock).toHaveBeenCalledWith("owner-1", expect.objectContaining({
      body: "Marco completed pre-check-in for 1 guest · #BK-7",
    }));
  });

  it("falls back to legacy settings.owner_user_id when column is null", async () => {
    propertyMock.mockResolvedValueOnce({
      data: { owner_user_id: null, settings: { owner_user_id: "legacy-owner" } },
      error: null,
    });
    notifyHostGuestPreCheckinComplete("prop-1", {
      guestName: "X",
      bookingRef: "BK-1",
      bookingId: "bk-1",
      totalGuests: 1,
    });
    await flush();
    expect(sendPushMock).toHaveBeenCalledWith("legacy-owner", expect.anything());
  });
});
