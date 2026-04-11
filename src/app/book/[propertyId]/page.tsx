"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { useBookingStore } from "@/components/booking-widget/store";
import BookingWidget from "@/components/booking-widget/BookingWidget";
import GuestChat from "@/components/chat/GuestChat";
import { Button } from "@/components/ui/button";
import {CalendarCheck } from "lucide-react";

export default function BookPage() {
  const params = useParams();
  const propertyId = params.propertyId as string;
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
        <div className="flex items-center justify-center gap-2 mb-2">
          <span className="font-bold text-inherit">B</span>
          <span className="text-xl font-bold text-foreground">Bedly</span>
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
      <BookingWidget propertyId={propertyId} />
      <GuestChat propertyId={propertyId} />
    </div>
  );
}
