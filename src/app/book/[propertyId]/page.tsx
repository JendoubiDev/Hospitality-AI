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
    if (!isOpen) open();
  }, []);

  // Persist in-flight state on unload so a refresh/back-nav doesn't drop the
  // session. The store's restore() caps re-entry at the rooms step (586da390 —
  // the room object isn't reconstructable), keeping dates/extras/guest-info.
  // pagehide fires on reload + tab close + bfcache navigation, where a sync
  // save() can still touch localStorage (beforeunload alone is unreliable on
  // mobile). save() is a no-op until the guest has picked dates or a room.
  useEffect(() => {
    const persist = () => useBookingStore.getState().save();
    window.addEventListener("pagehide", persist);
    return () => window.removeEventListener("pagehide", persist);
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      {!isOpen && (
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center mb-2">
            <LogoFull />
          </div>
          <p className="text-muted-foreground text-sm">
            Powered by Bedly
          </p>
        </div>
      )}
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
