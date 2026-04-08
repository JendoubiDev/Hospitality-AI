"use client";

import { useBookingStore } from "@/components/booking-widget/store";
import BookingWidget from "@/components/booking-widget/BookingWidget";

export default function Home() {
  const open = useBookingStore((s) => s.open);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-6">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight text-foreground">
          Booking System
        </h1>
        <p className="text-lg text-muted-foreground max-w-md">
          A simpler, faster way to manage your rooms and delight your guests.
        </p>
      </div>

      <div className="flex gap-4">
        <button
          onClick={open}
          className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90 transition-opacity"
        >
          Book a Room
        </button>
        <button className="rounded-xl border border-border bg-secondary px-6 py-3 text-sm font-semibold text-secondary-foreground hover:bg-muted transition-colors">
          Manager Login
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8 max-w-2xl w-full">
        {[
          { title: "3-Tap Booking", desc: "Guests book in under 90 seconds" },
          { title: "Smart Access", desc: "Digital wallet key for room entry" },
          { title: "AI-Powered", desc: "Auto-translate, smart replies, concierge" },
        ].map((feature) => (
          <div
            key={feature.title}
            className="rounded-2xl border border-border bg-card p-5 space-y-2"
          >
            <h3 className="font-semibold text-card-foreground">{feature.title}</h3>
            <p className="text-sm text-muted-foreground">{feature.desc}</p>
          </div>
        ))}
      </div>

      <BookingWidget />
    </main>
  );
}
