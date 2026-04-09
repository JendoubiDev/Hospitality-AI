"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
import { BookOpen, Plus, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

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
  rooms: { name: string; emoji: string; type: string; photos: string[] } | null;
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

function formatCheckIn(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

export default function BookingsPage() {
  const { t } = useI18n();
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const router = useRouter();

  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/bookings-list")
      .then((r) => r.json())
      .then((data) => setBookings(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleStatusAction(e: React.MouseEvent, bookingId: string, newStatus: BookingStatus, label: string) {
    e.stopPropagation();
    setActionLoading(bookingId);
    // Optimistic update
    setBookings((prev) => prev.map((b) => b.id === bookingId ? { ...b, status: newStatus } : b));
    try {
      const res = await fetch("/api/bookings/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bookingId, status: newStatus }),
      });
      if (!res.ok) throw new Error();
      toast.success(`${label} successful`);
    } catch {
      // Revert
      setBookings((prev) => prev.map((b) => b.id === bookingId ? { ...b, status: b.status } : b));
      toast.error(`${label} failed`);
    }
    setActionLoading(null);
  }

  const renderTable = (rows: BookingRow[]) => {
    if (rows.length === 0) {
      return (
        <div className="py-12 text-center text-muted-foreground text-base">
          {t("bookings.noBookings")}
        </div>
      );
    }

    const totalPages = Math.ceil(rows.length / ITEMS_PER_PAGE);
    const paginatedRows = rows.slice(
      (currentPage - 1) * ITEMS_PER_PAGE,
      currentPage * ITEMS_PER_PAGE
    );
    const todayStr = new Date().toISOString().split("T")[0];

    return (
      <>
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
              (new Date(b.check_out).getTime() -
                new Date(b.check_in).getTime()) /
                86400000
            );
            const checkInDate = new Date(b.check_in);
            const isToday = b.check_in === todayStr;
            const isPast = checkInDate < new Date();

            return (
              <TableRow
                key={b.id}
                className={cn(
                  "cursor-pointer hover:bg-primary/5",
                  i % 2 === 1 && "bg-muted/30"
                )}
                onClick={() => router.push(`/manager/bookings/${b.id}`)}
              >
                {/* Date prominent */}
                <TableCell className={cn(
                  "text-center",
                  isToday && "text-primary",
                  isPast && b.status !== "checked-in" && "text-muted-foreground"
                )}>
                  <div className="text-lg font-bold leading-none">{checkInDate.getDate()}</div>
                  <div className="text-xs uppercase">{checkInDate.toLocaleDateString("en", { month: "short" })}</div>
                </TableCell>

                {/* Separator */}
                <TableCell className="p-0">
                  <div className={cn("w-px h-10", isToday ? "bg-primary" : "bg-border")} />
                </TableCell>

                {/* Guest + Room */}
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                      {getInitials(b.guests?.name)}
                    </div>
                    <div>
                      <div className="font-medium text-foreground">{b.guests?.name || "Guest"}</div>
                      <div className="text-sm text-muted-foreground">
                        {b.rooms?.name} &middot; {nights} night{nights !== 1 ? "s" : ""}
                      </div>
                    </div>
                  </div>
                </TableCell>

                {/* Channel */}
                <TableCell className="hidden lg:table-cell">
                  <Badge variant="secondary" className="capitalize">
                    {b.channel}
                  </Badge>
                </TableCell>

                {/* Amount */}
                <TableCell className="text-right font-bold">
                  &euro;{Number(b.total)}
                </TableCell>

                {/* Status */}
                <TableCell className="text-right">
                  <StatusBadge status={b.status} />
                </TableCell>

                {/* Actions */}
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

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-4 border-t border-border">
          <p className="text-sm text-muted-foreground">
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
                <PaginationItem key={page}>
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
    <div className="p-4 lg:p-0 space-y-6">
      <Tabs defaultValue="all" onValueChange={() => setCurrentPage(1)}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BookOpen size={20} className="text-primary" />
            <h2 className="text-lg font-semibold text-foreground">{t("bookings.title")}</h2>
            <Badge variant="secondary" className="ml-1">
              {bookings.length}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const rows = bookings.map((b) => [
                  b.booking_ref, b.guests?.name || "", b.rooms?.name || "",
                  b.check_in, b.check_out, b.status, b.total, b.channel,
                ]);
                const csv = ["Ref,Guest,Room,Check-in,Check-out,Status,Total,Channel", ...rows.map((r) => r.map((v) => `"${v}"`).join(","))].join("\n");
                const blob = new Blob([csv], { type: "text/csv" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `bookings-${new Date().toISOString().split("T")[0]}.csv`;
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

        <TabsList>
          {filters.map((f) => (
            <TabsTrigger key={f.value} value={f.value}>
              {t(f.labelKey as Parameters<typeof t>[0])}
            </TabsTrigger>
          ))}
        </TabsList>

        {loading ? (
          <Card className="mt-4">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Skeleton className="h-4 w-8" />
                    </TableHead>
                    <TableHead>
                      <Skeleton className="h-4 w-16" />
                    </TableHead>
                    <TableHead>
                      <Skeleton className="h-4 w-16" />
                    </TableHead>
                    <TableHead className="hidden lg:table-cell">
                      <Skeleton className="h-4 w-16" />
                    </TableHead>
                    <TableHead className="text-right">
                      <Skeleton className="h-4 w-12 ml-auto" />
                    </TableHead>
                    <TableHead className="text-right">
                      <Skeleton className="h-4 w-16 ml-auto" />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <Skeleton className="h-8 w-8 rounded-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-32 mb-1" />
                        <Skeleton className="h-3 w-24" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-16" />
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Skeleton className="h-4 w-12 ml-auto" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Skeleton className="h-5 w-20 rounded-full ml-auto" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ) : (
          filters.map((f) => (
            <TabsContent key={f.value} value={f.value}>
              <Card>
                <CardContent className="p-0">
                  {renderTable(
                    f.value === "all"
                      ? bookings
                      : bookings.filter((b) => b.status === f.value)
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          ))
        )}
      </Tabs>
    </div>
  );
}
