import { describe, it, expect, vi, beforeEach } from "vitest";

let manifestComplete = true;
let releaseResult: { released: boolean; reason?: string } = { released: true };
const releaseMock = vi.fn();
const sendNotificationMock = vi.fn().mockResolvedValue(undefined);
let recentReminder: { id: string } | null = null;

vi.mock("@/lib/checkin/release-access", () => ({
  releaseAccessCodeIfReady: (...a: unknown[]) => { releaseMock(...a); return Promise.resolve(releaseResult); },
}));
vi.mock("@/lib/booking-guests/state", () => ({
  isBookingFullyReady: () => Promise.resolve(manifestComplete),
}));
vi.mock("@/lib/notifications/send", () => ({ sendNotification: (...a: unknown[]) => sendNotificationMock(...a) }));
vi.mock("@/lib/guide-token", () => ({ generateGuideToken: () => "tok" }));

const { processAccessInfoBooking } = await import("../access-info-release");

// admin only needs the notification_delivery_logs dedup lookup for the reminder.
function admin() {
  return {
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ gte: () => ({ limit: () => ({ maybeSingle: () => Promise.resolve({ data: recentReminder }) }) }) }) }) }),
    }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}

function booking(overrides: Record<string, unknown> = {}) {
  return {
    id: "bk-1",
    booking_ref: "BK-001",
    check_in: "2026-07-10",
    check_out: "2026-07-12",
    guests: { name: "Ada", email: "ada@x.io", language: "it" },
    rooms: { name: "Room", properties: { id: "prop-1", name: "Villa", access_info: { code: "1234" }, checkin_type: "self" } },
    ...overrides,
  };
}

beforeEach(() => {
  manifestComplete = true;
  releaseResult = { released: true };
  recentReminder = null;
  releaseMock.mockClear();
  sendNotificationMock.mockClear();
});

describe("processAccessInfoBooking (E-1 shared)", () => {
  it("skips non-self-checkin without releasing", async () => {
    const b = booking({ rooms: { name: "R", properties: { id: "p", name: "V", access_info: null, checkin_type: "concierge" } } });
    const r = await processAccessInfoBooking(admin(), b);
    expect(r.status).toBe("skipped");
    expect(r.reason).toBe("not_self_checkin");
    expect(releaseMock).not.toHaveBeenCalled();
  });

  it("sends the manifest reminder (not the code) when the manifest is incomplete", async () => {
    manifestComplete = false;
    const r = await processAccessInfoBooking(admin(), booking());
    expect(r.status).toBe("skipped");
    expect(r.reason).toBe("manifest_incomplete");
    expect(sendNotificationMock).toHaveBeenCalledWith(expect.objectContaining({ key: "manifest_reminder", to: "ada@x.io", lang: "it" }));
    expect(releaseMock).not.toHaveBeenCalled();
  });

  it("does NOT re-send the reminder within the 22h dedup window", async () => {
    manifestComplete = false;
    recentReminder = { id: "recent" };
    await processAccessInfoBooking(admin(), booking());
    expect(sendNotificationMock).not.toHaveBeenCalled();
  });

  it("releases the access code when the manifest is complete", async () => {
    releaseResult = { released: true };
    const r = await processAccessInfoBooking(admin(), booking());
    expect(r.status).toBe("sent");
    expect(releaseMock).toHaveBeenCalledWith("bk-1", expect.anything());
  });

  it("counts a non-release (e.g. no_access_info_configured) as skipped", async () => {
    releaseResult = { released: false, reason: "no_access_info_configured" };
    const r = await processAccessInfoBooking(admin(), booking());
    expect(r.status).toBe("skipped");
    expect(r.reason).toBe("no_access_info_configured");
  });
});
