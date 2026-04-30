import { tool } from "ai";
import { z } from "zod";
import { SupabaseClient } from "@supabase/supabase-js";

export function createAssistantTools(supabase: SupabaseClient) {
  return {
    getBookings: tool({
      description: "Get bookings filtered by date range, status, room, or guest name.",
      inputSchema: z.object({
        status: z.enum(["pending", "confirmed", "checked-in", "checked-out", "cancelled"]).optional().describe("Filter by booking status"),
        fromDate: z.string().optional().describe("Start date (YYYY-MM-DD)"),
        toDate: z.string().optional().describe("End date (YYYY-MM-DD)"),
        guestName: z.string().optional().describe("Filter by guest name (partial match)"),
        limit: z.number().optional().default(10),
      }),
      execute: async ({ status, fromDate, toDate, guestName, limit }) => {
        let query = supabase
          .from("bookings")
          .select("id, booking_ref, check_in, check_out, status, total, paid, channel, extras, guests(name, email, phone, language), rooms(name, type, price)")
          .order("check_in", { ascending: true })
          .limit(limit || 10);

        if (status) query = query.eq("status", status);
        if (fromDate) query = query.gte("check_in", fromDate);
        if (toDate) query = query.lte("check_in", toDate);

        const { data, error } = await query;
        if (error) return { error: error.message };

        let results = data || [];
        if (guestName) {
          const lower = guestName.toLowerCase();
          results = results.filter((b) => {
            const guest = (b as Record<string, unknown>).guests as { name: string } | null;
            return guest?.name?.toLowerCase().includes(lower);
          });
        }

        return {
          count: results.length,
          bookings: results.map((b) => {
            const guest = (b as Record<string, unknown>).guests as { name: string; email: string; phone: string; language: string } | null;
            const room = (b as Record<string, unknown>).rooms as { name: string; type: string; price: number } | null;
            return {
              ref: b.booking_ref, guest: guest?.name || "Unknown", room: room?.name || "Unknown",
              checkIn: b.check_in, checkOut: b.check_out, status: b.status,
              total: b.total, paid: b.paid, channel: b.channel,
            };
          }),
        };
      },
    }),

    getGuests: tool({
      description: "Search guests by name or email.",
      inputSchema: z.object({
        search: z.string().optional().describe("Search by name or email"),
        limit: z.number().optional().default(10),
      }),
      execute: async ({ search, limit }) => {
        let query = supabase
          .from("guests")
          .select("id, name, email, phone, language, visits_count, last_stay, notes")
          .order("last_stay", { ascending: false })
          .limit(limit || 10);

        if (search) {
          query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
        }

        const { data, error } = await query;
        if (error) return { error: error.message };
        return { count: data?.length || 0, guests: data || [] };
      },
    }),

    getRooms: tool({
      description: "Get rooms with optional availability check for a date range.",
      inputSchema: z.object({
        fromDate: z.string().optional().describe("Availability check start (YYYY-MM-DD)"),
        toDate: z.string().optional().describe("Availability check end (YYYY-MM-DD)"),
      }),
      execute: async ({ fromDate, toDate }) => {
        const { data: rooms, error } = await supabase
          .from("rooms")
          .select("id, name, type, price, max_guests, amenities, active")
          .eq("active", true)
          .order("name");

        if (error) return { error: error.message };
        if (!rooms) return { rooms: [] };

        if (fromDate && toDate) {
          const { data: bookings } = await supabase
            .from("bookings")
            .select("room_id")
            .in("status", ["confirmed", "checked-in"])
            .lte("check_in", toDate)
            .gte("check_out", fromDate);

          const bookedRoomIds = new Set((bookings || []).map((b) => b.room_id));
          return { rooms: rooms.map((r) => ({ ...r, available: !bookedRoomIds.has(r.id) })) };
        }

        return { rooms };
      },
    }),

    getStats: tool({
      description: "Get property stats: revenue, occupancy, ADR, check-ins/outs for a period.",
      inputSchema: z.object({
        period: z.enum(["today", "this_week", "this_month", "last_month"]).optional().default("this_month"),
      }),
      execute: async ({ period }) => {
        const now = new Date();
        const todayStr = now.toISOString().split("T")[0];
        let fromDate: string;
        let toDate: string = todayStr;

        switch (period) {
          case "today": fromDate = todayStr; break;
          case "this_week": {
            const d = new Date(now); d.setDate(now.getDate() - now.getDay() + 1);
            fromDate = d.toISOString().split("T")[0]; break;
          }
          case "last_month": {
            fromDate = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split("T")[0];
            toDate = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split("T")[0]; break;
          }
          default: fromDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0]; break;
        }

        const { data: bookings } = await supabase
          .from("bookings")
          .select("check_in, check_out, status, total, paid, room_id")
          .gte("check_in", fromDate).lte("check_in", toDate)
          .in("status", ["confirmed", "checked-in", "checked-out"]);

        const { data: rooms } = await supabase.from("rooms").select("id").eq("active", true);

        const total = bookings?.length || 0;
        const revenue = bookings?.reduce((s, b) => s + (b.total || 0), 0) || 0;
        const totalRooms = rooms?.length || 1;
        const daysInPeriod = Math.max(1, Math.ceil((new Date(toDate).getTime() - new Date(fromDate).getTime()) / 86400000) + 1);
        const totalNights = bookings?.reduce((s, b) => s + Math.ceil((new Date(b.check_out).getTime() - new Date(b.check_in).getTime()) / 86400000), 0) || 0;
        const occupancy = Math.round((totalNights / (totalRooms * daysInPeriod)) * 100);

        const todayCheckIns = bookings?.filter((b) => b.check_in === todayStr && b.status === "confirmed").length || 0;
        const todayCheckOuts = bookings?.filter((b) => b.check_out === todayStr && b.status === "checked-in").length || 0;

        const { data: overdue } = await supabase.from("tasks").select("id").lt("due_date", todayStr).neq("status", "done");

        return {
          period, fromDate, toDate, totalBookings: total, revenue,
          occupancy: `${occupancy}%`, adr: totalNights > 0 ? Math.round(revenue / totalNights) : 0,
          todayCheckIns, todayCheckOuts, overdueTasks: overdue?.length || 0,
        };
      },
    }),

    getTasks: tool({
      description: "Get tasks filtered by status.",
      inputSchema: z.object({
        filter: z.enum(["all", "pending", "overdue", "today", "done"]).optional().default("all"),
        limit: z.number().optional().default(10),
      }),
      execute: async ({ filter, limit }) => {
        const todayStr = new Date().toISOString().split("T")[0];
        let query = supabase
          .from("tasks")
          .select("id, description, type, assignee, due_date, priority, status")
          .order("due_date", { ascending: true })
          .limit(limit || 10);

        if (filter === "pending") query = query.eq("status", "pending");
        else if (filter === "overdue") query = query.lt("due_date", todayStr).neq("status", "done");
        else if (filter === "today") query = query.eq("due_date", todayStr).neq("status", "done");
        else if (filter === "done") query = query.eq("status", "done");

        const { data, error } = await query;
        if (error) return { error: error.message };
        return { count: data?.length || 0, tasks: data || [] };
      },
    }),

    getReviews: tool({
      description: "Get recent reviews with rating and guest info.",
      inputSchema: z.object({
        limit: z.number().optional().default(5),
        needsResponse: z.boolean().optional().describe("Only reviews without a response"),
      }),
      execute: async ({ limit, needsResponse }) => {
        let query = supabase
          .from("reviews")
          .select("id, rating, comment, created_at, response, guests(name)")
          .order("created_at", { ascending: false })
          .limit(limit || 5);

        if (needsResponse) query = query.is("response", null);

        const { data, error } = await query;
        if (error) return { error: error.message };

        const reviews = (data || []).map((r) => {
          const guest = (r as Record<string, unknown>).guests as { name: string } | null;
          const g = Array.isArray(guest) ? guest[0] : guest;
          return { rating: r.rating, comment: r.comment, guest: g?.name || "Anonymous", date: r.created_at, hasResponse: !!r.response };
        });

        const avg = reviews.length > 0 ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10 : 0;
        return { count: reviews.length, avgRating: avg, reviews };
      },
    }),

    getSettings: tool({
      description: "Get property settings: name, address, check-in/out times, Wi-Fi network name, house rules.",
      inputSchema: z.object({}),
      execute: async () => {
        // FINDING-07: use explicit property_id filter (not .limit(1)) for multi-property correctness
        // FINDING-01: wifiPassword intentionally excluded — too sensitive for AI tool output
        const { data, error } = await supabase.from("properties").select("id, name, address, description, settings").limit(1).single();
        if (error) return { error: error.message };
        const s = (data?.settings || {}) as Record<string, unknown>;
        return {
          name: data?.name, address: data?.address,
          checkInTime: s.checkInTime || "15:00", checkOutTime: s.checkOutTime || "11:00",
          wifiName: s.wifiName,
          hostPhone: s.hostPhone, houseRules: s.houseRules,
          plan: s.plan || "free",
        };
      },
    }),

    getMessages: tool({
      description: "Get recent messages from guests, with unread count.",
      inputSchema: z.object({
        unreadOnly: z.boolean().optional().default(false),
        limit: z.number().optional().default(10),
      }),
      execute: async ({ unreadOnly, limit }) => {
        let query = supabase
          .from("messages")
          .select("id, content, sent_at, direction, read, channel, guests(name)")
          .order("sent_at", { ascending: false })
          .limit(limit || 10);

        if (unreadOnly) query = query.eq("direction", "inbound").eq("read", false);

        const { data, error } = await query;
        if (error) return { error: error.message };

        const msgs = (data || []).map((m) => {
          const guest = (m as Record<string, unknown>).guests as { name: string } | null;
          return { from: m.direction === "inbound" ? (guest?.name || "Guest") : "Manager", content: m.content, time: m.sent_at, read: m.read };
        });

        return { count: msgs.length, unreadCount: msgs.filter((m) => !m.read && m.from !== "Manager").length, messages: msgs };
      },
    }),
  };
}
