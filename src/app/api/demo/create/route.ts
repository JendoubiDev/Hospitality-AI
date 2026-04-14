import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";

const UNSPLASH_ROOMS = [
  "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=600&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=600&q=80&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=600&q=80&auto=format&fit=crop",
];

function randomRef() {
  return `CS-${Math.floor(1000 + Math.random() * 9000)}`;
}

function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function fmt(d: Date) { return d.toISOString().split("T")[0]; }

export async function GET(request: NextRequest) {
  return handleDemoCreate(request);
}

export async function POST(request: NextRequest) {
  return handleDemoCreate(request);
}

async function handleDemoCreate(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    const { success } = rateLimit(`demo:${ip}`, 5, 60 * 60 * 1000);
    if (!success) {
      return NextResponse.json({ error: "Too many demo requests. Try again later." }, { status: 429 });
    }

    const supabase = createAdminClient();
    const now = new Date();
    const demoId = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
    const email = `demo-${demoId}@bedly.demo`;
    const password = `Demo${demoId}!`;

    // 1. Create auth user
    const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 500 });
    }

    // 2. Create property
    const { data: property, error: propError } = await supabase
      .from("properties")
      .insert({
        name: "Casa Galati",
        address: "Via delle Rose 15, Toscana, Italy",
        description: "A charming boutique guesthouse nestled in the Tuscan hills.",
        photos: ["https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80&auto=format&fit=crop"],
        settings: {
          owner_user_id: authUser.user.id,
          plan: "business",
          checkInTime: "15:00",
          checkOutTime: "11:00",
          houseRules: "No smoking indoors\nQuiet hours: 22:00 - 08:00\nNo pets allowed",
          wifiName: "CasaGalati-Guest",
          wifiPassword: "welcome2026",
          hostPhone: "+39 0577 123 456",
          emergencyContact: "112 (EU emergency)",
          localTips: "Trattoria da Mario — best pasta in town, 5 min walk\nMercato Centrale — fresh produce every morning\nBus stop 200m — line 7 to city center",
          brandColor: "#e00016",
          tagline: "Boutique Rooms · Toscana",
        },
      })
      .select()
      .single();

    if (propError || !property) {
      await supabase.auth.admin.deleteUser(authUser.user.id);
      return NextResponse.json({ error: propError?.message || "Failed to create property" }, { status: 500 });
    }

    const propertyId = property.id;

    // 3. Create rooms
    const roomsData = [
      { name: "Olive Suite", type: "Double", price: 89, max_guests: 2, size_sqm: 28, amenities: ["Wi-Fi", "A/C", "Balcony", "Mini Bar"], description: "Sun-drenched suite with olive grove views and private balcony.", emoji: "🫒", photos: [UNSPLASH_ROOMS[0]] },
      { name: "Lavender Room", type: "Twin", price: 72, max_guests: 2, size_sqm: 22, amenities: ["Wi-Fi", "A/C", "Garden View"], description: "Cozy twin room overlooking the lavender garden.", emoji: "💜", photos: [UNSPLASH_ROOMS[1]] },
      { name: "Rosemary Loft", type: "Family", price: 115, max_guests: 4, size_sqm: 38, amenities: ["Wi-Fi", "A/C", "Kitchenette", "Terrace", "Crib"], description: "Spacious loft with kitchenette, perfect for families.", emoji: "🌿", photos: [UNSPLASH_ROOMS[2]] },
    ];

    const { data: rooms } = await supabase
      .from("rooms")
      .insert(roomsData.map((r) => ({ ...r, property_id: propertyId, active: true })))
      .select();

    if (!rooms || rooms.length === 0) {
      return NextResponse.json({ error: "Failed to create rooms" }, { status: 500 });
    }

    // 4. Create extras
    await supabase.from("extras").insert([
      { property_id: propertyId, name: "Daily Breakfast", price: 12, unit: "person/night", icon: "🥐", active: true },
      { property_id: propertyId, name: "Private Parking", price: 8, unit: "night", icon: "🅿️", active: true },
      { property_id: propertyId, name: "Airport Transfer", price: 35, unit: "one-way", icon: "🚐", active: true },
      { property_id: propertyId, name: "Late Check-out", price: 20, unit: "flat", icon: "🕐", active: true },
    ]);

    // 5. Create sample guests
    const { data: guests } = await supabase
      .from("guests")
      .insert([
        { name: "Maria Rossi", email: `maria-${demoId}@demo.com`, phone: "+39 333 123 4567", language: "it", visits_count: 2, last_stay: fmt(addDays(now, -5)) },
        { name: "Hans Weber", email: `hans-${demoId}@demo.com`, phone: "+49 170 555 1234", language: "de", visits_count: 1, last_stay: fmt(now) },
        { name: "Sophie Martin", email: `sophie-${demoId}@demo.com`, phone: "+33 6 12 34 56 78", language: "fr", visits_count: 1, last_stay: fmt(addDays(now, 1)) },
      ])
      .select();

    // 6. Create sample bookings
    if (guests && guests.length >= 3) {
      await supabase.from("bookings").insert([
        { booking_ref: randomRef(), room_id: rooms[0].id, guest_id: guests[0].id, check_in: fmt(addDays(now, -3)), check_out: fmt(addDays(now, -1)), status: "checked-out", total: 178, paid: 178, extras: [], channel: "direct" },
        { booking_ref: randomRef(), room_id: rooms[1].id, guest_id: guests[1].id, check_in: fmt(now), check_out: fmt(addDays(now, 3)), status: "checked-in", total: 216, paid: 216, extras: [{ id: "breakfast", name: "Daily Breakfast", price: 72 }], channel: "booking.com" },
        { booking_ref: randomRef(), room_id: rooms[2].id, guest_id: guests[2].id, check_in: fmt(addDays(now, 1)), check_out: fmt(addDays(now, 4)), status: "confirmed", total: 345, paid: 345, extras: [], channel: "airbnb" },
        { booking_ref: randomRef(), room_id: rooms[0].id, guest_id: guests[0].id, check_in: fmt(addDays(now, 5)), check_out: fmt(addDays(now, 8)), status: "confirmed", total: 267, paid: 0, extras: [], channel: "direct" },
        { booking_ref: randomRef(), room_id: rooms[1].id, guest_id: guests[1].id, check_in: fmt(addDays(now, 10)), check_out: fmt(addDays(now, 14)), status: "pending", total: 288, paid: 0, extras: [], channel: "direct" },
      ]);
    }

    // 7. Create sample tasks
    await supabase.from("tasks").insert([
      { property_id: propertyId, description: "Clean Olive Suite — guest checkout yesterday", type: "cleaning", assignee: "Elena", due_date: fmt(now), priority: "high", status: "pending" },
      { property_id: propertyId, description: "Restock minibar — Rosemary Loft", type: "supplies", assignee: "Elena", due_date: fmt(now), priority: "low", status: "done" },
      { property_id: propertyId, description: "Fix A/C in Lavender Room", type: "maintenance", assignee: "Marco", due_date: fmt(addDays(now, 1)), priority: "medium", status: "in-progress" },
      { property_id: propertyId, description: "Order new bed linens", type: "supplies", due_date: fmt(addDays(now, 3)), priority: "medium", status: "pending" },
    ]);

    // For GET requests (link clicks), auto-login and redirect to dashboard
    if (request.method === "GET") {
      const cookieStore = await cookies();
      const supabaseAuth = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll() { return cookieStore.getAll(); },
            setAll(cookiesToSet) {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            },
          },
        }
      );

      await supabaseAuth.auth.signInWithPassword({ email, password });

      return NextResponse.redirect(new URL("/manager/home", request.nextUrl.origin));
    }

    return NextResponse.json({
      email,
      propertyId,
    });
  } catch (err) {
    console.error("[api/demo/create POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
