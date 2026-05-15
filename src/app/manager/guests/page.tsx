"use client";

import { useState, useEffect, useMemo } from "react";
import { analytics } from "@/lib/analytics/events";
import { localISODate } from "@/lib/utils/local-date";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Users, Search, AlertCircle, Download } from "lucide-react";
import { PageHeader } from "@/components/manager/PageHeader";
import { cn } from "@/lib/utils";
import type { Guest } from "@/lib/supabase/types";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type GuestRow = Guest & { property_names?: string[] };

const ITEMS_PER_PAGE = 10;

function getInitials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function GuestsPage() {
  const { t } = useI18n();
  const { has } = usePlan();
  const isMulti = has("multi_property");
  const [guests, setGuests] = useState<GuestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [propertyFilter, setPropertyFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchGuests = () => {
    setError(null);
    // /api/guests returns { data, total, page, limit } — request the max
    // limit so the existing client-side pagination/search still has the
    // full visible set to work with. Single-property pilot has few guests;
    // proper server-side pagination is a follow-up when properties scale.
    fetch("/api/guests?limit=100")
      .then((r) => r.json())
      .then((payload) => {
        if (payload && Array.isArray(payload.data)) {
          setGuests(payload.data);
        } else if (Array.isArray(payload)) {
          // Backwards compat: in case the route ever reverts to a bare array.
          setGuests(payload);
        }
      })
      .catch(() => setError("Failed to load"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    requestAnimationFrame(() => fetchGuests());
  }, []);

  // Unique property names across all loaded guests, sorted, for the
  // multi-property filter dropdown. Single-property hosts get an empty
  // list and the dropdown self-hides.
  const propertyOptions = useMemo(() => {
    const names = new Set<string>();
    for (const g of guests) {
      for (const n of g.property_names ?? []) names.add(n);
    }
    return Array.from(names).sort();
  }, [guests]);

  const filtered = useMemo(() => {
    let result = guests;
    if (propertyFilter !== "all") {
      result = result.filter((g) => g.property_names?.includes(propertyFilter));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.email.toLowerCase().includes(q)
      );
    }
    return result;
  }, [guests, search, propertyFilter]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Reset page when filters change
  useEffect(() => {
    requestAnimationFrame(() => setCurrentPage(1));
  }, [search, propertyFilter]);

  return (
    <div className="p-2 lg:p-0 space-y-6">
      <PageHeader
        icon={Users}
        title={t("guests.title")}
        trailing={<Badge variant="secondary">{guests.length}</Badge>}
      />
      <div className="flex justify-end -mt-4 mb-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const rows = guests.map((g) => [g.name, g.email, g.phone || "", g.language, g.visits_count, g.last_stay || ""]);
            const csv = ["Name,Email,Phone,Language,Visits,Last Stay", ...rows.map((r) => r.map((v) => `"${v}"`).join(","))].join("\n");
            const blob = new Blob([csv], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `guests-${localISODate(new Date())}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            analytics.csvExported("guests");
          }}
          disabled={guests.length === 0}
        >
          <Download size={16} className="mr-1" /> {t("bookings.export")}
        </Button>
      </div>

      {/* Search + multi-property filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative max-w-sm flex-1 min-w-[220px]">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            placeholder={t("guests.search")}
            className="pl-9"
            aria-label={t("guests.searchAria")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {isMulti && propertyOptions.length > 1 && (
          <Select value={propertyFilter} onValueChange={setPropertyFilter}>
            <SelectTrigger className="h-9 w-32 sm:w-44 text-sm">
              <SelectValue placeholder={t("rooms.filterProperty")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("rooms.allProperties")}</SelectItem>
              {propertyOptions.map((name) => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle size={16} />
          <div>
            <AlertTitle>{t("alert.error")}</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </div>
        </Alert>
      ) : loading ? (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead><Skeleton className="h-4 w-16" /></TableHead>
                  <TableHead className="hidden md:table-cell"><Skeleton className="h-4 w-16" /></TableHead>
                  <TableHead className="hidden lg:table-cell"><Skeleton className="h-4 w-16" /></TableHead>
                  <TableHead className="text-center"><Skeleton className="h-4 w-12 mx-auto" /></TableHead>
                  <TableHead className="text-right"><Skeleton className="h-4 w-16 ml-auto" /></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-9 w-9 rounded-full" />
                        <div className="space-y-1">
                          <Skeleton className="h-4 w-28" />
                          <Skeleton className="h-3 w-36 md:hidden" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell"><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="h-5 w-8 mx-auto rounded-full" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <Users size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground text-sm">
              {search ? t("guests.noneFound") : t("guests.noneYet")}
            </h3>
            <p className="text-base text-muted-foreground max-w-xs">
              {search ? t("guests.noneFoundDesc") : t("guests.noneYetDesc")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("guests.colGuest")}</TableHead>
                  <TableHead className="hidden md:table-cell">{t("guests.colEmail")}</TableHead>
                  <TableHead className="hidden lg:table-cell">{t("guests.colPhone")}</TableHead>
                  <TableHead className="text-center">{t("guests.colVisits")}</TableHead>
                  <TableHead className="text-right">{t("guests.colLastStay")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((guest, i) => (
                  <TableRow
                    key={guest.id}
                    className={cn(i % 2 === 1 && "bg-muted/30", "hover:bg-primary/5")}
                  >
                    {/* Guest name + avatar */}
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div aria-label={"Avatar for " + guest.name} className="h-9 w-9 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                          {getInitials(guest.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-foreground">
                            {guest.name}
                          </div>
                          <div className="text-sm text-muted-foreground md:hidden">
                            {guest.email}
                          </div>
                          {isMulti && guest.property_names && guest.property_names.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {guest.property_names.map((n) => (
                                <Badge key={n} variant="outline" className="text-xs font-normal">{n}</Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    {/* Email */}
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {guest.email}
                    </TableCell>

                    {/* Phone */}
                    <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                      {guest.phone || "—"}
                    </TableCell>

                    {/* Visits */}
                    <TableCell className="text-center">
                      <Badge variant="secondary">{guest.visits_count}</Badge>
                    </TableCell>

                    {/* Last Stay */}
                    <TableCell className="text-right text-sm text-muted-foreground">
                      {formatDate(guest.last_stay)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-4 border-t border-border">
                <p className="text-sm text-muted-foreground">
                  Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;
                  {Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)} of{" "}
                  {filtered.length}
                </p>
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        onClick={() =>
                          setCurrentPage((p) => Math.max(1, p - 1))
                        }
                        className={cn(
                          "cursor-pointer",
                          currentPage === 1 &&
                            "pointer-events-none opacity-50"
                        )}
                      />
                    </PaginationItem>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                      (page) => (
                        <PaginationItem key={page}>
                          <PaginationLink
                            isActive={page === currentPage}
                            onClick={() => setCurrentPage(page)}
                            className="cursor-pointer"
                          >
                            {page}
                          </PaginationLink>
                        </PaginationItem>
                      )
                    )}
                    <PaginationItem>
                      <PaginationNext
                        onClick={() =>
                          setCurrentPage((p) =>
                            Math.min(totalPages, p + 1)
                          )
                        }
                        className={cn(
                          "cursor-pointer",
                          currentPage === totalPages &&
                            "pointer-events-none opacity-50"
                        )}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
