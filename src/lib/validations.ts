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
});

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
});
