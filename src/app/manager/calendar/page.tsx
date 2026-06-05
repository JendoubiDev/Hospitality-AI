"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { localISODate } from "@/lib/utils/local-date";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader, ResponsiveDialogTitle, ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { BedDouble, ChevronLeft, ChevronRight, Plus, Minus, CreditCard, Banknote, Gift, RefreshCw, Calendar as CalendarIcon } from "lucide-react";
import { PageHeader } from "@/components/manager/PageHeader";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { usePlan } from "@/lib/plans/context";
import { Skeleton } from "@/components/ui/skeleton";
import { useScope } from "@/lib/scope/context";
import { PropertyBadge } from "@/components/ui/property-badge";
import { AgendaView } from "@/components/manager/calendar/AgendaView";
import { DayView } from "@/components/manager/calendar/DayView";

type Room = {
  id: string;
  name: string;
  emoji: string;
  photos: string[];
  price: number;
  property_id?: string;
  properties?: { id: string; name: string } | null;
};
type Booking = {
  id: string;
  room_id: string;
  check_in: string;
  check_out: string;
  status: string;
  guests: { name: string } | null;
};
type Block = {
  id: string;
  room_id: string;
  check_in: string;
  check_out: string;
  channel: string;
  summary: string | null;
};

function getWeekDays(startDate: Date) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function getMonday(d: Date) {
  const date = new Date(d);
  const day = date.getDay();
  date.setDate(date.getDate() - day + (day === 0 ? -6 : 1));
  return date;
}

function getMonthGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

// ── Shared: get booking info for a cell ──
function getBookingForCell(roomId: string, date: Date, bookings: Booking[]) {
  const dateStr = localISODate(date);
  const booking = bookings.find(
    (b) => b.room_id === roomId && b.status !== "cancelled" && dateStr >= b.check_in && dateStr < b.check_out
  );
  if (!booking) return null;
  const nights = Math.round((new Date(booking.check_out).getTime() - new Date(booking.check_in).getTime()) / 86400000);
  return { ...booking, nights };
}

function getBookingsForDay(date: Date, bookings: Booking[]) {
  const dateStr = localISODate(date);
  return bookings.filter(
    (b) => b.status !== "cancelled" && dateStr >= b.check_in && dateStr < b.check_out
  );
}

// Imported OTA blocks (Booking.com/Airbnb iCal). Same date semantics as
// bookings — half-open [check_in, check_out). Rendered as gray cells with
// channel label, non-clickable (OTA owns the booking, host can't edit here).
function getBlockForCell(roomId: string, date: Date, blocks: Block[]) {
  const dateStr = localISODate(date);
  return blocks.find(
    (b) => b.room_id === roomId && dateStr >= b.check_in && dateStr < b.check_out
  ) ?? null;
}

function getBlocksForDay(date: Date, blocks: Block[]) {
  const dateStr = localISODate(date);
  return blocks.filter((b) => dateStr >= b.check_in && dateStr < b.check_out);
}

// Short label for OTA channel inside a calendar cell.
function channelLabel(channel: string): string {
  const c = (channel || "").toLowerCase();
  if (c.includes("booking")) return "Booking";
  if (c.includes("airbnb")) return "Airbnb";
  if (c.includes("expedia")) return "Expedia";
  if (c.includes("vrbo")) return "Vrbo";
  return channel || "OTA";
}

// ── Navigation component (shared between week and month) ──
function CalendarNav({ label, onPrev, onNext, onToday, todayLabel }: { label: string; onPrev: () => void; onNext: () => void; onToday?: () => void; todayLabel?: string }) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" onClick={onPrev} aria-label="Previous">
        <ChevronLeft size={16} />
      </Button>
      <span className="text-sm font-medium text-foreground min-w-[160px] text-center">
        {label}
      </span>
      <Button variant="outline" size="icon" onClick={onNext} aria-label="Next">
        <ChevronRight size={16} />
      </Button>
      {onToday && (
        <Button variant="ghost" size="sm" onClick={onToday} className="ml-2 text-xs">
          {todayLabel || "Today"}
        </Button>
      )}
    </div>
  );
}

// ── Booking Popover (shared between week and month) ──
function BookingPopover({
  guest, checkIn, checkOut, nights, bookingId, roomId,
  onExtend, onViewDetails, children, labels,
}: {
  guest: string; checkIn: string; checkOut: string; nights: number;
  bookingId: string; roomId: string;
  onExtend: (bookingId: string, guest: string, roomId: string, checkIn: string, checkOut: string, nights: number, days: number) => void;
  onViewDetails: (bookingId: string) => void;
  children: React.ReactNode;
  labels: { night: string; nights: string; viewDetails: string; extend: string; shorten: string };
}) {
  const [open, setOpen] = React.useState(false);
  const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  // Close the popover before opening the confirm dialog. Two Radix portal
  // layers stacked at the same z-index were eating the dialog's pointer
  // events — leaving the user clicking + with nothing happening.
  const handleExtend = (days: number) => {
    setOpen(false);
    setTimeout(() => onExtend(bookingId, guest, roomId, checkIn, checkOut, nights, days), 80);
  };
  const handleViewDetails = () => {
    setOpen(false);
    onViewDetails(bookingId);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-60 p-4" align="center">
        <div className="space-y-3">
          <div>
            <div className="font-medium text-foreground text-sm">{guest}</div>
            <div className="text-xs text-muted-foreground mt-1">{fmtDate(checkIn)} → {fmtDate(checkOut)}</div>
            <Badge variant="secondary" className="mt-1.5 text-xs">{nights} {nights !== 1 ? labels.nights : labels.night}</Badge>
          </div>
          {/* Icon-only buttons — the duration badge above already says
              "N notte/i", so repeating "1 notte" inside each button was
              triple-redundant. The aria-labels carry the semantics for
              screen readers. */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-9"
              disabled={nights <= 1}
              aria-label={`${labels.shorten} 1 ${labels.night}`}
              title={`${labels.shorten} 1 ${labels.night}`}
              onClick={() => handleExtend(-1)}>
              <Minus size={14} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-9"
              aria-label={`${labels.extend} 1 ${labels.night}`}
              title={`${labels.extend} 1 ${labels.night}`}
              onClick={() => handleExtend(1)}>
              <Plus size={14} />
            </Button>
          </div>
          <Button variant="ghost" size="sm" className="w-full h-9 text-xs" onClick={handleViewDetails}>
            {labels.viewDetails}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function CalendarPage() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const { tu } = useUnitLexicon();
  const { has } = usePlan();
  const isMulti = has("multi_property");
  const { scope } = useScope();

  const WEEK_DAYS = t("calendar.weekDays").split(",");
  const fmtD = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(dateLocale, { day: "numeric", month: "short" });
  const popoverLabels = {
    night: t("calendar.night"),
    nights: t("calendar.nights"),
    viewDetails: t("calendar.viewDetails"),
    extend: t("calendar.extend"),
    shorten: t("calendar.shorten"),
  };
  const localeMap: Record<string, string> = { en: "en-GB", it: "it-IT", de: "de-DE", fr: "fr-FR" };
  const dateLocale = localeMap[locale] || "en-GB";

  const [weekStart, setWeekStart] = useState(getMonday(new Date()));
  const today = new Date();
  const [monthYear, setMonthYear] = useState({ year: today.getFullYear(), month: today.getMonth() });

  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [loading, setLoading] = useState(true);

  // Mobile-only Agenda/Day toggle (desktop ignores it). SSR-safe: never read
  // localStorage during render — initialise to the default, then hydrate from
  // localStorage on mount, and persist on every change.
  const [mobileCalView, setMobileCalView] = useState<"agenda" | "day">("agenda");
  useEffect(() => {
    const saved = window.localStorage.getItem("calendar_mobile_view");
    if (saved === "agenda" || saved === "day") setMobileCalView(saved);
  }, []);
  const setMobileView = (v: "agenda" | "day") => {
    setMobileCalView(v);
    window.localStorage.setItem("calendar_mobile_view", v);
  };

  // Navigate to a booking detail — the right mobile affordance (the desktop
  // grid keeps its popover; mobile Agenda/Day rows push to the detail page).
  const openBooking = (b: Booking) => router.push(`/manager/bookings/${b.id}`);

  // Extend dialog
  const [extendDialog, setExtendDialog] = useState<{
    bookingId: string; guest: string; roomName: string; roomPrice: number;
    checkIn: string; checkOut: string; nights: number; days: number;
  } | null>(null);
  const [paymentOption, setPaymentOption] = useState<"payment-link" | "paid-in-person" | "courtesy">("paid-in-person");
  const [extendLoading, setExtendLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  async function reloadBlocks() {
    try {
      const res = await fetch("/api/ical/blocks");
      const data = await res.json();
      setBlocks(Array.isArray(data) ? data : []);
    } catch {
      // Soft-fail — the calendar still works without OTA overlay.
    }
  }

  async function handleSyncNow() {
    setSyncing(true);
    try {
      const res = await fetch("/api/ical/import");
      const data = await res.json();
      if (res.ok) {
        toast.success(`Synced ${data.synced ?? 0} OTA feeds`);
        await reloadBlocks();
      } else {
        toast.error(data.error ?? t("calendar.toastSyncFailed"));
      }
    } catch {
      toast.error(t("calendar.toastSyncFailed"));
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/rooms?all=true").then((r) => r.json()),
      // API caps server-side; ask for the max so the calendar grid sees every active booking.
      fetch("/api/bookings-list?limit=100").then((r) => r.json()),
      fetch("/api/ical/blocks").then((r) => r.json()),
    ]).then(([r, b, bl]) => {
      setRooms(Array.isArray(r) ? r : []);
      // /api/bookings-list returns { data, total, page, limit } — fall back to bare-array
      // for safety in case the shape is reverted.
      setBookings(Array.isArray(b?.data) ? b.data : Array.isArray(b) ? b : []);
      setBlocks(Array.isArray(bl) ? bl : []);
    }).finally(() => setLoading(false));
  }, [scope]);

  const days = getWeekDays(weekStart);
  const todayStr = localISODate(new Date());
  const monthGrid = getMonthGrid(monthYear.year, monthYear.month);

  // Data is server-filtered via scope cookie — use raw fetched arrays directly.
  const displayedRooms = rooms;
  const displayedBookings = bookings;
  const displayedBlocks = blocks;

  function openExtendDialog(bookingId: string, guest: string, roomId: string, checkIn: string, checkOut: string, nights: number, daysDelta: number) {
    const room = rooms.find((r) => r.id === roomId);
    setExtendDialog({ bookingId, guest, roomName: room?.name || "Room", roomPrice: room?.price || 0, checkIn, checkOut, nights, days: daysDelta });
    setPaymentOption(daysDelta < 0 ? "courtesy" : "paid-in-person");
  }

  async function confirmExtend() {
    if (!extendDialog) return;
    setExtendLoading(true);
    const newDate = new Date(extendDialog.checkOut);
    newDate.setDate(newDate.getDate() + extendDialog.days);
    const newCheckOut = localISODate(newDate);
    setBookings((prev) => prev.map((b) => b.id === extendDialog.bookingId ? { ...b, check_out: newCheckOut } : b));
    try {
      const res = await fetch("/api/bookings/status", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: extendDialog.bookingId, check_out: newCheckOut }) });
      if (!res.ok) throw new Error();
      const action = extendDialog.days > 0 ? t("calendar.extend") : t("calendar.shorten");
      const n = Math.abs(extendDialog.days);
      const unit = n === 1 ? t("calendar.night") : t("calendar.nights");
      const payLabel =
        extendDialog.days > 0
          ? paymentOption === "courtesy"
            ? ` (${t("calendar.courtesy")})`
            : paymentOption === "payment-link"
              ? ` — ${t("calendar.paymentLinkSent")}`
              : ` — ${t("calendar.paidInPerson")}`
          : "";
      toast.success(`${action} ${n} ${unit}${payLabel}`);
    } catch {
      setBookings((prev) => prev.map((b) => b.id === extendDialog.bookingId ? { ...b, check_out: extendDialog.checkOut } : b));
      toast.error(t("toast.calendarError"));
    }
    setExtendLoading(false);
    setExtendDialog(null);
  }

  // ── Shared cell styles ──
  const bookedCellClass = "bg-primary/15 text-primary border border-primary/20 hover:bg-primary/25";
  // OTA blocks (Booking.com, Airbnb, etc) — distinct from direct bookings.
  // Diagonal-stripe-ish via muted fill + dashed border so it's clear they're
  // not editable in Bedly (OTA owns the reservation).
  const blockedCellClass = "bg-muted text-muted-foreground border border-dashed border-border cursor-default";
  const emptyCellClass = "bg-muted/30 border border-transparent hover:bg-muted/60";

  const emptyState = (
    <Card>
      <CardContent className="py-12 flex flex-col items-center text-center gap-3">
        <BedDouble size={40} className="text-muted-foreground" />
        <h3 className="font-semibold text-foreground text-sm">{tu("calendar.noRooms")}</h3>
        <p className="text-sm text-muted-foreground">{tu("calendar.noRoomsDesc")}</p>
      </CardContent>
    </Card>
  );

  const legend = (
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      <div className="flex items-center gap-1.5">
        <div className="h-3 w-3 rounded bg-primary/15 border border-primary/20" />
        {t("calendar.booked")}
      </div>
      <div className="flex items-center gap-1.5">
        <div className="h-3 w-3 rounded bg-muted border border-dashed border-border" />
        {t("calendar.otaBlocked")}
      </div>
      <div className="flex items-center gap-1.5">
        <div className="h-3 w-3 rounded bg-muted/30" />
        {t("calendar.available")}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="p-2 lg:p-0 space-y-4">
        <div className="flex items-center justify-between"><Skeleton className="h-6 w-32" /><Skeleton className="h-9 w-40" /></div>
        <Skeleton className="h-8 w-48" />
        <Card><CardContent className="p-4 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="grid grid-cols-[80px_repeat(7,1fr)] sm:grid-cols-[100px_repeat(7,1fr)] gap-1">
              <Skeleton className="h-14 w-full" />
              {Array.from({ length: 7 }).map((_, j) => <Skeleton key={j} className="h-14 w-full rounded-lg" />)}
            </div>
          ))}
        </CardContent></Card>
      </div>
    );
  }

  return (
    <div className="p-2 lg:p-0 space-y-4">
      {/* ══════════════════ MOBILE (<lg): Agenda / Day ══════════════════ */}
      {/* The desktop 7-col grid is too cramped on phones — mobile gets the
          week-scoped Agenda/Day views instead. Week nav drives the same
          `weekStart` the desktop week-grid uses, so prev/next/today move both. */}
      <div className="lg:hidden space-y-4">
        <PageHeader icon={CalendarIcon} title={t("calendar.title")} />
        <div className="flex items-center justify-between gap-3 flex-wrap -mt-4">
          <CalendarNav
            label={`${days[0].toLocaleDateString(dateLocale, { month: "short", day: "numeric" })} – ${days[6].toLocaleDateString(dateLocale, { month: "short", day: "numeric" })}`}
            onPrev={() => { const d = new Date(weekStart); d.setDate(d.getDate() - 7); setWeekStart(d); }}
            onNext={() => { const d = new Date(weekStart); d.setDate(d.getDate() + 7); setWeekStart(d); }}
            onToday={() => setWeekStart(getMonday(new Date()))}
            todayLabel={t("calendar.today")}
          />
          <div className="flex items-center gap-2">
            <Button
              variant={mobileCalView === "agenda" ? "default" : "outline"}
              size="sm"
              onClick={() => setMobileView("agenda")}
            >
              {t("calendar.viewAgenda")}
            </Button>
            <Button
              variant={mobileCalView === "day" ? "default" : "outline"}
              size="sm"
              onClick={() => setMobileView("day")}
            >
              {t("calendar.viewDay")}
            </Button>
          </div>
        </div>

        {displayedRooms.length === 0 ? emptyState : mobileCalView === "agenda" ? (
          <AgendaView days={days} bookings={displayedBookings} rooms={displayedRooms} onOpenBooking={openBooking} locale={locale} />
        ) : (
          // key by the week's first day → selected-day state resets into the
          // visible week on prev/next navigation (no stale out-of-week day).
          <DayView key={localISODate(days[0])} days={days} rooms={displayedRooms} bookings={displayedBookings} blocks={displayedBlocks} onOpenBooking={openBooking} locale={locale} />
        )}
        {legend}
      </div>

      {/* ══════════════════ DESKTOP (lg+): week / month grid ══════════════════ */}
      <Tabs defaultValue="week" className="hidden lg:block">
        <PageHeader icon={CalendarIcon} title={t("calendar.title")} />
        <div className="flex items-center justify-end gap-3 flex-wrap -mt-4 mb-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSyncNow}
              disabled={syncing}
              className="flex items-center gap-1.5"
            >
              <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
              {syncing ? "Syncing…" : "Sync now"}
            </Button>
            <TabsList>
              <TabsTrigger value="week">{t("calendar.week")}</TabsTrigger>
              <TabsTrigger value="month">{t("calendar.month")}</TabsTrigger>
            </TabsList>
          </div>
        </div>

        {/* ══════════════════ WEEK VIEW ══════════════════ */}
        <TabsContent value="week" className="space-y-4 mt-2">
          <CalendarNav
            label={`${days[0].toLocaleDateString(dateLocale, { month: "short", day: "numeric" })} – ${days[6].toLocaleDateString(dateLocale, { month: "short", day: "numeric" })}`}
            onPrev={() => { const d = new Date(weekStart); d.setDate(d.getDate() - 7); setWeekStart(d); }}
            onNext={() => { const d = new Date(weekStart); d.setDate(d.getDate() + 7); setWeekStart(d); }}
            onToday={() => setWeekStart(getMonday(new Date()))}
            todayLabel={t("calendar.today")}
          />

          {displayedRooms.length === 0 ? emptyState : (
            <Card>
              <CardContent className="p-2 sm:p-4 overflow-x-auto lg:overflow-x-visible">
                <div className="min-w-[390px] sm:min-w-[600px] lg:min-w-0">
                  {/* Day headers */}
                  <div className="grid grid-cols-[80px_repeat(7,1fr)] sm:grid-cols-[100px_repeat(7,1fr)] gap-1 mb-1">
                    <div />
                    {days.map((d, i) => {
                      const isToday = localISODate(d) === todayStr;
                      return (
                        <div key={i} className={cn("text-center py-2 rounded-xl text-xs font-medium", isToday ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
                          <div>{WEEK_DAYS[i]}</div>
                          <div className="text-base font-bold">{d.getDate()}</div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Room rows */}
                  {displayedRooms.map((room) => (
                    <div key={room.id} className="grid grid-cols-[80px_repeat(7,1fr)] sm:grid-cols-[100px_repeat(7,1fr)] gap-1 mb-1">
                      <div className="flex flex-col justify-center text-xs sm:text-sm font-medium text-card-foreground pr-1 min-w-0">
                        <span className="truncate">{room.name}</span>
                        {isMulti && scope === "all" && room.properties?.id && (
                          <PropertyBadge size="sm" propertyId={room.properties.id} propertyName={room.properties.name ?? undefined} className="mt-0.5" />
                        )}
                      </div>
                      {days.map((d, i) => {
                        const booking = getBookingForCell(room.id, d, displayedBookings);
                        const dateStr = localISODate(d);

                        if (booking) {
                          return (
                            <BookingPopover
                              key={i}
                              guest={booking.guests?.name || "Guest"}
                              checkIn={booking.check_in}
                              checkOut={booking.check_out}
                              nights={booking.nights}
                              bookingId={booking.id}
                              roomId={booking.room_id}
                              onExtend={openExtendDialog}
                              onViewDetails={(id) => router.push(`/manager/bookings/${id}`)}
                              labels={popoverLabels}
                            >
                              <button
                                aria-label={`${booking.guests?.name || "Guest"}, ${booking.check_in} to ${booking.check_out}`}
                                className={cn("rounded-lg h-14 flex items-center justify-center text-xs font-medium cursor-pointer transition-colors", bookedCellClass)}
                              >
                                <span className="truncate px-1">{booking.guests?.name?.split(" ")[0]}</span>
                              </button>
                            </BookingPopover>
                          );
                        }

                        const block = getBlockForCell(room.id, d, displayedBlocks);
                        if (block) {
                          return (
                            <div
                              key={i}
                              role="img"
                              aria-label={`${channelLabel(block.channel)} reservation, ${block.check_in} to ${block.check_out}`}
                              title={`${channelLabel(block.channel)} — ${block.check_in} → ${block.check_out}`}
                              className={cn("rounded-lg h-14 flex items-center justify-center text-xs font-medium transition-colors", blockedCellClass)}
                            >
                              <span className="truncate px-1">{channelLabel(block.channel)}</span>
                            </div>
                          );
                        }

                        return (
                          <button key={i} onClick={() => router.push(`/manager/bookings/new?checkIn=${dateStr}`)}
                            aria-label={`Available, create booking for ${dateStr}`}
                            className={cn("rounded-lg h-14 flex items-center justify-center text-xs font-medium cursor-pointer transition-colors", emptyCellClass)} />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
          {legend}
        </TabsContent>

        {/* ══════════════════ MONTH VIEW ══════════════════ */}
        <TabsContent value="month" className="space-y-4 mt-2">
          <CalendarNav
            label={new Date(monthYear.year, monthYear.month).toLocaleDateString(dateLocale, { month: "long", year: "numeric" })}
            onPrev={() => setMonthYear(({ year, month }) => month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 })}
            onNext={() => setMonthYear(({ year, month }) => month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 })}
            onToday={() => { const now = new Date(); setMonthYear({ year: now.getFullYear(), month: now.getMonth() }); }}
            todayLabel={t("calendar.today")}
          />

          {displayedRooms.length === 0 ? emptyState : (
            <Card>
              <CardContent className="p-2 sm:p-3">
                {/* Day-of-week header — same style as week view */}
                <div className="grid grid-cols-7 mb-1">
                  {WEEK_DAYS.map((d) => (
                    <div key={d} className="text-center text-xs font-medium text-muted-foreground py-2">
                      {d}
                    </div>
                  ))}
                </div>

                {/* Calendar grid */}
                <div className="grid grid-cols-7 gap-1">
                  {monthGrid.map((date, idx) => {
                    if (!date) return <div key={idx} className="min-h-[80px] sm:min-h-[72px] p-1" />;

                    const dateStr = localISODate(date);
                    const isToday = dateStr === todayStr;
                    const isCurrentMonth = date.getMonth() === monthYear.month;
                    const dayBookings = getBookingsForDay(date, displayedBookings);
                    const dayBlocks = getBlocksForDay(date, displayedBlocks);
                    const hasBookings = dayBookings.length > 0;
                    const totalEvents = dayBookings.length + dayBlocks.length;
                    // Show direct bookings first, then OTA blocks. Cap at 2 visible
                    // items, "+N" pill for the rest.
                    const visibleBookings = dayBookings.slice(0, 2);
                    const remainingSlots = Math.max(0, 2 - visibleBookings.length);
                    const visibleBlocks = dayBlocks.slice(0, remainingSlots);
                    const overflow = totalEvents - visibleBookings.length - visibleBlocks.length;

                    return (
                      <div
                        key={idx}
                        className={cn(
                          "min-h-[80px] sm:min-h-[72px] p-1.5 flex flex-col gap-0.5 rounded-lg cursor-pointer transition-colors hover:bg-muted/50",
                          !isCurrentMonth && "opacity-40"
                        )}
                        onClick={() => router.push(`/manager/bookings/new?checkIn=${dateStr}`)}
                      >
                        {/* Day number */}
                        <span
                          aria-label={`${isToday ? "Today, " : ""}${dateStr}, ${hasBookings ? dayBookings.length + " booking" + (dayBookings.length > 1 ? "s" : "") : "available"}`}
                          className={cn(
                            "text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full shrink-0",
                            isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                          )}
                        >
                          {date.getDate()}
                        </span>

                        {/* Booking pills — click opens popover with extend options */}
                        {visibleBookings.map((b, i) => {
                          const nights = Math.round((new Date(b.check_out).getTime() - new Date(b.check_in).getTime()) / 86400000);
                          return (
                            <BookingPopover
                              key={`b-${i}`}
                              guest={b.guests?.name || "Guest"}
                              checkIn={b.check_in}
                              checkOut={b.check_out}
                              nights={nights}
                              bookingId={b.id}
                              roomId={b.room_id}
                              onExtend={openExtendDialog}
                              onViewDetails={(id) => router.push(`/manager/bookings/${id}`)}
                              labels={popoverLabels}
                            >
                              <button
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`${b.guests?.name || "Guest"}, ${b.check_in} to ${b.check_out}`}
                                className={cn("w-full rounded px-1 py-0.5 text-xs font-medium truncate leading-tight transition-colors", bookedCellClass)}
                              >
                                {b.guests?.name?.split(" ")[0] || "Guest"}
                              </button>
                            </BookingPopover>
                          );
                        })}
                        {/* OTA blocks — non-clickable, gray pill with channel label */}
                        {visibleBlocks.map((b, i) => (
                          <div
                            key={`bl-${i}`}
                            onClick={(e) => e.stopPropagation()}
                            role="img"
                            aria-label={`${channelLabel(b.channel)} reservation, ${b.check_in} to ${b.check_out}`}
                            title={`${channelLabel(b.channel)} — ${b.check_in} → ${b.check_out}`}
                            className={cn("w-full rounded px-1 py-0.5 text-xs font-medium truncate leading-tight", blockedCellClass)}
                          >
                            {channelLabel(b.channel)}
                          </div>
                        ))}
                        {overflow > 0 && (
                          <span className="text-xs text-muted-foreground">+{overflow}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
          {legend}
        </TabsContent>
      </Tabs>

      {/* ── Extend/Shorten Confirmation Dialog ── */}
      <ResponsiveDialog open={!!extendDialog} onOpenChange={(open) => { if (!open) setExtendDialog(null); }}>
        <ResponsiveDialogContent className="max-w-sm">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{extendDialog && extendDialog.days > 0 ? t("calendar.extend") : t("calendar.shorten")}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          {extendDialog && (() => {
            const newDate = new Date(extendDialog.checkOut);
            newDate.setDate(newDate.getDate() + extendDialog.days);
            const newCheckOut = localISODate(newDate);
            const newNights = extendDialog.nights + extendDialog.days;
            const isExtending = extendDialog.days > 0;
            const extraCost = Math.abs(extendDialog.days) * extendDialog.roomPrice;
            return (
              <div className="space-y-4">
                <div className="rounded-lg bg-muted/50 p-3 space-y-2 text-sm">
                  <div className="font-medium text-foreground">{extendDialog.guest}</div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>{t("calendar.current")}</span><span>{fmtD(extendDialog.checkIn)} → {fmtD(extendDialog.checkOut)} ({extendDialog.nights}n)</span>
                  </div>
                  <div className="flex items-center justify-between font-medium text-foreground">
                    <span>{t("calendar.new")}</span><span>{fmtD(extendDialog.checkIn)} → {fmtD(newCheckOut)} ({newNights}n)</span>
                  </div>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm text-muted-foreground">{isExtending ? t("calendar.extraCost") : t("calendar.refundAmount")}</span>
                  <span className="text-lg font-bold text-foreground">€{extraCost}</span>
                </div>
                <Separator />
                {isExtending && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("calendar.payment")}</p>
                    {[
                      { value: "payment-link" as const, label: t("calendar.sendPaymentLink"), desc: t("calendar.guestPaysOnline"), icon: CreditCard, disabled: true },
                      { value: "paid-in-person" as const, label: t("calendar.paidInPerson"), desc: t("calendar.paidInPersonDesc"), icon: Banknote, disabled: false },
                      { value: "courtesy" as const, label: t("calendar.courtesyFree"), desc: t("calendar.courtesyDesc"), icon: Gift, disabled: false },
                    ].map((opt) => (
                      <button key={opt.value} disabled={opt.disabled} onClick={() => setPaymentOption(opt.value)}
                        className={cn("w-full flex items-center gap-3 rounded-xl border-2 p-3 text-left transition-all",
                          paymentOption === opt.value ? "border-primary bg-primary/5" : "border-border hover:border-primary/30",
                          opt.disabled && "opacity-50 cursor-not-allowed")}>
                        <opt.icon size={18} className="text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-foreground">{opt.label}{opt.disabled && <Badge variant="secondary" className="ml-2 text-xs">{t("calendar.soon")}</Badge>}</div>
                          <div className="text-xs text-muted-foreground">{opt.desc}</div>
                        </div>
                        {paymentOption === opt.value && !opt.disabled && (
                          <div className="h-5 w-5 rounded-full bg-primary flex items-center justify-center shrink-0">
                            <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2.5 6l2.5 2.5 4.5-4.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                <ResponsiveDialogFooter className="gap-2">
                  <Button variant="outline" onClick={() => setExtendDialog(null)}>{t("common.cancel")}</Button>
                  <Button onClick={confirmExtend} disabled={extendLoading}>{extendLoading ? "..." : isExtending ? t("calendar.confirmExtension") : t("calendar.confirmChange")}</Button>
                </ResponsiveDialogFooter>
              </div>
            );
          })()}
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
