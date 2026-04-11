import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  try {
    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }
    const body = await request.json();
    const {
      roomName,
      roomPrice,
      nights,
      extras,
      guestEmail,
      guestName,
      bookingRef,
      checkIn,
      checkOut,
    } = body;

    if (!roomName || !nights || !guestEmail || !bookingRef) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://booking-system-design-forward.vercel.app";

    // Build line items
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
            name: roomName,
            description: `${nights} night${nights !== 1 ? "s" : ""} · ${checkIn} → ${checkOut}`,
          },
          unit_amount: Math.round(roomPrice * 100), // Stripe uses cents
        },
        quantity: nights,
      },
    ];

    // Add extras as line items
    if (extras && Array.isArray(extras)) {
      for (const extra of extras) {
        if (extra.price > 0) {
          lineItems.push({
            price_data: {
              currency: "eur",
              product_data: { name: extra.name },
              unit_amount: Math.round(extra.price * 100),
            },
            quantity: 1,
          });
        }
      }
    }

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      customer_email: guestEmail,
      line_items: lineItems,
      metadata: {
        booking_ref: bookingRef,
        guest_name: guestName,
        guest_email: guestEmail,
        check_in: checkIn,
        check_out: checkOut,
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
