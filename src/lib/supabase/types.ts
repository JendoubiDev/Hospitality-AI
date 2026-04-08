export type Property = {
  id: string;
  name: string;
  address: string | null;
  description: string | null;
  photos: string[];
  settings: Record<string, unknown>;
  created_at: string;
};

export type Room = {
  id: string;
  property_id: string;
  name: string;
  type: string;
  price: number;
  max_guests: number;
  size_sqm: number | null;
  amenities: string[];
  photos: string[];
  description: string | null;
  emoji: string | null;
  active: boolean;
  created_at: string;
};

export type Guest = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  language: string;
  visits_count: number;
  last_stay: string | null;
  notes: string | null;
  created_at: string;
};

export type Extra = {
  id: string;
  property_id: string;
  name: string;
  price: number;
  unit: "person/night" | "night" | "one-way" | "flat";
  icon: string | null;
  active: boolean;
  created_at: string;
};

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "checked-in"
  | "checked-out"
  | "cancelled";

export type Booking = {
  id: string;
  booking_ref: string;
  room_id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  status: BookingStatus;
  total: number;
  paid: number;
  extras: Array<{ id: string; name: string; price: number }>;
  channel: string;
  created_at: string;
};

export type Payment = {
  id: string;
  booking_id: string;
  amount: number;
  method: string | null;
  stripe_id: string | null;
  status: string;
  created_at: string;
};

export type TaskStatus = "pending" | "in-progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export type Task = {
  id: string;
  property_id: string;
  type: string | null;
  description: string;
  assignee: string | null;
  due_date: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  created_at: string;
};

export type Expense = {
  id: string;
  property_id: string;
  booking_id: string | null;
  category: string;
  amount: number;
  description: string | null;
  date: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      properties: { Row: Property; Insert: Partial<Property> & { name: string }; Update: Partial<Property> };
      rooms: { Row: Room; Insert: Partial<Room> & { property_id: string; name: string; type: string; price: number }; Update: Partial<Room> };
      guests: { Row: Guest; Insert: Partial<Guest> & { name: string; email: string }; Update: Partial<Guest> };
      extras: { Row: Extra; Insert: Partial<Extra> & { property_id: string; name: string; price: number; unit: Extra["unit"] }; Update: Partial<Extra> };
      bookings: { Row: Booking; Insert: Partial<Booking> & { booking_ref: string; room_id: string; guest_id: string; check_in: string; check_out: string; total: number }; Update: Partial<Booking> };
      payments: { Row: Payment; Insert: Partial<Payment> & { booking_id: string; amount: number }; Update: Partial<Payment> };
      tasks: { Row: Task; Insert: Partial<Task> & { property_id: string; description: string }; Update: Partial<Task> };
      expenses: { Row: Expense; Insert: Partial<Expense> & { property_id: string; category: string; amount: number }; Update: Partial<Expense> };
    };
  };
};
