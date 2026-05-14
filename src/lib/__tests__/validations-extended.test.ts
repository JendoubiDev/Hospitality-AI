import { describe, it, expect } from "vitest";
import {
  guestBookingSchema,
  setupSchema,
  createTeamMemberSchema,
  updateTeamMemberSchema,
  createExtraSchema,
  updateExtraSchema,
  deleteExtraSchema,
  roomToggleSchema,
  publicMessageSchema,
  sendMessageSchema,
  updatePropertySchema,
  aiGenerateSchema,
} from "../validations";

const UUID = "fd59305d-9856-4630-8fc8-d8e5c790f7e9";

/* ── Guest Booking ── */
describe("guestBookingSchema", () => {
  // Pick dates ~6 months ahead — comfortably future (passes the
  // "not in past" refinement) and well within the 540-day booking
  // window cap. Hard-coding 2030 used to work but the new cap rejects
  // anything more than ~18 months ahead.
  function isoFromNow(days: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().split("T")[0];
  }
  const valid = {
    room_id: UUID,
    check_in: isoFromNow(180),
    check_out: isoFromNow(183),
    guest: { name: "Marco", email: "marco@test.com" },
    total: 267,
  };

  it("accepts valid guest booking", () => {
    expect(guestBookingSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects missing room_id", () => {
    expect(guestBookingSchema.safeParse({ ...valid, room_id: undefined }).success).toBe(false);
  });

  it("rejects invalid guest email", () => {
    expect(guestBookingSchema.safeParse({ ...valid, guest: { name: "X", email: "bad" } }).success).toBe(false);
  });

  it("rejects zero total", () => {
    expect(guestBookingSchema.safeParse({ ...valid, total: 0 }).success).toBe(false);
  });

  it("defaults extras to empty array", () => {
    const result = guestBookingSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.extras).toEqual([]);
  });

  it("accepts extras array", () => {
    const result = guestBookingSchema.safeParse({
      ...valid,
      extras: [{ id: "1", name: "Breakfast", price: 12 }],
    });
    expect(result.success).toBe(true);
  });
});

/* ── Setup ── */
describe("setupSchema", () => {
  const valid = {
    propertyName: "Villa Rosa",
    address: "Via Roma 1, Florence",
    rooms: [{ name: "Suite", type: "Double", price: "89" }],
    extras: [],
  };

  it("accepts valid setup", () => {
    expect(setupSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects empty property name", () => {
    expect(setupSchema.safeParse({ ...valid, propertyName: "" }).success).toBe(false);
  });

  it("rejects empty address", () => {
    expect(setupSchema.safeParse({ ...valid, address: "" }).success).toBe(false);
  });

  it("rejects missing address", () => {
    const { address: _a, ...noAddress } = valid;
    void _a;
    expect(setupSchema.safeParse(noAddress).success).toBe(false);
  });

  it("rejects rooms without name", () => {
    expect(setupSchema.safeParse({
      ...valid,
      rooms: [{ name: "", type: "Double", price: "89" }],
    }).success).toBe(false);
  });
});

/* ── Team ── */
describe("createTeamMemberSchema", () => {
  it("accepts valid team member", () => {
    expect(createTeamMemberSchema.safeParse({
      name: "Anna K.",
      email: "anna@hotel.com",
    }).success).toBe(true);
  });

  it("defaults role to collaborator", () => {
    const result = createTeamMemberSchema.safeParse({ name: "Anna", email: "a@b.com" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.role).toBe("collaborator");
  });

  it("rejects invalid role", () => {
    expect(createTeamMemberSchema.safeParse({
      name: "Anna",
      email: "a@b.com",
      role: "admin",
    }).success).toBe(false);
  });
});

describe("updateTeamMemberSchema", () => {
  it("accepts partial update", () => {
    expect(updateTeamMemberSchema.safeParse({ id: UUID, name: "New Name" }).success).toBe(true);
  });

  it("rejects without id", () => {
    expect(updateTeamMemberSchema.safeParse({ name: "X" }).success).toBe(false);
  });
});

/* ── Extras ── */
describe("createExtraSchema", () => {
  it("accepts valid extra", () => {
    expect(createExtraSchema.safeParse({
      name: "Breakfast",
      price: 12,
      unit: "person/night",
    }).success).toBe(true);
  });

  it("rejects negative price", () => {
    expect(createExtraSchema.safeParse({
      name: "X",
      price: -5,
      unit: "night",
    }).success).toBe(false);
  });

  it("rejects invalid unit", () => {
    expect(createExtraSchema.safeParse({
      name: "X",
      price: 10,
      unit: "hourly",
    }).success).toBe(false);
  });
});

describe("updateExtraSchema", () => {
  it("accepts partial update with id", () => {
    expect(updateExtraSchema.safeParse({ id: UUID, price: 15 }).success).toBe(true);
  });

  it("accepts active toggle", () => {
    expect(updateExtraSchema.safeParse({ id: UUID, active: false }).success).toBe(true);
  });
});

describe("deleteExtraSchema", () => {
  it("accepts UUID", () => {
    expect(deleteExtraSchema.safeParse({ id: UUID }).success).toBe(true);
  });

  it("rejects non-UUID", () => {
    expect(deleteExtraSchema.safeParse({ id: "abc" }).success).toBe(false);
  });
});

/* ── Room Toggle ── */
describe("roomToggleSchema", () => {
  it("accepts valid toggle", () => {
    expect(roomToggleSchema.safeParse({ id: UUID, active: true }).success).toBe(true);
  });

  it("rejects missing active", () => {
    expect(roomToggleSchema.safeParse({ id: UUID }).success).toBe(false);
  });
});

/* ── Messages ── */
describe("publicMessageSchema", () => {
  it("accepts valid message", () => {
    expect(publicMessageSchema.safeParse({
      content: "Hello",
      sender: "guest",
      propertyId: UUID,
    }).success).toBe(true);
  });

  it("rejects empty content", () => {
    expect(publicMessageSchema.safeParse({
      content: "",
      sender: "guest",
      propertyId: UUID,
    }).success).toBe(false);
  });

  it("rejects invalid sender", () => {
    expect(publicMessageSchema.safeParse({
      content: "Hi",
      sender: "hacker",
      propertyId: UUID,
    }).success).toBe(false);
  });
});

describe("sendMessageSchema", () => {
  it("accepts valid message", () => {
    expect(sendMessageSchema.safeParse({
      guest_id: UUID,
      content: "Your room is ready",
    }).success).toBe(true);
  });

  it("rejects content over 5000 chars", () => {
    expect(sendMessageSchema.safeParse({
      guest_id: UUID,
      content: "x".repeat(5001),
    }).success).toBe(false);
  });
});

/* ── Property ── */
describe("updatePropertySchema", () => {
  it("accepts valid update", () => {
    expect(updatePropertySchema.safeParse({
      name: "Casa Galati",
      settings: { checkInTime: "15:00" },
    }).success).toBe(true);
  });

  it("rejects empty name", () => {
    expect(updatePropertySchema.safeParse({
      name: "",
      settings: {},
    }).success).toBe(false);
  });
});

/* ── AI Generate ── */
describe("aiGenerateSchema", () => {
  it("accepts valid AI request", () => {
    expect(aiGenerateSchema.safeParse({
      type: "description",
      context: { name: "Villa Rosa" },
    }).success).toBe(true);
  });

  it("rejects invalid type", () => {
    expect(aiGenerateSchema.safeParse({
      type: "hack",
      context: {},
    }).success).toBe(false);
  });
});
