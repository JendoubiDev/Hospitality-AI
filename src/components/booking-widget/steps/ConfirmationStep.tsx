"use client";

import { useBookingStore } from "../store";
import { EXTRAS, type Extra } from "../data";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

function formatDate(d: Date | null): string {
  if (!d) return "---";
  return d.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function calcExtraPrice(extra: Extra, nights: number): number {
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
  const { bookingId, checkIn, checkOut, nights, selectedRoom, selectedExtras, guestInfo, reset, close } =
    useBookingStore();

  const roomTotal = selectedRoom ? selectedRoom.pricePerNight * nights : 0;
  const selectedExtrasData = EXTRAS.filter((e) => selectedExtras.includes(e.id));
  const extrasTotal = selectedExtrasData.reduce(
    (sum, e) => sum + calcExtraPrice(e, nights),
    0
  );
  const grandTotal = roomTotal + extrasTotal;

  const whatsappText = encodeURIComponent(
    `Hi! I just booked ${selectedRoom?.name ?? "a room"} (${bookingId}) for ${formatDate(checkIn)} - ${formatDate(checkOut)}. Looking forward to my stay!`
  );

  const timeline = [
    { label: "Confirmation email sent", detail: "Check your inbox" },
    { label: "3 days before", detail: "Digital guide with Wi-Fi, house rules & local tips" },
    { label: "1 day before", detail: "Smart lock code sent via WhatsApp" },
    { label: "Check-in day", detail: "Self check-in from 3:00 PM" },
    { label: "Check-out", detail: "Leave by 11:00 AM (or 2:00 PM with late checkout)" },
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-8 pb-4">
        {/* Animated checkmark */}
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center animate-[scale-in_0.4s_ease-out]">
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
          Booking Confirmed!
        </h2>
        <p className="text-sm text-muted-foreground text-center mb-2">
          Your booking reference is
        </p>
        <div className="text-center mb-6">
          <Badge variant="secondary" className="px-4 py-2 text-lg font-bold tracking-wider">
            {bookingId}
          </Badge>
        </div>

        {/* Summary card */}
        <Card className="mb-5">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-2xl">{selectedRoom?.emoji}</span>
              <div>
                <div className="font-semibold text-foreground">
                  {selectedRoom?.name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {selectedRoom?.type}
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Check-in</span>
                <span className="text-foreground font-medium">
                  {formatDate(checkIn)} &middot; 3:00 PM
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Check-out</span>
                <span className="text-foreground font-medium">
                  {formatDate(checkOut)} &middot; 11:00 AM
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Nights</span>
                <span className="text-foreground font-medium">{nights}</span>
              </div>
            </div>

            <Separator />

            <div className="flex justify-between items-center">
              <span className="text-sm font-semibold text-foreground">
                Total paid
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
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                <path d="M12 0C5.373 0 0 5.373 0 12c0 2.625.846 5.059 2.284 7.034L.789 23.486a.5.5 0 00.627.616l4.584-1.205A11.96 11.96 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-2.137 0-4.163-.651-5.863-1.878l-.413-.305-2.715.714.726-2.651-.335-.432A9.96 9.96 0 012 12C2 6.486 6.486 2 12 2s10 4.486 10 10-4.486 10-10 10z"/>
              </svg>
              Open in WhatsApp
            </a>
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              const title = `Stay at Casa Serena - ${selectedRoom?.name}`;
              const start = checkIn?.toISOString().replace(/[-:]/g, "").split(".")[0] ?? "";
              const end = checkOut?.toISOString().replace(/[-:]/g, "").split(".")[0] ?? "";
              const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${start}/${end}`;
              window.open(url, "_blank");
            }}
            className="w-full rounded-xl py-3.5 h-auto"
          >
            Add to Calendar
          </Button>
        </div>

        <Separator className="mb-6" />

        {/* Timeline */}
        <div className="mb-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            What happens next?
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
                  <div className="text-sm font-medium text-foreground">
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
            Restart demo
          </Button>
        </div>
      </div>
    </div>
  );
}
