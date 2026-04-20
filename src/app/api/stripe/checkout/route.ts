import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { calcExtraPrice } from "@/lib/pricing/extras";
import { nightsBetween } from "@/lib/utils/nights";

export async function POST(request: NextRequest) {
  try {
    // Rate limit checkout attempts
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const rl = rateLimit(`checkout:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }
    const body = await request.json();
    const { bookingRef, guestEmail, guestName, checkIn, checkOut } = body;

    if (!bookingRef || !guestEmail) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // C-05: Look up the booking from the DB — never trust client-supplied prices
    const supabase = createAdminClient();
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, room_id, check_in, check_out, extras, rooms(name, price)")
      .eq("booking_ref", bookingRef)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const roomData = booking.rooms as { name: string; price: number } | { name: string; price: number }[] | null;
    const room = Array.isArray(roomData) ? roomData[0] : roomData;
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const nights = nightsBetween(booking.check_in, booking.check_out);

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://bedly.io";

    // Build line items from DB-sourced prices only
    const lineItems: Array<{
      price_data: {
        currency: string;
        product_data: { name: string; description?: string };
        unit_amount: number;
      };
      quantity: number;
    }> = [
      {
        price_data: {
          currency: "eur",
          product_data: {
            name: room.name,
            description: `${nights} night${nights !== 1 ? "s" : ""} · ${booking.check_in} → ${booking.check_out}`,
          },
          unit_amount: Math.round(room.price * 100),
        },
        quantity: nights,
      },
    ];

    // Extras are stored in the booking; look up authoritative prices from extras table
    const extrasArray = (booking.extras as Array<{ id?: string; name: string; price: number }>) || [];
    const extraIds = extrasArray.map((e) => e.id).filter(Boolean) as string[];

    if (extraIds.length > 0) {
      const { data: dbExtras } = await supabase
        .from("extras")
        .select("id, name, price, unit")
        .in("id", extraIds);

      for (const extra of dbExtras || []) {
        if (extra.price > 0) {
          const totalPrice = calcExtraPrice({ price: extra.price, unit: extra.unit }, nights);
          lineItems.push({
            price_data: {
              currency: "eur",
              product_data: { name: extra.name },
              unit_amount: Math.round(totalPrice * 100),
            },
            quantity: 1,
          });
        }
      }
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      customer_email: guestEmail,
      line_items: lineItems,
      metadata: {
        booking_ref: bookingRef,
        guest_name: guestName || "",
        guest_email: guestEmail,
        check_in: checkIn || booking.check_in,
        check_out: checkOut || booking.check_out,
      },
      success_url: `${baseUrl}/booking/success?session_id={CHECKOUT_SESSION_ID}&ref=${bookingRef}`,
      cancel_url: `${baseUrl}/booking/cancelled?ref=${bookingRef}`,
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error("[Stripe Checkout]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed" },
      { status: 500 }
    );
  }
}
