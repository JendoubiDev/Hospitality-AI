"use client";

import { useState, useEffect } from "react";
import { localISODate } from "@/lib/utils/local-date";
import { useRouter } from "next/navigation";
import { analytics } from "@/lib/analytics/events";
import { useUndo } from "@/lib/undo/context";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import StatusBadge from "@/components/manager/StatusBadge";
import { PageHeader } from "@/components/manager/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import type { BookingStatus } from "@/lib/supabase/types";
import { BookOpen, Plus, Download, List, CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ITEMS_PER_PAGE = 10;

const STATUS_TRANSITIONS: Partial<Record<BookingStatus, { next: BookingStatus; labelKey: string }>> = {
  pending: { next: "confirmed", labelKey: "bookings.confirm" },
  confirmed: { next: "checked-in", labelKey: "bookings.checkIn" },
  "checked-in": { next: "checked-out", labelKey: "bookings.checkOut" },
};

type BookingRow = {
  id: string;
  booking_ref: string;
  room_id: string;
  check_in: string;
  check_out: string;
  status: BookingStatus;
  total: number;
  channel: string;
  adults?: number;
  children?: number;
  rooms:
    | {
        name: string;
        emoji: string;
        type: string;
        photos: string[];
        property_id?: string;
        properties?: { id: string; name: string } | null;
      }
    | null;
  guests: { name: string; email: string; phone: string } | null;
};

const filters: { labelKey: string; value: BookingStatus | "all" }[] = [
  { labelKey: "filter.all", value: "all" },
  { labelKey: "filter.confirmed", value: "confirmed" },
  { labelKey: "filter.checkedIn", value: "checked-in" },
  { labelKey: "filter.checkedOut", value: "checked-out" },
  { labelKey: "filter.pending", value: "pending" },
  { labelKey: "filter.cancelled", value: "cancelled" },
];

function getInitials(name: string | undefined) {
  if (!name) return "G";
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export default function BookingsPage() {
  const { t } = useI18n();
  const { pushUndo } = useUndo();
  const { has } = usePlan();
  const isMulti = has("multi_property");
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [propertyFilter, setPropertyFilter] = useState<string>("all");
  const router = useRouter();

  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "calendar">("list");
  const [rooms, setRooms] = useState<Array<{ id: string; name: string }>>([]);
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    const day = d.getDay();
    d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
    d.setHours(0, 0, 0, 0);
    return d;
  });

  useEffect(() => {
    Promise.all([
      // API caps server-side; ask for the max so client-side pagination has the full list.
      fetch("/api/bookings-list?limit=100").then((r) => r.json()),
      fetch("/api/rooms?all=true").then((r) => r.json()),
    ]).then(([b, r]) => {
      // /api/bookings-list returns { data, total, page, limit } — fall back to bare-array
      // for safety in case the shape is reverted.
      setBookings(Array.isArray(b?.data) ? b.data : Array.isArray(b) ? b : []);
      setRooms(Array.isArray(r) ? r : []);
    }).catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Unique properties present in the loaded bookings — drives the filter
  // dropdown options. Auto-empty for single-property hosts so the dropdown
  // self-hides via the propertyOptions.length > 1 guard at render.
  const propertyOptions = (() => {
    const map = new Map<string, string>();
    for (const b of bookings) {
      const id = b.rooms?.properties?.id;
      const name = b.rooms?.properties?.name;
      if (id && name) map.set(id, name);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  })();

  // Property scope happens before status tabs so e.g. selecting Villa Test +
  // "Pending" still narrows correctly.
  const propertyScopedBookings = propertyFilter === "all"
    ? bookings
    : bookings.filter((b) => b.rooms?.properties?.id === propertyFilter);

  async function handleStatusAction(e: React.MouseEvent, bookingId: string, newStatus: BookingStatus, label: string) {
    e.stopPropagation();
    setActionLoading(bookingId);
    const oldStatus = bookings.find((b) => b.id === bookingId)?.status;
    setBookings((prev) => prev.map((b) => b.id === bookingId ? { ...b, status: newStatus } : b));
    try {
      const res = await fetch("/api/bookings/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bookingId, status: newStatus }),
      });
      if (!res.ok) throw new Error();
      analytics.bookingStatusChanged(label, newStatus);

      if (oldStatus) {
        pushUndo({
          label,
          undo: async () => {
            setBookings((prev) => prev.map((b) => b.id === bookingId ? { ...b, status: oldStatus } : b));
            await fetch("/api/bookings/status", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: bookingId, status: oldStatus }),
            });
          },
        });
      }
    } catch {
      setBookings((prev) => prev.map((b) => b.id === bookingId ? { ...b, status: oldStatus || b.status } : b));
      toast.error(`${label} failed`);
    }
    setActionLoading(null);
  }

  const renderTable = (rows: BookingRow[]) => {
    if (rows.length === 0) {
      return (
        <div className="py-12 flex flex-col items-center text-center gap-3">
          <BookOpen size={40} className="text-muted-foreground" />
          <h3 className="font-semibold text-foreground text-sm">{t("empty.bookingsTitle")}</h3>
          <p className="text-sm text-muted-foreground max-w-xs">{t("empty.bookingsDesc")}</p>
          <Button size="sm" asChild className="mt-2">
            <Link href="/manager/bookings/new">
              <Plus size={14} className="mr-1" /> {t("empty.bookingsAction")}
            </Link>
          </Button>
        </div>
      );
    }

    const totalPages = Math.ceil(rows.length / ITEMS_PER_PAGE);
    const paginatedRows = rows.slice(
      (currentPage - 1) * ITEMS_PER_PAGE,
      currentPage * ITEMS_PER_PAGE
    );
    const todayStr = localISODate(new Date());

    return (
      <>
      {/* Desktop table */}
      <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">{t("common.date")}</TableHead>
              <TableHead className="w-px p-0" />
              <TableHead>{t("common.guest")}</TableHead>
              <TableHead className="hidden lg:table-cell">{t("common.channel")}</TableHead>
              <TableHead className="text-right">{t("common.amount")}</TableHead>
              <TableHead className="text-right">{t("common.status")}</TableHead>
              <TableHead className="hidden lg:table-cell text-right">{t("common.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedRows.map((b, i) => {
              const nights = Math.round(
                (new Date(b.check_out).getTime() - new Date(b.check_in).getTime()) / 86400000
              );
              const checkInDate = new Date(b.check_in);
              const isToday = b.check_in === todayStr;
              const isPast = checkInDate < new Date();

              return (
                <TableRow
                  key={b.id}
                  className={cn("cursor-pointer hover:bg-primary/5", i % 2 === 1 && "bg-muted/30")}
                  onClick={() => router.push(`/manager/bookings/${b.id}`)}
                >
                  <TableCell className={cn(
                    "text-center",
                    isToday && "text-primary",
                    isPast && b.status !== "checked-in" && "text-muted-foreground"
                  )}>
                    <div className="text-lg font-bold leading-none">{checkInDate.getDate()}</div>
                    <div className="text-xs uppercase">{checkInDate.toLocaleDateString("en", { month: "short" })}</div>
                  </TableCell>

                  <TableCell className="p-0">
                    <div className={cn("w-px h-10", isToday ? "bg-primary" : "bg-border")} />
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                        {getInitials(b.guests?.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium text-foreground truncate">{b.guests?.name || "Guest"}</div>
                        <div className="text-sm text-muted-foreground truncate">
                          {b.rooms?.name} &middot; {nights} {nights !== 1 ? t("bookings.nights") : t("bookings.night")}
                          {isMulti && b.rooms?.properties?.name && (
                            <> &middot; <span className="text-foreground">{b.rooms.properties.name}</span></>
                          )}
                        </div>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="hidden lg:table-cell">
                    <Badge variant="secondary" className="capitalize">{b.channel}</Badge>
                  </TableCell>

                  <TableCell className="text-right font-bold">&euro;{Number(b.total)}</TableCell>

                  <TableCell className="text-right">
                    <StatusBadge status={b.status} />
                  </TableCell>

                  <TableCell className="hidden lg:table-cell text-right">
                    {STATUS_TRANSITIONS[b.status] && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={actionLoading === b.id}
                        onClick={(e) => handleStatusAction(e, b.id, STATUS_TRANSITIONS[b.status]!.next, t(STATUS_TRANSITIONS[b.status]!.labelKey as Parameters<typeof t>[0]))}
                      >
                        {actionLoading === b.id ? "..." : t(STATUS_TRANSITIONS[b.status]!.labelKey as Parameters<typeof t>[0])}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile card list */}
      <div className="sm:hidden">
        {paginatedRows.map((b, i) => {
          const nights = Math.round(
            (new Date(b.check_out).getTime() - new Date(b.check_in).getTime()) / 86400000
          );
          const checkInDate = new Date(b.check_in);
          const isToday = b.check_in === todayStr;

          return (
            <div
              key={b.id}
              className={cn("flex items-start gap-4 py-6 px-5 cursor-pointer active:bg-muted/50", i > 0 && "border-t border-border")}
              onClick={() => router.push(`/manager/bookings/${b.id}`)}
            >
              {/* Date */}
              <div className={cn("text-center shrink-0 w-10 pt-0.5", isToday && "text-primary")}>
                <div className="text-lg font-bold leading-none">{checkInDate.getDate()}</div>
                <div className="text-xs uppercase mt-0.5">{checkInDate.toLocaleDateString("en", { month: "short" })}</div>
              </div>

              {/* Guest info */}
              <div className="flex-1 min-w-0">
                <div className="font-medium text-foreground truncate">{b.guests?.name || "Guest"}</div>
                <div className="text-sm text-muted-foreground mt-0.5">
                  {b.rooms?.name} &middot; {nights} {nights !== 1 ? t("bookings.nights") : t("bookings.night")}
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  <StatusBadge status={b.status} />
                  <span className="text-xs text-muted-foreground capitalize">{b.channel}</span>
                </div>
              </div>

              {/* Amount */}
              <div className="text-right shrink-0 pt-0.5">
                <div className="font-bold text-foreground">&euro;{Number(b.total)}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-4 border-t border-border">
          <p className="text-sm text-muted-foreground whitespace-nowrap">
            {t("bookings.showing")} {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, rows.length)} {t("bookings.of")} {rows.length}
          </p>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className={cn("cursor-pointer", currentPage === 1 && "pointer-events-none opacity-50")}
                />
              </PaginationItem>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <PaginationItem key={page} className={totalPages > 5 ? "hidden sm:block" : ""}>
                  <PaginationLink
                    isActive={page === currentPage}
                    onClick={() => setCurrentPage(page)}
                    className="cursor-pointer"
                  >
                    {page}
                  </PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationNext
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className={cn("cursor-pointer", currentPage === totalPages && "pointer-events-none opacity-50")}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
      </>
    );
  };

  return (
    <div className="p-2 lg:p-0 space-y-6">
      <Tabs defaultValue="all" onValueChange={() => setCurrentPage(1)}>
        {/* Header */}
        <PageHeader
          icon={BookOpen}
          title={t("bookings.title")}
          trailing={<Badge variant="secondary">{bookings.length}</Badge>}
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2 -mt-4 mb-4">
          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="hidden sm:flex border border-border rounded-lg overflow-hidden">
              <Button variant="ghost" size="icon" className={cn("h-8 w-8 rounded-none", view === "list" && "bg-muted")} onClick={() => setView("list")}>
                <List size={14} />
              </Button>
              <Button variant="ghost" size="icon" className={cn("h-8 w-8 rounded-none", view === "calendar" && "bg-muted")} onClick={() => setView("calendar")}>
                <CalendarDays size={14} />
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const rows = bookings.map((b) => [
                  b.booking_ref, b.guests?.name || "", b.rooms?.name || "",
                  b.check_in, b.check_out, b.status, b.total, b.channel,
                  // #85 — fall back to defaults for legacy rows without the columns
                  b.adults ?? 2, b.children ?? 0,
                ]);
                const csv = ["Ref,Guest,Room,Check-in,Check-out,Status,Total,Channel,Adults,Children", ...rows.map((r) => r.map((v) => `"${v}"`).join(","))].join("\n");
                const blob = new Blob([csv], { type: "text/csv" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `bookings-${localISODate(new Date())}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              disabled={bookings.length === 0}
            >
              <Download size={16} className="mr-1" /> {t("bookings.export")}
            </Button>
            <Button size="sm" asChild>
              <Link href="/manager/bookings/new">
                <Plus size={16} className="mr-1" /> {t("bookings.new")}
              </Link>
            </Button>
          </div>
        </div>

        {view === "list" ? (
          <>
            {/* Tabs — scrollable on mobile + multi-property filter */}
            <div className="flex items-center gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
              <TabsList className="w-max sm:w-auto">
                {filters.map((f) => (
                  <TabsTrigger key={f.value} value={f.value} className="text-sm">
                    {t(f.labelKey as Parameters<typeof t>[0])}
                  </TabsTrigger>
                ))}
              </TabsList>
              {isMulti && propertyOptions.length > 1 && (
                <Select value={propertyFilter} onValueChange={setPropertyFilter}>
                  <SelectTrigger className="w-32 sm:w-44 ml-auto shrink-0">
                    <SelectValue placeholder={t("rooms.filterProperty")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("rooms.allProperties")}</SelectItem>
                    {propertyOptions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {loading ? (
              <Card className="mt-4">
                <CardContent className="p-0">
                  <div className="divide-y divide-border">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex items-center gap-3 p-4">
                        <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                        <Skeleton className="h-5 w-16" />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : (
              filters.map((f) => (
                <TabsContent key={f.value} value={f.value}>
                  <Card>
                    <CardContent className="p-0">
                      {renderTable(
                        f.value === "all"
                          ? propertyScopedBookings
                          : propertyScopedBookings.filter((b) => b.status === f.value)
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              ))
            )}
          </>
        ) : (
          /* ── Calendar View ── */
          <CalendarView
            bookings={propertyScopedBookings}
            rooms={rooms}
            weekStart={weekStart}
            setWeekStart={setWeekStart}
            router={router}
          />
        )}
      </Tabs>
    </div>
  );
}

// ── Inline Calendar View Component ──
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getWeekDays(startDate: Date) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function CalendarView({
  bookings, rooms, weekStart, setWeekStart, router,
}: {
  bookings: BookingRow[];
  rooms: Array<{ id: string; name: string }>;
  weekStart: Date;
  setWeekStart: (d: Date) => void;
  router: ReturnType<typeof useRouter>;
}) {
  const { t } = useI18n();
  const days = getWeekDays(weekStart);
  const todayStr = localISODate(new Date());

  function getBooking(roomId: string, date: Date) {
    const dateStr = localISODate(date);
    return bookings.find(
      (b) => b.room_id === roomId && b.status !== "cancelled" && dateStr >= b.check_in && dateStr < b.check_out
    );
  }

  return (
    <div className="space-y-4 mt-4">
      {/* Week navigation */}
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() - 7); setWeekStart(d); }}>
          <ChevronLeft size={16} />
        </Button>
        <span className="text-sm font-medium text-foreground min-w-[140px] text-center">
          {days[0].toLocaleDateString("en", { month: "short", day: "numeric" })} – {days[6].toLocaleDateString("en", { month: "short", day: "numeric" })}
        </span>
        <Button variant="outline" size="icon" onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() + 7); setWeekStart(d); }}>
          <ChevronRight size={16} />
        </Button>
      </div>

      <Card>
        <CardContent className="p-2 sm:p-4 overflow-x-auto">
          <div className="min-w-[420px] sm:min-w-[480px]">
            {/* Day headers */}
            <div className="grid grid-cols-[70px_repeat(7,1fr)] sm:grid-cols-[100px_repeat(7,1fr)] gap-1 mb-1">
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
            {rooms.map((room) => (
              <div key={room.id} className="grid grid-cols-[70px_repeat(7,1fr)] sm:grid-cols-[100px_repeat(7,1fr)] gap-1 mb-1">
                <div className="flex items-center text-sm font-medium text-card-foreground pr-2">
                  <span className="truncate">{room.name}</span>
                </div>
                {days.map((d, i) => {
                  const booking = getBooking(room.id, d);
                  const dateStr = localISODate(d);

                  return (
                    <button
                      key={i}
                      onClick={() => booking ? router.push(`/manager/bookings/${booking.id}`) : router.push(`/manager/bookings/new?checkIn=${dateStr}`)}
                      className={cn(
                        "rounded-lg h-14 flex items-center justify-center text-xs font-medium cursor-pointer transition-colors",
                        booking
                          ? "bg-primary/15 text-primary border border-primary/20 hover:bg-primary/25"
                          : "bg-muted/30 border border-transparent hover:bg-muted/60"
                      )}
                    >
                      {booking && <span className="truncate px-1">{booking.guests?.name?.split(" ")[0]}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded bg-primary/15 border border-primary/20" /> {t("bookings.booked")}
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded bg-muted/30" /> {t("bookings.available")}
        </div>
      </div>
    </div>
  );
}
