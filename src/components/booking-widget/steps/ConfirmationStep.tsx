"use client";

import { useState } from "react";
import { useBookingStore } from "../store";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { useWidgetData, type WidgetExtra } from "../WidgetDataProvider";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { MessageCircle, CalendarPlus, Copy, Check as CheckIcon } from "lucide-react";
import { buildTimeline, buildWhatsAppShareText } from "./timeline";

const LOCALE_TO_BCP47: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

function formatDate(d: Date | null, locale: Locale): string {
  if (!d) return "---";
  return d.toLocaleDateString(LOCALE_TO_BCP47[locale], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function calcExtraPrice(extra: WidgetExtra, nights: number): number {
  switch (extra.unit) {
    case "person/night":
      return extra.price * nights;
    case "night":
      return extra.price * nights;
    case "one-way":
    case "flat":
      return extra.price;
  }
}

export default function ConfirmationStep() {
  // guestInfo intentionally not destructured here — the confirmation screen
  // shows the booking-id and room summary, not the booker's personal fields.
  const { bookingId, checkIn, checkOut, nights, selectedRoom, selectedExtras, reset, close } =
    useBookingStore();
  const { extras: EXTRAS, propertyName, checkinType, checkInTime, checkOutTime } = useWidgetData();
  const [copied, setCopied] = useState(false);
  const locale: Locale = (() => {
    if (typeof window === "undefined") return "en";
    const saved = localStorage.getItem("locale") as Locale | null;
    return saved && ["en", "it", "de", "fr"].includes(saved) ? saved : "en";
  })();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  const roomTotal = selectedRoom ? selectedRoom.pricePerNight * nights : 0;
  const selectedExtrasData = EXTRAS.filter((e) => selectedExtras.includes(e.id));
  const extrasTotal = selectedExtrasData.reduce(
    (sum, e) => sum + calcExtraPrice(e, nights),
    0
  );
  const grandTotal = roomTotal + extrasTotal;

  // Localized WhatsApp share text. The share button is a guest-initiated
  // affordance (we're not sending the message ourselves), so the text just
  // needs to be in the guest's language.
  const whatsappText = encodeURIComponent(
    buildWhatsAppShareText({
      roomName: selectedRoom?.name ?? "a room",
      bookingId: bookingId ?? "",
      checkInFormatted: formatDate(checkIn, locale),
      checkOutFormatted: formatDate(checkOut, locale),
      locale,
    })
  );

  // Adaptive timeline — drops the smart-lock/WhatsApp lie that was hardcoded
  // pre-fix. See ./timeline.ts for the pure function + its tests.
  const timeline = buildTimeline({
    checkinType,
    checkInTime,
    checkOutTime,
    locale,
  });

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-8 pb-4">
        {/* Animated checkmark */}
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 rounded-full bg-success flex items-center justify-center animate-[scale-in_0.4s_ease-out]">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
              <path
                d="M8 16l6 6 10-10"
                stroke="white"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-foreground text-center mb-1">
          {tt("widget.confirmation.title")}
        </h2>
        <p className="text-base text-muted-foreground text-center mb-2">
          {tt("widget.confirmation.refIs")}
        </p>
        <div className="text-center mb-6 flex items-center justify-center gap-2">
          <Badge variant="secondary" className="px-4 py-2 text-lg font-bold tracking-wider">
            {bookingId}
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              navigator.clipboard.writeText(bookingId ?? "");
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? <CheckIcon size={16} className="text-success-foreground" /> : <Copy size={16} />}
          </Button>
        </div>

        {/* Summary card */}
        <Card className="mb-5">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div>
                <div className="font-semibold text-foreground">
                  {selectedRoom?.name}
                </div>
                <div className="text-sm text-muted-foreground">
                  {selectedRoom?.type}
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex justify-between text-base">
                <span className="text-muted-foreground">{tt("widget.confirmation.checkIn")}</span>
                <span className="text-foreground font-medium">
                  {formatDate(checkIn, locale)} &middot; {checkInTime}
                </span>
              </div>
              <div className="flex justify-between text-base">
                <span className="text-muted-foreground">{tt("widget.confirmation.checkOut")}</span>
                <span className="text-foreground font-medium">
                  {formatDate(checkOut, locale)} &middot; {checkOutTime}
                </span>
              </div>
              <div className="flex justify-between text-base">
                <span className="text-muted-foreground">{tt("widget.confirmation.nights")}</span>
                <span className="text-foreground font-medium">{nights}</span>
              </div>
            </div>

            <Separator />

            <div className="flex justify-between items-center">
              <span className="text-sm font-semibold text-foreground">
                {tt("widget.confirmation.totalPaid")}
              </span>
              <span className="text-xl font-bold text-foreground">
                &euro;{grandTotal}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Action buttons */}
        <div className="space-y-3 mb-6">
          <Button
            asChild
            className="w-full rounded-xl py-3.5 h-auto"
            style={{ backgroundColor: "#25D366" }}
          >
            <a
              href={`https://wa.me/?text=${whatsappText}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={18} />
              {tt("widget.confirmation.openWhatsApp")}
            </a>
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              const title = `Stay at ${propertyName || "Property"} - ${selectedRoom?.name}`;
              const start = checkIn?.toISOString().replace(/[-:]/g, "").split(".")[0] ?? "";
              const end = checkOut?.toISOString().replace(/[-:]/g, "").split(".")[0] ?? "";
              const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${start}/${end}`;
              window.open(url, "_blank");
            }}
            className="w-full rounded-xl py-3.5 h-auto"
          >
            <CalendarPlus size={18} /> {tt("widget.confirmation.addToCalendar")}
          </Button>

          <Button
            variant="outline"
            asChild
            className="w-full rounded-xl py-3.5 h-auto"
          >
            <a
              href={`/chat/${bookingId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={18} /> {tt("widget.confirmation.chatHost")}
            </a>
          </Button>
        </div>

        <Separator className="mb-6" />

        {/* Timeline */}
        <div className="mb-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            {tt("widget.confirmation.whatsNext")}
          </h3>
          <div className="space-y-0">
            {timeline.map((item, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-primary mt-1.5 shrink-0" />
                  {i < timeline.length - 1 && (
                    <div className="w-px flex-1 bg-border" />
                  )}
                </div>
                <div className="pb-4">
                  <div className="text-base font-medium text-foreground">
                    {item.label}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {item.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Restart */}
        <div className="text-center pb-4">
          <Button
            variant="link"
            onClick={() => {
              reset();
              close();
            }}
          >
            {tt("widget.confirmation.restartDemo")}
          </Button>
        </div>
      </div>
    </div>
  );
}
