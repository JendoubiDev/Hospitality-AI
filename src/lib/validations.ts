import { z } from "zod";

// ── Bookings ──
export const manualBookingSchema = z.object({
  room_id: z.string().uuid(),
  check_in: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guest_name: z.string().min(1).max(200),
  guest_email: z.string().email(),
  guest_phone: z.string().max(30).optional().default(""),
  channel: z.enum(["direct", "phone", "walk-in", "booking.com", "airbnb"]).default("direct"),
  total: z.number().positive().max(999999),
  notes: z.string().max(1000).optional().default(""),
}).refine(
  (data) => data.check_in < data.check_out,
  { message: "Check-in must be before check-out", path: ["check_out"] }
);

export const bookingStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "confirmed", "checked-in", "checked-out", "cancelled"]).optional(),
  check_in: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  check_out: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

// ── Tasks ──
export const createTaskSchema = z.object({
  description: z.string().min(1).max(500),
  type: z.enum(["cleaning", "maintenance", "supplies", "guest-request", "custom"]).nullable().optional(),
  assignee: z.string().max(100).nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  status: z.enum(["pending", "in-progress", "done"]).default("pending"),
});

export const updateTaskSchema = z.object({
  id: z.string().uuid(),
  description: z.string().min(1).max(500).optional(),
  type: z.string().nullable().optional(),
  assignee: z.string().max(100).nullable().optional(),
  due_date: z.string().nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  status: z.enum(["pending", "in-progress", "done"]).optional(),
});

// ── Extras ──
export const createExtraSchema = z.object({
  name: z.string().min(1).max(100),
  price: z.number().min(0).max(99999),
  unit: z.enum(["person/night", "night", "one-way", "flat"]),
  icon: z.string().max(10).nullable().optional(),
});

// ── Team ──
export const createTeamMemberSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
  phone: z.string().max(30).optional().default(""),
  role: z.enum(["manager", "collaborator"]).default("collaborator"),
});

// ── Property ──
export const updatePropertySchema = z.object({
  name: z.string().min(1).max(200),
  address: z.string().max(500).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  settings: z.record(z.string(), z.unknown()),
});

// ── Messages ──
export const sendMessageSchema = z.object({
  guest_id: z.string().uuid(),
  content: z.string().min(1).max(5000),
  channel: z.string().max(50).optional().default("web"),
  booking_id: z.string().uuid().nullable().optional(),
});

// ── Concierge ──
export const conciergeSchema = z.object({
  message: z.string().min(1).max(1000),
  bookingId: z.string().uuid().optional(),
  token: z.string().optional(),
  conversationHistory: z.array(z.object({
    role: z.string(),
    text: z.string(),
  })).optional(),
});

// ── Guest Booking (public) ──
export const guestBookingSchema = z.object({
  room_id: z.string().uuid(),
  check_in: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guest: z.object({
    name: z.string().min(1).max(200),
    email: z.string().email(),
    phone: z.string().max(30).optional().default(""),
  }),
  extras: z.array(z.object({
    id: z.string(),
    name: z.string(),
    price: z.number(),
  })).optional().default([]),
  total: z.number().positive().max(999999),
  payMethod: z.string().max(50).default("card"),
  group_ref: z.string().max(100).optional(),
}).refine(
  (data) => data.check_in < data.check_out,
  { message: "Check-in must be before check-out", path: ["check_out"] }
).refine(
  (data) => {
    const today = new Date().toISOString().split("T")[0];
    return data.check_in >= today;
  },
  { message: "Check-in date cannot be in the past", path: ["check_in"] }
);

// ── Extras manage ──
export const updateExtraSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100).optional(),
  price: z.number().min(0).max(99999).optional(),
  unit: z.enum(["person/night", "night", "one-way", "flat"]).optional(),
  icon: z.string().max(10).nullable().optional(),
  active: z.boolean().optional(),
});

export const deleteExtraSchema = z.object({
  id: z.string().uuid(),
});

// ── Rooms toggle ──
export const roomToggleSchema = z.object({
  id: z.string().uuid(),
  active: z.boolean(),
});

// ── Messages (public) ──
export const publicMessageSchema = z.object({
  content: z.string().min(1).max(5000),
  sender: z.enum(["guest", "manager", "ai"]),
  propertyId: z.string().uuid(),
  bookingId: z.string().uuid().nullable().optional(),
  guestId: z.string().uuid().nullable().optional(),
  channel: z.string().max(50).optional().default("web"),
});

// ── Setup ──
export const setupSchema = z.object({
  propertyName: z.string().min(1).max(200),
  address: z.string().max(500).optional().default(""),
  email: z.string().email().optional(),
  description: z.string().max(2000).optional().default(""),
  rooms: z.array(z.object({
    name: z.string().min(1).max(200),
    type: z.string().min(1).max(100),
    price: z.union([z.string(), z.number()]),
    maxGuests: z.union([z.string(), z.number()]).optional(),
    sizeSqm: z.union([z.string(), z.number()]).optional(),
    amenities: z.string().optional().default(""),
    description: z.string().optional(),
    photos: z.array(z.string()).optional(),
  })),
  extras: z.array(z.object({
    name: z.string().min(1).max(200),
    price: z.union([z.string(), z.number()]),
    unit: z.string().min(1).max(50),
    icon: z.string().optional(),
  })),
});

// ── Team PATCH ──
export const updateTeamMemberSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200).optional(),
  phone: z.string().max(30).optional(),
  role: z.enum(["manager", "collaborator"]).optional(),
  permissions: z.array(z.string()).optional(),
  active: z.boolean().optional(),
});

// ── AI Generate ──
export const aiGenerateSchema = z.object({
  type: z.enum(["description", "roomDescription", "suggestAmenities", "suggestPrice", "suggestExtras"]),
  context: z.record(z.string(), z.unknown()),
});

// ── AI Reply ──
export const aiReplySchema = z.object({
  guestMessage: z.string().min(1).max(5000),
  guestName: z.string().min(1).max(200),
  conversationHistory: z.array(z.object({
    role: z.string(),
    text: z.string(),
  })).optional(),
  propertyContext: z.record(z.string(), z.unknown()).optional(),
});

// ── Auth update email ──
export const updateEmailSchema = z.object({
  newEmail: z.string().email(),
  password: z.string().min(1),
});

// ── Verify ──
export const verifySchema = z.object({
  token: z.string().min(1),
  docType: z.string().min(1).max(100),
  docNumber: z.string().min(1).max(100),
  nationality: z.string().min(1).max(100),
  frontPhoto: z.string().default(""),
  backPhoto: z.string().default(""),
  signature: z.string().default(""),
  houseRulesAccepted: z.boolean(),
});

// ── Conversations PATCH ──
export const markReadSchema = z.object({
  guest_id: z.string().uuid(),
});

// ── Onboarding ──
export const onboardingSchema = z.object({
  messages: z.array(z.unknown()).min(1),
});
