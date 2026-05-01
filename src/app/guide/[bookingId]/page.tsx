"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Wifi,
  Clock,
  ScrollText,
  MapPin,
  Phone,
  MessageCircle,
  Copy,
  Check,
  BedDouble,
  Utensils,
  CalendarCheck,
} from "lucide-react";
import ConciergeChat from "@/components/concierge/ConciergeChat";

type GuideData = {
  propertyName: string;
  propertyAddress: string;
  propertyPhoto: string | null;
  guestName: string;
  roomName: string;
  roomType: string;
  roomAmenities: string[];
  roomPhoto: string | null;
  roomDescription: string;
  checkIn: string;
  checkOut: string;
  bookingRef: string;
  checkInTime: string;
  checkOutTime: string;
  houseRules: string;
  wifiName: string;
  wifiPassword: string;
  localTips: string;
  emergencyContact: string;
  hostPhone: string;
};

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7 shrink-0"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check size={14} className="text-success-foreground" /> : <Copy size={14} />}
    </Button>
  );
}

export default function GuestGuidePage() {
  const params = useParams();
  const [guide, setGuide] = useState<GuideData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [token, setToken] = useState("");

  useEffect(() => {
    // C-03: Forward the signed token from the URL to the API
    const tok = new URLSearchParams(window.location.search).get("token") ?? "";
    requestAnimationFrame(() => setToken(tok));
    fetch(`/api/guide/${params.bookingId}?token=${encodeURIComponent(tok)}`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data) => requestAnimationFrame(() => setGuide(data)))
      .catch(() => requestAnimationFrame(() => setError(true)))
      .finally(() => requestAnimationFrame(() => setLoading(false)));
  }, [params.bookingId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-lg px-4 py-8 space-y-6">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-64" />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !guide) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-sm w-full">
          <CardContent className="py-12 text-center space-y-3">
            <BedDouble size={40} className="mx-auto text-muted-foreground" />
            <h2 className="font-semibold text-foreground text-lg">Guide not found</h2>
            <p className="text-sm text-muted-foreground">This link may be expired or invalid.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const nights = Math.round(
    (new Date(guide.checkOut).getTime() - new Date(guide.checkIn).getTime()) / 86400000
  );

  const whatsappUrl = guide.hostPhone
    ? `https://wa.me/${guide.hostPhone.replace(/[^0-9+]/g, "")}`
    : null;

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="relative">
        {guide.propertyPhoto ? (
          <div className="h-48 sm:h-64 overflow-hidden">
            <img src={guide.propertyPhoto} alt={guide.propertyName} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          </div>
        ) : (
          <div className="h-48 sm:h-64 bg-gradient-to-br from-primary/20 to-accent/20" />
        )}
        <div className="absolute bottom-0 left-0 right-0 px-6 pb-6">
          <h1 className="text-2xl font-bold text-white">{guide.propertyName}</h1>
          {guide.propertyAddress && (
            <p className="text-sm text-white/80 flex items-center gap-1 mt-1">
              <MapPin size={14} /> {guide.propertyAddress}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-6">
        {/* Welcome */}
        <div className="mb-5">
          <h2 className="text-xl font-bold text-foreground">
            Welcome, {guide.guestName.split(" ")[0]}!
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Here&apos;s everything you need for your stay.
          </p>
        </div>

        {/* Booking summary */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <CalendarCheck size={18} className="text-primary shrink-0" />
              <div className="flex-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Your stay</div>
                <div className="font-medium text-foreground mt-0.5">{guide.roomName}</div>
                <div className="text-sm text-muted-foreground">{guide.roomType} · {nights} night{nights !== 1 ? "s" : ""}</div>
              </div>
              <Badge variant="secondary" className="text-xs">{guide.bookingRef}</Badge>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-muted-foreground">Check-in</div>
                <div className="text-sm font-medium text-foreground">{formatDate(guide.checkIn)}</div>
                <div className="text-xs text-muted-foreground">After {guide.checkInTime}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Check-out</div>
                <div className="text-sm font-medium text-foreground">{formatDate(guide.checkOut)}</div>
                <div className="text-xs text-muted-foreground">Before {guide.checkOutTime}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Two-column layout on desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 mt-5">

        {/* Left column: main content */}
        <div className="space-y-5">

        {/* Wi-Fi */}
        {guide.wifiName && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Wifi size={18} className="text-primary" />
                </div>
                <h3 className="font-semibold text-foreground">Wi-Fi</h3>
              </div>
              <div className="space-y-2 bg-muted rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-muted-foreground">Network</div>
                    <div className="text-sm font-medium text-foreground">{guide.wifiName}</div>
                  </div>
                  <CopyButton text={guide.wifiName} />
                </div>
                {guide.wifiPassword && (
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-muted-foreground">Password</div>
                      <div className="text-sm font-mono font-medium text-foreground">{guide.wifiPassword}</div>
                    </div>
                    <CopyButton text={guide.wifiPassword} />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Check-in instructions */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Clock size={18} className="text-primary" />
              </div>
              <h3 className="font-semibold text-foreground">Check-in</h3>
            </div>
            <div className="space-y-2 text-sm text-foreground">
              <p>Check-in is available from <strong>{guide.checkInTime}</strong>.</p>
              <p>Check-out by <strong>{guide.checkOutTime}</strong>.</p>
            </div>
          </CardContent>
        </Card>

        {/* House Rules */}
        {guide.houseRules && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <ScrollText size={18} className="text-primary" />
                </div>
                <h3 className="font-semibold text-foreground">House Rules</h3>
              </div>
              <div className="space-y-1.5">
                {guide.houseRules.split("\n").filter(Boolean).map((rule, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-foreground">
                    <span className="text-muted-foreground mt-0.5">•</span>
                    <span>{rule.trim()}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Local Tips */}
        {guide.localTips && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <MapPin size={18} className="text-primary" />
                </div>
                <h3 className="font-semibold text-foreground">Local Recommendations</h3>
              </div>
              <div className="space-y-3">
                {guide.localTips.split("\n").filter(Boolean).map((line, i) => {
                  const trimmed = line.trim();
                  // Check if it's a category header (ALL CAPS or ends with :)
                  const isCategory = (trimmed === trimmed.toUpperCase() && trimmed.length > 2 && !trimmed.startsWith("-")) || trimmed.endsWith(":");
                  if (isCategory) {
                    return (
                      <div key={i} className="text-xs font-bold text-muted-foreground uppercase tracking-wider pt-2 first:pt-0">
                        {trimmed.replace(/:$/, "")}
                      </div>
                    );
                  }
                  return (
                    <div key={i} className="flex items-start gap-2 text-sm text-foreground pl-1">
                      <span className="text-primary mt-0.5 shrink-0">&bull;</span>
                      <span>{trimmed.replace(/^-\s*/, "")}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        </div> {/* End left column */}

        {/* Right column: quick access (sticky on desktop) */}
        <div className="space-y-5 lg:sticky lg:top-6 lg:self-start">

        {/* AI Concierge CTA */}
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center shrink-0">
                <MessageCircle size={20} className="text-primary-foreground" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-foreground text-sm">Have a question?</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Our AI concierge knows everything about {guide.propertyName}. Available 24/7 in any language.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contact */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Phone size={18} className="text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Contact your host</h3>
                {guide.hostPhone && (
                  <p className="text-sm text-muted-foreground">{guide.hostPhone}</p>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex gap-2">
                {guide.hostPhone && (
                  <Button variant="outline" className="flex-1" asChild>
                    <a href={`tel:${guide.hostPhone}`}>
                      <Phone size={14} /> Call
                    </a>
                  </Button>
                )}
                {whatsappUrl && (
                  <Button className="flex-1" asChild style={{ backgroundColor: "#25D366" }}>
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle size={14} /> WhatsApp
                    </a>
                  </Button>
                )}
              </div>
              {guide.emergencyContact && (
                <div className="text-xs text-muted-foreground text-center pt-1">
                  Emergency: {guide.emergencyContact}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        </div> {/* End right column */}
        </div> {/* End grid */}

        {/* Footer */}
        <div className="text-center py-6 mt-4">
          <p className="text-xs text-muted-foreground">
            {guide.propertyName} · Powered by Bedly
          </p>
        </div>
      </div>

      <ConciergeChat bookingId={params.bookingId as string} propertyName={guide.propertyName} token={token} />
    </div>
  );
}
