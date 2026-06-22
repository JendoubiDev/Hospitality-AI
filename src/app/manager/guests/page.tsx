"use client";

import { useState, useEffect, useMemo } from "react";
import { analytics } from "@/lib/analytics/events";
import { localISODate } from "@/lib/utils/local-date";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { Users, AlertCircle, Download } from "lucide-react";
import { PageHeader } from "@/components/manager/PageHeader";
import { ListPageToolbar } from "@/components/manager/ListPageToolbar";
import { ResponsiveList } from "@/components/manager/ResponsiveList";
import { cn } from "@/lib/utils";
import type { Guest } from "@/lib/supabase/types";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import { useScope } from "@/lib/scope/context";
import { PropertyBadge } from "@/components/ui/property-badge";

type GuestRow = Guest & { property_names?: string[]; primary_property_id?: string | null };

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
  const { scope } = useScope();
  const isMulti = has("multi_property");
  const [guests, setGuests] = useState<GuestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchGuests = () => {
    setError(null);
    // /api/guests returns { data, total, page, limit } — request the max
    // limit so the existing client-side pagination/search still has the
    // full visible set to work with. Pass ?property_id= explicitly so scope
    // switches take effect immediately without waiting for cookie propagation.
    const propertyParam = scope !== "all" && scope ? `&property_id=${encodeURIComponent(scope)}` : "";
    fetch(`/api/guests?limit=100${propertyParam}`)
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

  // Re-fetch when the active property scope changes (PropertySwitcher).
  useEffect(() => { requestAnimationFrame(() => fetchGuests()); }, [scope]);

  const filtered = useMemo(() => {
    if (!search.trim()) return guests;
    const q = search.toLowerCase();
    return guests.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q)
    );
  }, [guests, search]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Reset page when search changes
  useEffect(() => {
    requestAnimationFrame(() => setCurrentPage(1));
  }, [search]);

  return (
    <div className="p-2 lg:p-0 space-y-6">
      <PageHeader
        icon={Users}
        title={t("guests.title")}
        trailing={<Badge variant="secondary">{guests.length}</Badge>}
      />
      <ListPageToolbar
        search={{
          value: search,
          onChange: setSearch,
          placeholder: t("guests.search"),
          ariaLabel: t("guests.searchAria"),
        }}
        action={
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
        }
      />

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
            <ResponsiveList<GuestRow>
              items={paginated}
              rowKey={(g) => g.id}
              columns={[
                {
                  key: "guest",
                  header: t("guests.colGuest"),
                  cell: (guest) => (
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
                        {isMulti && guest.primary_property_id && (
                          <PropertyBadge
                            propertyId={guest.primary_property_id}
                            propertyName={guest.property_names?.[0]}
                            size="sm"
                            className="mt-1"
                          />
                        )}
                      </div>
                    </div>
                  ),
                },
                {
                  key: "email",
                  header: t("guests.colEmail"),
                  hideBelow: "md",
                  cell: (guest) => (
                    <span className="text-sm text-muted-foreground">{guest.email}</span>
                  ),
                },
                {
                  key: "phone",
                  header: t("guests.colPhone"),
                  hideBelow: "lg",
                  cell: (guest) => (
                    <span className="text-sm text-muted-foreground">{guest.phone || "—"}</span>
                  ),
                },
                {
                  key: "visits",
                  header: t("guests.colVisits"),
                  cell: (guest) => <Badge variant="secondary">{guest.visits_count}</Badge>,
                  align: "center",
                },
                {
                  key: "lastStay",
                  header: t("guests.colLastStay"),
                  align: "right",
                  cell: (guest) => (
                    <span className="text-sm text-muted-foreground">{formatDate(guest.last_stay)}</span>
                  ),
                },
              ]}
              renderCard={(guest) => (
                <div className="flex items-center gap-3">
                  <div aria-label={"Avatar for " + guest.name} className="h-9 w-9 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                    {getInitials(guest.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium text-foreground truncate">{guest.name}</div>
                      <Badge variant="secondary" className="shrink-0">{guest.visits_count}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground truncate">{guest.email}</div>
                    <div className="text-sm text-muted-foreground">
                      {guest.phone || "—"} · {formatDate(guest.last_stay)}
                    </div>
                    {isMulti && guest.primary_property_id && (
                      <PropertyBadge
                        propertyId={guest.primary_property_id}
                        propertyName={guest.property_names?.[0]}
                        size="sm"
                        className="mt-1"
                      />
                    )}
                  </div>
                </div>
              )}
            />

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
