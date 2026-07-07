"use client";

import { useState, useEffect, useMemo } from "react";
import { usePlan } from "@/lib/plans/context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
} from "@/components/ui/responsive-dialog";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { RoomToggle } from "./room-toggle";
import RoomForm from "./room-form";
import { BedDouble, Plus, LayoutGrid, List, ArrowUpDown } from "lucide-react";
import { PageHeader } from "@/components/manager/PageHeader";
import { ListPageToolbar } from "@/components/manager/ListPageToolbar";
import { PhotoCarousel } from "@/components/manager/PhotoCarousel";
import Image from "next/image";
import { getAmenityIcon } from "@/lib/amenities";
import { cn } from "@/lib/utils";
import { analytics } from "@/lib/analytics/events";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { useScope } from "@/lib/scope/context";
import { PropertyBadge } from "@/components/ui/property-badge";
import { formatMoney } from "@/lib/currency";
import { AddRoomGuard } from "./AddRoomGuard";

type Room = {
  id: string;
  name: string;
  type: string;
  price: number;
  max_guests: number;
  size_sqm: number;
  amenities: string[];
  photos: string[];
  emoji: string;
  active: boolean;
  description: string | null;
  property_id: string;
  // Joined from /api/rooms?all=true so we can label cards with the
  // property name when the host runs multi-property.
  properties?: { id: string; name: string } | null;
  unit_kind?: "room" | "unit";
};

type SortKey = "name" | "price" | "type";
type SortDir = "asc" | "desc";

const ITEMS_PER_PAGE = 9;

export default function RoomsPage() {
  const { t } = useI18n();
  const { tu, term } = useUnitLexicon();
  const { canAdd, has, billingModel } = usePlan();
  const isMulti = has("multi_property");
  const { scope, currencyFor } = useScope();
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  // View & filters
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchRooms = () => {
    fetch("/api/rooms?all=true")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setRooms(data);
          // Auto-switch to list for 7+ rooms
          if (data.length >= 7 && window.innerWidth >= 640) setView("list");
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchRooms(); }, [scope]);

  // Get unique room types for filter
  const roomTypes = useMemo(() => {
    const types = new Set(rooms.map((r) => r.type));
    return Array.from(types).sort();
  }, [rooms]);

  // Filtered + sorted rooms
  const filtered = useMemo(() => {
    let result = rooms;

    if (search) {
      const q = search.toLowerCase();
      result = result.filter((r) => r.name.toLowerCase().includes(q));
    }
    if (typeFilter !== "all") {
      result = result.filter((r) => r.type === typeFilter);
    }
    if (statusFilter !== "all") {
      result = result.filter((r) => statusFilter === "active" ? r.active : !r.active);
    }

    result.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = a.name.localeCompare(b.name);
      else if (sortKey === "price") cmp = a.price - b.price;
      else if (sortKey === "type") cmp = a.type.localeCompare(b.type);
      return sortDir === "asc" ? cmp : -cmp;
    });

    return result;
  }, [rooms, search, typeFilter, statusFilter, sortKey, sortDir]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Reset page when filters change
  useEffect(() => {
    requestAnimationFrame(() => setCurrentPage(1));
  }, [search, typeFilter, statusFilter]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  return (
    <div className="p-2 lg:p-0 space-y-6">
      {/* Header */}
      <PageHeader
        icon={BedDouble}
        title={tu("rooms.title")}
        trailing={<Badge variant="secondary">{rooms.length}</Badge>}
      />

      {/* Filter / header-actions row */}
      {rooms.length > 0 && (
        <ListPageToolbar
          search={{
            value: search,
            onChange: setSearch,
            placeholder: t("rooms.search"),
            ariaLabel: "Search rooms",
          }}
          filtersLabel={t("common.filters")}
          activeFilterCount={
            (typeFilter !== "all" ? 1 : 0) + (statusFilter !== "all" ? 1 : 0)
          }
          filters={
            <>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-28 sm:w-36 shrink-0">
                  <SelectValue placeholder={t("rooms.filterType")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("rooms.allTypes")}</SelectItem>
                  {roomTypes.map((type) => (<SelectItem key={type} value={type}>{type}</SelectItem>))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-20 sm:w-28 shrink-0">
                  <SelectValue placeholder={t("rooms.filterStatus")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("common.all")}</SelectItem>
                  <SelectItem value="active">{t("common.active")}</SelectItem>
                  <SelectItem value="inactive">{t("rooms.inactive")}</SelectItem>
                </SelectContent>
              </Select>
            </>
          }
          view={{
            value: view,
            onChange: (v) => setView(v as "grid" | "list"),
            options: [
              { value: "grid", icon: <LayoutGrid size={14} />, label: t("rooms.viewGrid") },
              { value: "list", icon: <List size={14} />, label: t("rooms.viewList") },
            ],
          }}
          action={
            <AddRoomGuard billingModel={billingModel} onProceed={() => setDialogOpen(true)}>
              {(go) => (
                <Button size="sm" onClick={go} disabled={!canAdd(rooms.length)}>
                  <Plus size={16} /> {tu("rooms.addRoom")}
                </Button>
              )}
            </AddRoomGuard>
          }
        />
      )}

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}><CardContent className="space-y-3"><Skeleton className="h-40 w-full rounded-lg" /><Skeleton className="h-5 w-32" /><Skeleton className="h-4 w-48" /><Skeleton className="h-4 w-20" /></CardContent></Card>
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <BedDouble size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground text-sm">{tu("rooms.noRooms")}</h3>
            <p className="text-base text-muted-foreground max-w-xs">
              {tu("rooms.emptyDesc")}
            </p>
            <Button variant="outline" size="sm" className="mt-2" onClick={() => setDialogOpen(true)}>
              <Plus size={16} /> {tu("rooms.addRoom")}
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          {tu("rooms.noMatch")}
        </div>
      ) : view === "grid" ? (
        /* ─── GRID VIEW ─── */
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {paginated.map((room) => (
            <Card key={room.id} className={cn("overflow-hidden flex flex-col group", !room.active && "opacity-60")}>
              <Link href={`/manager/rooms/${room.id}`} className="block">
                <PhotoCarousel photos={room.photos || []} alt={room.name} height="h-40" showArrows={false} />
              </Link>
              <CardContent className="flex-1 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/manager/rooms/${room.id}`} className="font-semibold text-card-foreground truncate hover:text-primary transition-colors">
                    {room.name}
                  </Link>
                  <div className="flex items-center gap-2 shrink-0">
                    <RoomToggle id={room.id} active={room.active} roomName={room.name} />
                  </div>
                </div>
                {isMulti && room.properties?.id && (
                  <PropertyBadge propertyId={room.properties.id} propertyName={room.properties.name ?? undefined} />
                )}
                {term === "accommodation" && (
                  <Badge variant="secondary">
                    {room.unit_kind === "unit" ? t("rooms.unitKind.unit") : t("rooms.unitKind.room")}
                  </Badge>
                )}
                <div className="text-sm text-muted-foreground">
                  {room.type} · {room.size_sqm ? `${room.size_sqm}m²` : "—"} · Max {room.max_guests}
                </div>
                <div className="text-lg font-bold text-primary">
                  {formatMoney(room.price, currencyFor(room.property_id))}
                  <span className="text-xs font-normal text-muted-foreground">/{t("rooms.night")}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {room.amenities?.slice(0, 5).map((a: string) => {
                    const Icon = getAmenityIcon(a);
                    return (
                      <Badge key={a} variant="secondary" className="text-sm inline-flex items-center gap-1">
                        {Icon && <Icon size={12} />}
                        {a}
                      </Badge>
                    );
                  })}
                  {room.amenities?.length > 5 && (
                    <Badge variant="secondary" className="text-sm">+{room.amenities.length - 5}</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        /* ─── LIST VIEW ─── */
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12" />
                  <TableHead>
                    <button className="flex items-center gap-1 hover:text-foreground" onClick={() => toggleSort("name")}>
                      {t("rooms.colName")} <ArrowUpDown size={12} className={sortKey === "name" ? "text-primary" : ""} />
                    </button>
                  </TableHead>
                  <TableHead className="hidden sm:table-cell">
                    <button className="flex items-center gap-1 hover:text-foreground" onClick={() => toggleSort("type")}>
                      {t("rooms.colType")} <ArrowUpDown size={12} className={sortKey === "type" ? "text-primary" : ""} />
                    </button>
                  </TableHead>
                  <TableHead className="hidden md:table-cell">{t("rooms.size")}</TableHead>
                  <TableHead>
                    <button className="flex items-center gap-1 hover:text-foreground" onClick={() => toggleSort("price")}>
                      {t("rooms.colPrice")} <ArrowUpDown size={12} className={sortKey === "price" ? "text-primary" : ""} />
                    </button>
                  </TableHead>
                  <TableHead className="text-center">{t("common.status")}</TableHead>
                  <TableHead className="text-right hidden lg:table-cell">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((room) => (
                  <TableRow
                    key={room.id}
                    className={cn("cursor-pointer hover:bg-primary/5", !room.active && "opacity-60")}
                    onClick={() => router.push(`/manager/rooms/${room.id}`)}
                  >
                    <TableCell>
                      {room.photos?.[0] ? (
                        <div className="h-10 w-10 rounded-lg overflow-hidden shrink-0">
                          <Image src={room.photos[0]} alt={room.name} width={40} height={40} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                          <BedDouble size={16} className="text-muted-foreground" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{room.name}</div>
                      <div className="text-sm text-muted-foreground sm:hidden">{room.type}</div>
                      {isMulti && room.properties?.id && (
                        <PropertyBadge propertyId={room.properties.id} propertyName={room.properties.name ?? undefined} className="mt-0.5" />
                      )}
                      {term === "accommodation" && (
                        <Badge variant="secondary" className="mt-0.5">
                          {room.unit_kind === "unit" ? t("rooms.unitKind.unit") : t("rooms.unitKind.room")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant="secondary">{room.type}</Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {room.size_sqm ? `${room.size_sqm}m²` : "—"} · Max {room.max_guests}
                    </TableCell>
                    <TableCell>
                      <span className="font-bold text-foreground">{formatMoney(room.price, currencyFor(room.property_id))}</span>
                      <span className="text-xs text-muted-foreground">/{t("rooms.night")}</span>
                    </TableCell>
                    <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                      <RoomToggle id={room.id} active={room.active} roomName={room.name} />
                    </TableCell>
                    <TableCell className="text-right hidden lg:table-cell" onClick={(e) => e.stopPropagation()}>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/manager/rooms/${room.id}`}>{t("rooms.edit")}</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;
            {Math.min(currentPage * ITEMS_PER_PAGE, filtered.length)} of{" "}
            {filtered.length}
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

      {/* Add Room Dialog */}
      <ResponsiveDialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <ResponsiveDialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{tu("rooms.addNewRoom")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{tu("rooms.addNewRoomDesc")}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <RoomForm onSuccess={() => { setDialogOpen(false); toast.success(tu("rooms.created")); analytics.roomAdded(); if (rooms.length === 0) analytics.firstRoomCreated(); fetchRooms(); }} />
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
