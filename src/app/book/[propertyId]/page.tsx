"use client";

import { useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useBookingStore } from "@/components/booking-widget/store";
import BookingWidget from "@/components/booking-widget/BookingWidget";
import GuestChat from "@/components/chat/GuestChat";
import { Button } from "@/components/ui/button";
import { LogoFull } from "@/components/Logo";
import { CalendarCheck } from "lucide-react";

function BookContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const propertyId = params.propertyId as string;
  const demoMode = searchParams.get("demo") === "true";
  const open = useBookingStore((s) => s.open);
  const isOpen = useBookingStore((s) => s.isOpen);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isOpen) open();
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <div className="text-center space-y-4">
        <div className="flex items-center justify-center mb-2">
          <LogoFull />
        </div>
        <p className="text-muted-foreground text-sm">
          Powered by Bedly
        </p>
        {!isOpen && (
          <Button onClick={open} size="lg" className="mt-4">
            <CalendarCheck size={18} />
            Open Booking Widget
          </Button>
        )}
      </div>
      <BookingWidget propertyId={propertyId} demoMode={demoMode} />
      {!demoMode && <GuestChat propertyId={propertyId} />}
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense>
      <BookContent />
    </Suspense>
  );
}
