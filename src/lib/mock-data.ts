import type { Booking, Room, Task, BookingStatus } from "./supabase/types";

export const MOCK_ROOMS: Room[] = [
  { id: "r1", property_id: "p1", name: "Olive Suite", type: "Double", price: 89, max_guests: 2, size_sqm: 28, bedrooms: null, amenities: ["Wi-Fi", "A/C", "Balcony", "Mini Bar"], photos: [], description: "Sun-drenched suite with olive grove views.", emoji: "🫒", active: true, created_at: "" },
  { id: "r2", property_id: "p1", name: "Lavender Room", type: "Twin", price: 72, max_guests: 2, size_sqm: 22, bedrooms: null, amenities: ["Wi-Fi", "A/C", "Garden View"], photos: [], description: "Cozy twin room overlooking the lavender garden.", emoji: "💜", active: true, created_at: "" },
  { id: "r3", property_id: "p1", name: "Rosemary Loft", type: "Family", price: 115, max_guests: 4, size_sqm: 38, bedrooms: null, amenities: ["Wi-Fi", "A/C", "Kitchenette", "Terrace", "Crib"], photos: [], description: "Spacious loft with kitchenette, perfect for families.", emoji: "🌿", active: true, created_at: "" },
];

const today = new Date();
const fmt = (d: Date) => d.toISOString().split("T")[0];
const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };

export const MOCK_BOOKINGS: (Booking & { guest_name: string; guest_email: string; guest_phone: string; room_name: string; room_emoji: string })[] = [
  { id: "b1", booking_ref: "CS-2847", room_id: "r1", guest_id: "g1", check_in: fmt(addDays(today, -1)), check_out: fmt(addDays(today, 2)), status: "checked-in", total: 267, paid: 267, extras: [{ id: "e1", name: "Breakfast", price: 72 }], channel: "direct", created_at: "", stripe_payment_intent_id: null, stripe_transfer_group: null, application_fee_amount: null, guest_name: "Maria Rossi", guest_email: "maria@email.com", guest_phone: "+39 333 123 4567", room_name: "Olive Suite", room_emoji: "🫒" },
  { id: "b2", booking_ref: "CS-2848", room_id: "r2", guest_id: "g2", check_in: fmt(today), check_out: fmt(addDays(today, 3)), status: "confirmed", total: 216, paid: 216, extras: [], channel: "booking.com", created_at: "", stripe_payment_intent_id: null, stripe_transfer_group: null, application_fee_amount: null, guest_name: "Hans Weber", guest_email: "hans@email.de", guest_phone: "+49 170 555 1234", room_name: "Lavender Room", room_emoji: "💜" },
  { id: "b3", booking_ref: "CS-2849", room_id: "r3", guest_id: "g3", check_in: fmt(addDays(today, 1)), check_out: fmt(addDays(today, 5)), status: "confirmed", total: 460, paid: 460, extras: [{ id: "e1", name: "Breakfast", price: 96 }, { id: "e2", name: "Parking", price: 32 }], channel: "airbnb", created_at: "", stripe_payment_intent_id: null, stripe_transfer_group: null, application_fee_amount: null, guest_name: "Sophie Martin", guest_email: "sophie@email.fr", guest_phone: "+33 6 12 34 56 78", room_name: "Rosemary Loft", room_emoji: "🌿" },
  { id: "b4", booking_ref: "CS-2844", room_id: "r1", guest_id: "g4", check_in: fmt(addDays(today, -5)), check_out: fmt(addDays(today, -2)), status: "checked-out", total: 267, paid: 267, extras: [], channel: "direct", created_at: "", stripe_payment_intent_id: null, stripe_transfer_group: null, application_fee_amount: null, guest_name: "Luca Bianchi", guest_email: "luca@email.it", guest_phone: "+39 345 678 9012", room_name: "Olive Suite", room_emoji: "🫒" },
  { id: "b5", booking_ref: "CS-2850", room_id: "r2", guest_id: "g5", check_in: fmt(addDays(today, 4)), check_out: fmt(addDays(today, 7)), status: "confirmed", total: 216, paid: 0, extras: [], channel: "direct", created_at: "", stripe_payment_intent_id: null, stripe_transfer_group: null, application_fee_amount: null, guest_name: "Emma Schmidt", guest_email: "emma@email.de", guest_phone: "+49 151 234 5678", room_name: "Lavender Room", room_emoji: "💜" },
  { id: "b6", booking_ref: "CS-2841", room_id: "r3", guest_id: "g6", check_in: fmt(addDays(today, -8)), check_out: fmt(addDays(today, -5)), status: "checked-out", total: 345, paid: 345, extras: [], channel: "booking.com", created_at: "", stripe_payment_intent_id: null, stripe_transfer_group: null, application_fee_amount: null, guest_name: "Pierre Dupont", guest_email: "pierre@email.fr", guest_phone: "+33 7 98 76 54 32", room_name: "Rosemary Loft", room_emoji: "🌿" },
  { id: "b7", booking_ref: "CS-2839", room_id: "r1", guest_id: "g7", check_in: fmt(addDays(today, -12)), check_out: fmt(addDays(today, -9)), status: "checked-out", total: 267, paid: 267, extras: [], channel: "airbnb", created_at: "", stripe_payment_intent_id: null, stripe_transfer_group: null, application_fee_amount: null, guest_name: "Anna Müller", guest_email: "anna@email.de", guest_phone: "+49 160 987 6543", room_name: "Olive Suite", room_emoji: "🫒" },
  { id: "b8", booking_ref: "CS-2851", room_id: "r1", guest_id: "g8", check_in: fmt(addDays(today, 7)), check_out: fmt(addDays(today, 10)), status: "pending", total: 267, paid: 0, extras: [], channel: "direct", created_at: "", stripe_payment_intent_id: null, stripe_transfer_group: null, application_fee_amount: null, guest_name: "James Wilson", guest_email: "james@email.com", guest_phone: "+44 7700 900 123", room_name: "Olive Suite", room_emoji: "🫒" },
];

export const MOCK_TASKS: Task[] = [
  { id: "t1", property_id: "p1", type: "cleaning", description: "Clean Olive Suite — guest checkout today", assignee: "Elena", due_date: fmt(today), status: "pending", priority: "high", created_at: "" },
  { id: "t2", property_id: "p1", type: "maintenance", description: "Fix A/C in Lavender Room", assignee: "Marco", due_date: fmt(addDays(today, 1)), status: "in-progress", priority: "medium", created_at: "" },
  { id: "t3", property_id: "p1", type: "cleaning", description: "Restock minibar — Rosemary Loft", assignee: "Elena", due_date: fmt(today), status: "done", priority: "low", created_at: "" },
  { id: "t4", property_id: "p1", type: "supplies", description: "Order new bed linens", assignee: null, due_date: fmt(addDays(today, 3)), status: "pending", priority: "medium", created_at: "" },
];

export type ChatMessage = {
  id: string;
  role: "guest" | "manager" | "ai-suggestion";
  text: string;
  time: string;
};

export type InboxConversation = {
  id: string;
  guest_name: string;
  channel: "whatsapp" | "email" | "airbnb" | "booking.com";
  preview: string;
  time: string;
  unread: boolean;
  booking_ref?: string;
  messages: ChatMessage[];
  aiSuggestion?: string;
};

export type InboxMessage = InboxConversation;

export const MOCK_MESSAGES: InboxConversation[] = [
  {
    id: "m1", guest_name: "Maria Rossi", channel: "whatsapp", preview: "What time can we check in tomorrow?", time: "10 min ago", unread: true, booking_ref: "CS-6242",
    messages: [
      { id: "m1-1", role: "guest", text: "Hi! What time can we check in tomorrow?", time: "10 min ago" },
    ],
    aiSuggestion: "Hi Maria! Check-in is from 3:00 PM. If you'd like to arrive earlier, we can offer early check-in from 1:00 PM for €15. Just let me know! Your room will be ready and waiting. 😊",
  },
  {
    id: "m2", guest_name: "Hans Weber", channel: "email", preview: "Could you arrange a taxi from the airport?", time: "1h ago", unread: true, booking_ref: "CS-5084",
    messages: [
      { id: "m2-1", role: "guest", text: "Hello, could you arrange a taxi from Florence airport to your property? We arrive at 14:30 on Friday.", time: "1h ago" },
    ],
    aiSuggestion: "Hello Hans! Of course, we'd be happy to arrange a taxi for you. A private transfer from Florence Airport takes about 45 minutes and costs €35. Shall I book it for your 14:30 arrival on Friday?",
  },
  {
    id: "m3", guest_name: "Sophie Martin", channel: "airbnb", preview: "Is the crib already in the room?", time: "2h ago", unread: false, booking_ref: "CS-2849",
    messages: [
      { id: "m3-1", role: "guest", text: "Bonjour! We're arriving with our baby. Is the crib already in the room or should we bring our own?", time: "3h ago" },
      { id: "m3-2", role: "manager", text: "Hi Sophie! The crib is already set up in the Rosemary Loft and waiting for you. We also have a highchair available in the dining area. See you soon!", time: "2h ago" },
      { id: "m3-3", role: "guest", text: "Perfect, thank you so much! 🙏", time: "2h ago" },
    ],
  },
  {
    id: "m4", guest_name: "Emma Schmidt", channel: "whatsapp", preview: "We might arrive late, is that ok?", time: "5h ago", unread: false,
    messages: [
      { id: "m4-1", role: "guest", text: "Hi, our flight got delayed. We might arrive around 10pm instead of 7pm. Is that ok?", time: "6h ago" },
      { id: "m4-2", role: "manager", text: "No problem at all, Emma! Since we have self check-in, you can arrive anytime. Your smart lock code will be active from 3:00 PM. I'll send it to you tomorrow. Safe travels!", time: "5h ago" },
    ],
  },
  {
    id: "m5", guest_name: "Pierre Dupont", channel: "booking.com", preview: "Thank you for the wonderful stay!", time: "1d ago", unread: false,
    messages: [
      { id: "m5-1", role: "guest", text: "We just checked out. Thank you for the wonderful stay! The room was beautiful and the breakfast was amazing.", time: "1d ago" },
      { id: "m5-2", role: "manager", text: "Thank you Pierre! We're so glad you enjoyed your stay. It would mean a lot if you could leave us a review. Here's the link: [review link]. Hope to see you again! 🙏", time: "1d ago" },
    ],
  },
  {
    id: "m6", guest_name: "James Wilson", channel: "email", preview: "Do you have parking available?", time: "2d ago", unread: false,
    messages: [
      { id: "m6-1", role: "guest", text: "Hi, do you have parking available? We're coming by car from Rome.", time: "2d ago" },
      { id: "m6-2", role: "manager", text: "Hi James! Yes, we have free private parking. It's a gated lot right next to the property — no reservation needed. Just drive in when you arrive!", time: "2d ago" },
    ],
  },
];

export const MOCK_STATS = {
  dailyRevenue: [320, 480, 267, 540, 389, 450, 267],
  dailyLabels: ["2026-04-07", "2026-04-08", "2026-04-09", "2026-04-10", "2026-04-11", "2026-04-12", "2026-04-13"],
  sparkRevenue: [320, 480, 267, 540, 389, 450, 267],
  periodTotal: 2713,
  prevPeriodTotal: 2100,
  revenueChange: 29,
  totalRevenue: 2713,
  occupancy: 67,
  channels: [
    { name: "Direct", pct: 42, revenue: 1140 },
    { name: "Booking.com", pct: 33, revenue: 895 },
    { name: "Airbnb", pct: 25, revenue: 678 },
  ],
  topRooms: [
    { name: "Olive Suite", emoji: "🫒", revenue: 1068, bookings: 4 },
    { name: "Rosemary Loft", emoji: "🌿", revenue: 805, bookings: 2 },
    { name: "Lavender Room", emoji: "💜", revenue: 432, bookings: 2 },
  ],
};

export function getRoomStatus(roomId: string): "occupied" | "available" | "cleaning" {
  const booking = MOCK_BOOKINGS.find(
    (b) => b.room_id === roomId && b.status === "checked-in"
  );
  if (booking) return "occupied";
  const checkoutToday = MOCK_BOOKINGS.find(
    (b) => b.room_id === roomId && b.status === "checked-out" && b.check_out === fmt(today)
  );
  if (checkoutToday) return "cleaning";
  return "available";
}

export function getBookingsByStatus(status?: BookingStatus) {
  if (!status) return MOCK_BOOKINGS;
  return MOCK_BOOKINGS.filter((b) => b.status === status);
}

export function getBookingById(id: string) {
  return MOCK_BOOKINGS.find((b) => b.id === id);
}
