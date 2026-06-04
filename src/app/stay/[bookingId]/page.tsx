"use client";

export const dynamic = "force-dynamic";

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
  KeyRound,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  Timer,
} from "lucide-react";
import ConciergeChat from "@/components/concierge/ConciergeChat";
import type { ManifestGuest } from "@/components/portal/ManifestForm";
import { BrandStyleOverride } from "@/components/BrandStyleOverride";
import { t as translate, type Locale, LOCALE_LABELS } from "@/lib/i18n/translations";
import { posthog } from "@/lib/analytics/posthog";

const SUPPORTED_LOCALES: Locale[] = ["en", "it", "de", "fr"];

function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (SUPPORTED_LOCALES as string[]).includes(v);
}

function resolveInitialLocale(bookingId: string): Locale {
  if (typeof window === "undefined") return "en";
  const param = new URLSearchParams(window.location.search).get("lang");
  if (isLocale(param)) return param;
  const stored = window.localStorage.getItem(`guide-locale-${bookingId}`);
  if (isLocale(stored)) return stored;
  const browser = (navigator.language || "en").toLowerCase().split("-")[0];
  return isLocale(browser) ? browser : "en";
}

export type CheckinStatus = "pending" | "ready" | "done" | "no_show" | "cancelled";
export type ManifestStatus = "not_started" | "partial" | "complete";

interface StayPortalData {
  bookingRef: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestName: string;
  roomName: string;
  propertyName: string;
  propertyAddress: string;
  brandColor: string | null;
  logoUrl: string | null;
  checkinStatus: CheckinStatus;
  accessInfoSentAt: string | null;
  accessCode: string | null;
  accessInstructions: string | null;
  manifestStatus: ManifestStatus;
  manifestLink: string | null;
  manifestGuests: ManifestGuest[];
  expectedHeadcount: number;
  precheckinCompleted: boolean;
  precheckinCompletedAt: string | null;
  wifiName: string | null;
  wifiPassword: string | null;
  houseRules: string | null;
  localTips: string | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  hostPhone: string | null;
  emergencyContact: string | null;
  accessPhotos: string[];
}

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

function formatShortDate(dateStr: string, locale: Locale): string {
  return new Date(dateStr).toLocaleDateString(DATE_LOCALE[locale], {
    day: "numeric",
    month: "short",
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

// Status banner shown below the property header. Color and copy vary
// by the combined (checkinStatus, manifestStatus) state.
function StatusBanner({
  bookingId,
  token,
  checkinStatus,
  manifestStatus,
  manifestLink,
  precheckinCompleted,
  manifestGuests,
  expectedHeadcount,
  tt,
}: {
  bookingId: string;
  token: string;
  checkinStatus: CheckinStatus;
  manifestStatus: ManifestStatus;
  manifestLink: string | null;
  precheckinCompleted: boolean;
  manifestGuests: ManifestGuest[];
  expectedHeadcount: number;
  tt: (key: Parameters<typeof translate>[0]) => string;
}) {
  // Distinguish "guest hasn't filled the wizard yet" (alarming amber) from
  // "guest filled the wizard, host hasn't filed Alloggiati yet" (calm green —
  // there's nothing the guest needs to do). The wizard link stays available
  // as a small "edit" affordance until complianceLocked kicks in.
  const needsManifest =
    checkinStatus === "pending" &&
    (manifestStatus === "not_started" || manifestStatus === "partial") &&
    !precheckinCompleted;

  if (checkinStatus === "pending" && precheckinCompleted) {
    // Booker has filed their own row. Are companions still missing?
    // A guest is "done" only if a document has been uploaded for them
    // (placeholder rows have document_id IS NULL).
    const completedGuests = manifestGuests.filter((g) => Boolean(g.documentId)).length;
    const missingCount = Math.max(0, expectedHeadcount - completedGuests);

    return (
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-xl border border-success-foreground/30 bg-success/40 px-4 py-3">
          <CheckCircle2 className="mt-0.5 shrink-0 text-success-foreground" size={20} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-success-foreground text-sm">
              {missingCount > 0
                ? tt("stay.checkinDoneForYou")
                : tt("stay.checkinCompletedTitle")}
            </p>
            <p className="text-success-foreground/80 text-xs mt-0.5">
              {missingCount > 0
                ? tt("stay.checkinDoneForYouBody")
                : tt("stay.checkinCompletedBody")}
            </p>
          </div>
        </div>
        {missingCount > 0 && (
          <div className="flex items-start gap-3 rounded-xl border border-warning-foreground/30 bg-warning/40 px-4 py-3">
            <AlertCircle className="mt-0.5 shrink-0 text-warning-foreground" size={20} />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-warning-foreground text-sm">
                {tt("stay.missingGuests").replace("{n}", String(missingCount))}
              </p>
              <p className="text-warning-foreground/80 text-xs mt-0.5">
                {tt("stay.missingGuestsBody")}
              </p>
            </div>
          </div>
        )}
        {manifestLink && (
          <Button asChild variant="outline" className="w-full">
            <a
              href={
                missingCount > 0
                  ? `/stay/${encodeURIComponent(bookingId)}/guests?token=${encodeURIComponent(token)}`
                  : manifestLink
              }
            >
              <ClipboardList size={16} />
              {missingCount > 0
                ? tt("stay.manageGuestLinks")
                : tt("stay.editCheckin")}
            </a>
          </Button>
        )}
      </div>
    );
  }

  if (checkinStatus === "done") {
    return (
      <div className="flex items-start gap-3 rounded-xl border bg-muted/40 px-4 py-3">
        <CheckCircle2 className="mt-0.5 shrink-0 text-muted-foreground" size={20} />
        <div>
          <p className="font-semibold text-foreground text-sm">
            {tt("stay.welcomeTitle")}
          </p>
        </div>
      </div>
    );
  }

  if (checkinStatus === "ready") {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-success-foreground/30 bg-success/40 px-4 py-3">
        <CheckCircle2 className="mt-0.5 shrink-0 text-success-foreground" size={20} />
        <div>
          <p className="font-semibold text-success-foreground text-sm">
            {tt("stay.allSetTitle")}
          </p>
          <p className="text-success-foreground/80 text-xs mt-0.5">
            {tt("stay.allSetBody")}
          </p>
        </div>
      </div>
    );
  }

  if (checkinStatus === "no_show" || checkinStatus === "cancelled") {
    return (
      <div className="flex items-start gap-3 rounded-xl border bg-muted/40 px-4 py-3">
        <AlertCircle className="mt-0.5 shrink-0 text-muted-foreground" size={20} />
        <div>
          <p className="font-semibold text-muted-foreground text-sm">
            {checkinStatus === "cancelled"
              ? tt("stay.cancelled")
              : tt("stay.noShow")}
          </p>
        </div>
      </div>
    );
  }

  // pending — show amber banner, possibly with manifest CTA
  return (
    <div className="space-y-3">
      <div
        className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
          needsManifest
            ? "border-amber-200 bg-amber-50"
            : "border-amber-100 bg-amber-50/60"
        }`}
      >
        <Timer
          className={`mt-0.5 shrink-0 ${needsManifest ? "text-amber-600" : "text-amber-500"}`}
          size={20}
        />
        <div className="flex-1 min-w-0">
          <p
            className={`font-semibold text-sm ${needsManifest ? "text-amber-800" : "text-amber-700"}`}
          >
            {needsManifest
              ? tt("stay.completeForm")
              : tt("stay.beingPrepared")}
          </p>
          <p
            className={`text-xs mt-0.5 ${needsManifest ? "text-amber-700" : "text-amber-600"}`}
          >
            {needsManifest
              ? manifestStatus === "partial"
                ? tt("stay.docNeeded")
                : tt("stay.fillBeforeArrival")
              : tt("stay.willSendAccess")}
          </p>
        </div>
      </div>

      {needsManifest && manifestLink && (
        <Button asChild className="w-full">
          <a href={manifestLink}>
            <ClipboardList size={16} />
            {tt("stay.completeCheckinForm")}
          </a>
        </Button>
      )}
    </div>
  );
}

export default function StayPortalPage() {
  const params = useParams();
  const bookingId = params.bookingId as string;
  const [data, setData] = useState<StayPortalData | null>(null);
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
    const tok = new URLSearchParams(window.location.search).get("token") ?? "";
    requestAnimationFrame(() => setToken(tok));
    fetch(`/api/stay/${bookingId}?token=${encodeURIComponent(tok)}`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d: StayPortalData) => {
        requestAnimationFrame(() => setData(d));
        // PostHog: fire once after data loads
        posthog.capture("stay_portal_view", {
          checkin_status: d.checkinStatus,
          manifest_status: d.manifestStatus,
          has_access_info: !!d.accessCode,
        });
      })
      .catch(() => requestAnimationFrame(() => setError(true)))
      .finally(() => requestAnimationFrame(() => setLoading(false)));
  }, [bookingId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">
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

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-sm w-full">
          <CardContent className="py-12 text-center space-y-3">
            <BedDouble size={40} className="mx-auto text-muted-foreground" />
            <h2 className="font-semibold text-foreground text-lg">
              {tt("guide.notFound.title")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {tt("guide.notFound.body")}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const whatsappUrl = data.hostPhone
    ? `https://wa.me/${data.hostPhone.replace(/[^0-9+]/g, "")}`
    : null;

  return (
    <div className="min-h-screen bg-background" data-bedly-brand="1">
      <BrandStyleOverride color={data.brandColor} />

      {/* Hero */}
      <div className="relative h-48 sm:h-56 bg-primary overflow-hidden">
        {/* Locale picker */}
        <div className="absolute top-4 right-4 z-10">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 bg-background/90 backdrop-blur-sm"
              >
                <Globe size={14} />
                <span>{LOCALE_LABELS[locale]}</span>
                <ChevronDown size={14} className="text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup
                value={locale}
                onValueChange={(v) => persistLocale(v as Locale)}
              >
                {SUPPORTED_LOCALES.map((l) => (
                  <DropdownMenuRadioItem key={l} value={l}>
                    {LOCALE_LABELS[l]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Property name + guest summary */}
        <div className="absolute bottom-0 left-0 right-0 px-6 pb-5">
          {data.logoUrl && (
            <img
              src={data.logoUrl}
              alt={data.propertyName}
              className="h-8 w-auto mb-2 object-contain"
            />
          )}
          <h1 className="text-xl font-bold text-primary-foreground">
            {data.propertyName}
          </h1>
          <p className="text-sm text-primary-foreground/80 mt-0.5">
            {data.guestName.split(" ")[0]} &middot; {data.roomName} &middot;{" "}
            {formatShortDate(data.checkIn, locale)}&ndash;{formatShortDate(data.checkOut, locale)}{" "}
            &middot; {data.nights} night{data.nights !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-4 py-6 space-y-5">
        {/* Status banner */}
        <StatusBanner
          bookingId={bookingId}
          token={token}
          checkinStatus={data.checkinStatus}
          manifestStatus={data.manifestStatus}
          manifestLink={data.manifestLink}
          precheckinCompleted={data.precheckinCompleted === true}
          manifestGuests={data.manifestGuests ?? []}
          expectedHeadcount={data.expectedHeadcount ?? 1}
          tt={tt}
        />

        {/* Check-in flow: the CTA in <StatusBanner> above now links to the
            doc-driven wizard at /stay/[id]/check-in (AI extraction + selfie
            + face-match). The inline manual-entry ManifestForm was removed
            because it did not satisfy IT TULPS Art. 109 (no doc upload, no
            de visu verification). ManifestForm.tsx is still in the tree —
            slated for removal once we confirm no other surface uses it. */}

        {/* Booking summary */}
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3">
              <CalendarCheck className="text-primary shrink-0" />
              <div className="flex-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {tt("guide.yourStay")}
                </div>
                <div className="font-medium text-foreground mt-0.5">
                  {data.roomName}
                </div>
                <div className="text-sm text-muted-foreground">
                  {data.nights === 1
                    ? tt("guide.nights.one")
                    : tt("guide.nights.many").replace("{n}", String(data.nights))}
                </div>
              </div>
              <Badge variant="secondary">{data.bookingRef}</Badge>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-muted-foreground">
                  {tt("guide.checkInLabel")}
                </div>
                <div className="text-sm font-medium text-foreground">
                  {formatDate(data.checkIn, locale)}
                </div>
                {data.checkInTime && (
                  <div className="text-xs text-muted-foreground">
                    {tt("guide.afterTime").replace("{time}", data.checkInTime)}
                  </div>
                )}
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {tt("guide.checkOutLabel")}
                </div>
                <div className="text-sm font-medium text-foreground">
                  {formatDate(data.checkOut, locale)}
                </div>
                {data.checkOutTime && (
                  <div className="text-xs text-muted-foreground">
                    {tt("guide.beforeTime").replace("{time}", data.checkOutTime)}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Access info */}
        {data.accessInfoSentAt ? (
          <Card>
            <CardContent>
              <SectionHeader icon={KeyRound} title={tt("stay.accessInfo")} />
              {data.accessCode && (
                <Card className="bg-muted/30 shadow-none mb-3">
                  <CardContent className="space-y-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-muted-foreground">{tt("stay.accessCodeLabel")}</div>
                        <div className="text-2xl font-mono font-bold text-foreground tracking-widest">
                          {data.accessCode}
                        </div>
                      </div>
                      <CopyButton text={data.accessCode} />
                    </div>
                  </CardContent>
                </Card>
              )}
              {data.accessInstructions && (
                <div className="text-sm text-foreground whitespace-pre-line">
                  {data.accessInstructions}
                </div>
              )}
              {(data.accessPhotos ?? []).length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(data.accessPhotos ?? []).map((url) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={url} src={url} alt="" className="aspect-square w-full rounded-lg object-cover" />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <Timer className="text-muted-foreground" />
                </div>
                <div>
                  <p className="font-semibold text-foreground text-sm">
                    {tt("stay.accessSoonTitle")}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {tt("stay.accessSoonBody")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Wi-Fi */}
        {data.wifiName && (
          <Card>
            <CardContent>
              <SectionHeader icon={Wifi} title={tt("guide.wifi.title")} />
              <Card className="bg-muted/30 shadow-none">
                <CardContent className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-muted-foreground">
                        {tt("guide.wifi.network")}
                      </div>
                      <div className="text-sm font-medium text-foreground">
                        {data.wifiName}
                      </div>
                    </div>
                    <CopyButton text={data.wifiName} />
                  </div>
                  {data.wifiPassword && (
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-muted-foreground">
                          {tt("guide.wifi.password")}
                        </div>
                        <div className="text-sm font-mono font-medium text-foreground">
                          {data.wifiPassword}
                        </div>
                      </div>
                      <CopyButton text={data.wifiPassword} />
                    </div>
                  )}
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        )}

        {/* Check-in / check-out times */}
        {(data.checkInTime || data.checkOutTime) && (
          <Card>
            <CardContent>
              <SectionHeader icon={Clock} title={tt("guide.checkIn.title")} />
              <p className="text-sm text-foreground">
                {tt("guide.checkIn.body")
                  .replace("{time}", data.checkInTime ?? "")
                  .replace("{checkOut}", data.checkOutTime ?? "")}
              </p>
            </CardContent>
          </Card>
        )}

        {/* House Rules */}
        {data.houseRules && (
          <Card>
            <CardContent>
              <SectionHeader
                icon={ScrollText}
                title={tt("guide.houseRules.title")}
              />
              <div className="space-y-1.5">
                {data.houseRules
                  .split("\n")
                  .filter(Boolean)
                  .map((rule, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-sm text-foreground"
                    >
                      <span className="text-muted-foreground mt-0.5">&bull;</span>
                      <span>{rule.trim()}</span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Local Tips */}
        {data.localTips && (
          <Card>
            <CardContent>
              <SectionHeader icon={MapPin} title={tt("guide.localTips.title")} />
              <div className="space-y-3">
                {data.localTips
                  .split("\n")
                  .filter(Boolean)
                  .map((line, i) => {
                    const trimmed = line.trim();
                    const isCategory =
                      (trimmed === trimmed.toUpperCase() &&
                        trimmed.length > 2 &&
                        !trimmed.startsWith("-")) ||
                      trimmed.endsWith(":");
                    if (isCategory) {
                      return (
                        <div
                          key={i}
                          className="text-xs font-bold text-muted-foreground uppercase tracking-wider pt-2 first:pt-0"
                        >
                          {trimmed.replace(/:$/, "")}
                        </div>
                      );
                    }
                    return (
                      <div
                        key={i}
                        className="flex items-start gap-2 text-sm text-foreground pl-1"
                      >
                        <span className="text-primary mt-0.5 shrink-0">
                          &bull;
                        </span>
                        <span>{trimmed.replace(/^-\s*/, "")}</span>
                      </div>
                    );
                  })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* AI Concierge CTA */}
        <Card className="border-primary/20 bg-primary/5">
          <CardContent>
            <SectionHeader
              icon={MessageCircle}
              title={tt("guide.concierge.title")}
            >
              <p className="text-sm text-muted-foreground mt-0.5">
                {tt("guide.concierge.body").replace(
                  "{property}",
                  data.propertyName,
                )}
              </p>
            </SectionHeader>
          </CardContent>
        </Card>

        {/* Contact — only render when the host has provided at least one
            contact channel. Empty card with just a header is bad UX and
            misleads the guest into thinking there's no way to reach the
            host at all. */}
        {(data.hostPhone || data.emergencyContact) && (
          <Card>
            <CardContent>
              <SectionHeader icon={Phone} title={tt("guide.contact.title")}>
                {data.hostPhone && (
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {data.hostPhone}
                  </p>
                )}
              </SectionHeader>
              <div className="space-y-2">
                <div className="flex gap-2">
                  {data.hostPhone && (
                    <Button variant="outline" className="flex-1" asChild>
                      <a href={`tel:${data.hostPhone}`}>
                        <Phone /> {tt("guide.contact.call")}
                      </a>
                    </Button>
                  )}
                  {whatsappUrl && (
                    <Button className="flex-1" asChild>
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle /> {tt("guide.contact.whatsapp")}
                      </a>
                    </Button>
                  )}
                </div>
                {data.emergencyContact && (
                  <div className="text-xs text-muted-foreground text-center pt-1">
                    {tt("guide.contact.emergency").replace(
                      "{contact}",
                      data.emergencyContact,
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <div className="text-center py-6 mt-4">
          <p className="text-xs text-muted-foreground">
            {tt("guide.poweredBy").replace("{property}", data.propertyName)}
          </p>
        </div>
      </div>

      <ConciergeChat
        bookingId={bookingId}
        propertyName={data.propertyName}
        token={token}
      />
    </div>
  );
}
