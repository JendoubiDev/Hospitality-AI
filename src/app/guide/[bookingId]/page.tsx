"use client";

import Image from "next/image";
import { useState, useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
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
  Globe,
  ChevronDown,
  CalendarCheck,
} from "lucide-react";
import ConciergeChat from "@/components/concierge/ConciergeChat";
import { BrandStyleOverride } from "@/components/BrandStyleOverride";
import { t as translate, type Locale, LOCALE_LABELS } from "@/lib/i18n/translations";

const SUPPORTED_LOCALES: Locale[] = ["en", "it", "de", "fr"];

function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (SUPPORTED_LOCALES as string[]).includes(v);
}

// Locale resolution for the guide. Order: ?lang query param (host can
// preset via the booking-confirmation email link) → localStorage cache
// from a previous visit → navigator.language → "en". Persisted to
// localStorage on every change so the picker survives a refresh.
function resolveInitialLocale(bookingId: string): Locale {
  if (typeof window === "undefined") return "en";
  const param = new URLSearchParams(window.location.search).get("lang");
  if (isLocale(param)) return param;
  const stored = window.localStorage.getItem(`guide-locale-${bookingId}`);
  if (isLocale(stored)) return stored;
  const browser = (navigator.language || "en").toLowerCase().split("-")[0];
  return isLocale(browser) ? browser : "en";
}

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
  brandColor: string | null;
  logoUrl: string | null;
};

// BCP-47 mapping for date formatting — guide locales use a slightly
// different convention (UK English vs en-US default, Italian/German/
// French as-is). Keeps formats culturally consistent with the picked
// locale (e.g. lunedì 25 maggio 2026 in IT vs Mon 25 May 2026 in EN).
const DATE_LOCALE: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

function formatDate(dateStr: string, locale: Locale): string {
  return new Date(dateStr).toLocaleDateString(DATE_LOCALE[locale], {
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
      className="shrink-0"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check className="text-success-foreground" /> : <Copy />}
    </Button>
  );
}

// Local helper for the recurring "card section header" pattern: a tinted
// square with a lucide icon next to a title. Centralizes the size,
// rounding, and tinted background so we don't copy-paste the exact same
// classes 5+ times — and so a future tweak (e.g. switching to circular
// containers) is a one-line change here, not a hunt across this file.
function SectionHeader({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Wifi;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
        <Icon className="text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-foreground">{title}</h3>
        {children}
      </div>
    </div>
  );
}

export default function GuestGuidePage() {
  const params = useParams();
  const bookingId = params.bookingId as string;
  const [guide, setGuide] = useState<GuideData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [token, setToken] = useState("");
  const [locale, setLocale] = useState<Locale>("en");

  useEffect(() => {
    setLocale(resolveInitialLocale(bookingId));
  }, [bookingId]);

  const tt = useMemo(
    () => (key: Parameters<typeof translate>[0]) => translate(key, locale),
    [locale],
  );

  const persistLocale = (next: Locale) => {
    setLocale(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(`guide-locale-${bookingId}`, next);
    }
  };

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
            <h2 className="font-semibold text-foreground text-lg">{tt("guide.notFound.title")}</h2>
            <p className="text-sm text-muted-foreground">{tt("guide.notFound.body")}</p>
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
    <div className="min-h-screen bg-background" data-bedly-brand="1">
      {/* Host-configured brand color overrides --primary inside this
          subtree. Renders nothing when the host hasn't set one. */}
      <BrandStyleOverride color={guide.brandColor} />
      {/* Hero. Photo-backed properties get a dark-to-transparent gradient
           overlay for legibility; photoless properties get a solid primary
           band — the previous gradient-to-accent (light-pink-to-light-pink)
           rendered the white title near-invisible on staging during the
           2026-05-08 review. */}
      <div className="relative">
        {guide.propertyPhoto ? (
          <div className="relative h-48 sm:h-64 overflow-hidden">
            {/* D-12: next/image for the above-the-fold guest-guide hero → responsive
                srcset + format optimization + priority preload (LCP). `fill` needs a
                positioned parent, so the container is now `relative` — same bounds as
                before, so the gradient scrim's coverage is unchanged. */}
            <Image
              src={guide.propertyPhoto}
              alt={guide.propertyName}
              fill
              sizes="100vw"
              priority
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          </div>
        ) : (
          <div className="h-48 sm:h-64 bg-primary" />
        )}
        {/* Locale picker — overlay on hero, top-right. Mirrors the chat
             page UX: globe icon + current language label + chevron. */}
        <div className="absolute top-4 right-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 bg-background/90 backdrop-blur-sm">
                <Globe size={14} />
                <span>{LOCALE_LABELS[locale]}</span>
                <ChevronDown size={14} className="text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup value={locale} onValueChange={(v) => persistLocale(v as Locale)}>
                {SUPPORTED_LOCALES.map((l) => (
                  <DropdownMenuRadioItem key={l} value={l}>
                    {LOCALE_LABELS[l]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="absolute bottom-0 left-0 right-0 px-6 pb-6">
          <h1 className="text-2xl font-bold text-primary-foreground">{guide.propertyName}</h1>
          {guide.propertyAddress && (
            <p className="text-sm text-primary-foreground/80 flex items-center gap-1.5 mt-1">
              <MapPin size={14} /> {guide.propertyAddress}
            </p>
          )}
        </div>
      </div>

      {/* Single-column layout. The previous lg:grid-cols-[1fr_340px] split
           produced a visually unbalanced page when only one card existed
           on the left (e.g. no Wi-Fi / house rules / local tips configured),
           leaving a tall "concierge + contact" column hanging next to a
           short summary. ConciergeChat already floats fixed-bottom-right —
           the dedicated CTA card is informational, not navigational. */}
      <div className="mx-auto max-w-2xl px-4 py-6 space-y-5">
        {/* Welcome */}
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {tt("guide.welcome").replace("{name}", guide.guestName.split(" ")[0] || "")}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {tt("guide.welcome.subtitle")}
          </p>
        </div>

        {/* Booking summary */}
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3">
              <CalendarCheck className="text-primary shrink-0" />
              <div className="flex-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tt("guide.yourStay")}</div>
                <div className="font-medium text-foreground mt-0.5">{guide.roomName}</div>
                <div className="text-sm text-muted-foreground">
                  {guide.roomType} · {nights === 1 ? tt("guide.nights.one") : tt("guide.nights.many").replace("{n}", String(nights))}
                </div>
              </div>
              <Badge variant="secondary">{guide.bookingRef}</Badge>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-muted-foreground">{tt("guide.checkInLabel")}</div>
                <div className="text-sm font-medium text-foreground">{formatDate(guide.checkIn, locale)}</div>
                <div className="text-xs text-muted-foreground">{tt("guide.afterTime").replace("{time}", guide.checkInTime)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">{tt("guide.checkOutLabel")}</div>
                <div className="text-sm font-medium text-foreground">{formatDate(guide.checkOut, locale)}</div>
                <div className="text-xs text-muted-foreground">{tt("guide.beforeTime").replace("{time}", guide.checkOutTime)}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Wi-Fi */}
        {guide.wifiName && (
          <Card>
            <CardContent>
              <SectionHeader icon={Wifi} title={tt("guide.wifi.title")} />
              <Card className="bg-muted/30 shadow-none">
                <CardContent className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-muted-foreground">{tt("guide.wifi.network")}</div>
                      <div className="text-sm font-medium text-foreground">{guide.wifiName}</div>
                    </div>
                    <CopyButton text={guide.wifiName} />
                  </div>
                  {guide.wifiPassword && (
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-muted-foreground">{tt("guide.wifi.password")}</div>
                        <div className="text-sm font-mono font-medium text-foreground">{guide.wifiPassword}</div>
                      </div>
                      <CopyButton text={guide.wifiPassword} />
                    </div>
                  )}
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        )}

        {/* Check-in instructions */}
        <Card>
          <CardContent>
            <SectionHeader icon={Clock} title={tt("guide.checkIn.title")} />
            <p className="text-sm text-foreground">
              {tt("guide.checkIn.body")
                .replace("{time}", guide.checkInTime)
                .replace("{checkOut}", guide.checkOutTime)}
            </p>
          </CardContent>
        </Card>

        {/* House Rules */}
        {guide.houseRules && (
          <Card>
            <CardContent>
              <SectionHeader icon={ScrollText} title={tt("guide.houseRules.title")} />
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
            <CardContent>
              <SectionHeader icon={MapPin} title={tt("guide.localTips.title")} />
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

        {/* AI Concierge CTA — informational; the actual chat widget floats
             fixed-bottom-right via <ConciergeChat>. */}
        <Card className="border-primary/20 bg-primary/5">
          <CardContent>
            <SectionHeader icon={MessageCircle} title={tt("guide.concierge.title")}>
              <p className="text-sm text-muted-foreground mt-0.5">
                {tt("guide.concierge.body").replace("{property}", guide.propertyName)}
              </p>
            </SectionHeader>
          </CardContent>
        </Card>

        {/* Contact */}
        <Card>
          <CardContent>
            <SectionHeader icon={Phone} title={tt("guide.contact.title")}>
              {guide.hostPhone && (
                <p className="text-sm text-muted-foreground mt-0.5">{guide.hostPhone}</p>
              )}
            </SectionHeader>
            <div className="space-y-2">
              <div className="flex gap-2">
                {guide.hostPhone && (
                  <Button variant="outline" className="flex-1" asChild>
                    <a href={`tel:${guide.hostPhone}`}>
                      <Phone /> {tt("guide.contact.call")}
                    </a>
                  </Button>
                )}
                {whatsappUrl && (
                  // Was: hardcoded `style={{ backgroundColor: "#25D366" }}` for
                  // WhatsApp brand green. The DS Button doesn't have a brand-
                  // green variant and adding one violates the new-component
                  // approval process. Using `variant="default"` (Bedly primary)
                  // for the preferred channel and `variant="outline"` for
                  // Call below — keeps the visual hierarchy via DS tokens.
                  <Button className="flex-1" asChild>
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle /> {tt("guide.contact.whatsapp")}
                    </a>
                  </Button>
                )}
              </div>
              {guide.emergencyContact && (
                <div className="text-xs text-muted-foreground text-center pt-1">
                  {tt("guide.contact.emergency").replace("{contact}", guide.emergencyContact)}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center py-6 mt-4">
          <p className="text-xs text-muted-foreground">
            {tt("guide.poweredBy").replace("{property}", guide.propertyName)}
          </p>
        </div>
      </div>

      <ConciergeChat bookingId={params.bookingId as string} propertyName={guide.propertyName} token={token} />
    </div>
  );
}
