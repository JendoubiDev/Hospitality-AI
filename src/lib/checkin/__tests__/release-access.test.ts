import { describe, it, expect, vi, beforeEach } from "vitest";

const { submitAlloggiati, submitRos1000, alertHost } = vi.hoisted(() => ({
  submitAlloggiati: vi.fn(),
  submitRos1000: vi.fn(),
  alertHost: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/compliance/alloggiati-api", () => ({ submitAlloggiatiForBooking: submitAlloggiati }));
vi.mock("@/lib/compliance/ros1000-api", () => ({ submitRos1000ForBooking: submitRos1000 }));
vi.mock("@/lib/notifications/send", () => ({ sendNotification: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/checkin/compliance-alert", () => ({ alertHostComplianceFailure: alertHost }));

import { releaseAccessCodeIfReady } from "../release-access";

function makeAdmin(booking: Record<string, unknown>) {
  const updates: Array<Record<string, unknown>> = [];
  const admin = {
    from(table: string) {
      if (table === "bookings") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: booking, error: null }) }) }),
          update: (patch: Record<string, unknown>) => { updates.push(patch); return { eq: () => ({ is: () => Promise.resolve({ error: null }) }) }; },
        };
      }
      return { select: () => ({ eq: () => ({ eq: () => ({ eq: () => Promise.resolve({ count: 0 }) }) }) }) };
    },
    __updates: updates,
  };
  return admin;
}

const baseBooking = {
  id: "bk1", booking_ref: "CS-1", check_in: "2026-07-01", check_out: "2026-07-03",
  checkin_status: "pending", access_info_sent_at: null,
  guests: { name: "G", email: "g@x.com", language: "it" },
  rooms: { name: "R", access_info: null, properties: {
    id: "p1", name: "P", checkin_type: "self", access_info: { code: "1234", instructions: "door" },
    alloggiati_ws_user: "u" as string | null, alloggiati_ws_password: "p" as string | null, alloggiati_ws_key: "k" as string | null,
    ros1000_ws_user: null as string | null, ros1000_ws_password: null as string | null, ros1000_structure_code: null as string | null,
  } },
};

beforeEach(() => { vi.clearAllMocks(); });

describe("releaseAccessCodeIfReady — compliance gate", () => {
  it("releases when the only required provider succeeds", async () => {
    submitAlloggiati.mockResolvedValue({ ok: true, ref: "PROTO-A" });
    const admin = makeAdmin(structuredClone(baseBooking));
    const r = await releaseAccessCodeIfReady("bk1", admin as never);
    expect(r.released).toBe(true);
    expect(admin.__updates.some((u) => u.access_info_sent_at)).toBe(true);
    expect(alertHost).not.toHaveBeenCalled();
  });

  it("does NOT release and alerts when a required provider fails", async () => {
    submitAlloggiati.mockResolvedValue({ ok: false, error: "SOAP down" });
    const admin = makeAdmin(structuredClone(baseBooking));
    const r = await releaseAccessCodeIfReady("bk1", admin as never);
    expect(r.released).toBe(false);
    expect(r.reason).toBe("compliance_pending");
    expect(admin.__updates.some((u) => u.access_info_sent_at)).toBe(false);
    expect(alertHost).toHaveBeenCalledTimes(1);
  });

  it("does NOT release when one of two configured providers fails (AND semantics)", async () => {
    const b = structuredClone(baseBooking);
    b.rooms.properties.ros1000_ws_user = "u";
    b.rooms.properties.ros1000_ws_password = "p";
    b.rooms.properties.ros1000_structure_code = "c";
    submitAlloggiati.mockResolvedValue({ ok: true, ref: "PROTO-A" });
    submitRos1000.mockResolvedValue({ ok: false, error: "ROS down" });
    const admin = makeAdmin(b);
    const r = await releaseAccessCodeIfReady("bk1", admin as never);
    expect(r.released).toBe(false);
    expect(r.reason).toBe("compliance_pending");
    expect(admin.__updates.some((u) => u.access_info_sent_at)).toBe(false);
    expect(alertHost).toHaveBeenCalledTimes(1);
  });

  it("releases immediately when no provider is configured", async () => {
    const b = structuredClone(baseBooking);
    b.rooms.properties.alloggiati_ws_user = null;
    b.rooms.properties.alloggiati_ws_password = null;
    const admin = makeAdmin(b);
    const r = await releaseAccessCodeIfReady("bk1", admin as never);
    expect(r.released).toBe(true);
    expect(submitAlloggiati).not.toHaveBeenCalled();
  });
});
