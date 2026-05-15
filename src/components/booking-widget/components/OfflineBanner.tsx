"use client";

import { useEffect, useState } from "react";
import { useBookingStore } from "../store";
import { Card, CardContent } from "@/components/ui/card";
import { WifiOff, Wifi } from "lucide-react";
import { t as translate, type Locale } from "@/lib/i18n/translations";

export default function OfflineBanner() {
  const { isOffline, pendingBooking, retryPendingBooking } = useBookingStore();
  const setOffline = useBookingStore((s) => s.setOffline);
  const [showReconnected, setShowReconnected] = useState(false);
  const locale: Locale = (() => {
    if (typeof window === "undefined") return "en";
    const saved = localStorage.getItem("locale") as Locale | null;
    return saved && ["en", "it", "de", "fr"].includes(saved) ? saved : "en";
  })();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => {
      setOffline(false);
      setShowReconnected(true);
      setTimeout(() => setShowReconnected(false), 2000);
      // Retry pending booking when back online
      if (pendingBooking) {
        retryPendingBooking();
      }
    };

    if (!navigator.onLine) setOffline(true);

    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, [setOffline, pendingBooking, retryPendingBooking]);

  if (!isOffline && !showReconnected) return null;

  return (
    <div className="px-4 pt-2">
      <Card className={isOffline ? "border-destructive/30 bg-destructive/5" : "border-success-foreground/20 bg-success"}>
        <CardContent className="flex items-center gap-3 p-3">
          {isOffline ? (
            <>
              <WifiOff size={16} className="text-destructive shrink-0" />
              <span className="text-sm font-medium text-destructive">
                {tt("widget.offline")}
              </span>
              <span className="ml-auto h-2 w-2 rounded-full bg-destructive animate-pulse" />
            </>
          ) : (
            <>
              <Wifi size={16} className="text-success-foreground shrink-0" />
              <span className="text-sm font-medium text-success-foreground">
                Back online{pendingBooking ? " — retrying booking..." : ""}
              </span>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
