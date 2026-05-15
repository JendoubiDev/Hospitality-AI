"use client";

import { useState, useEffect, useMemo } from "react";
import { usePlan } from "@/lib/plans/context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { BedDouble, Plus, LayoutGrid, List, Search, ArrowUpDown } from "lucide-react";
import { PageHeader } from "@/components/manager/PageHeader";
import { PhotoCarousel } from "@/components/manager/PhotoCarousel";
import Image from "next/image";
import { getAmenityIcon } from "@/lib/amenities";
import { cn } from "@/lib/utils";
import { analytics } from "@/lib/analytics/events";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";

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
};

type SortKey = "name" | "price" | "type";
type SortDir = "asc" | "desc";

const ITEMS_PER_PAGE = 9;

export default function RoomsPage() {
  const { t } = useI18n();
  const { canAdd, has } = usePlan();
  const isMulti = has("multi_property");
  const router = useRouter();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  // View & filters
  const [view, setView] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [propertyFilter, setPropertyFilter] = useState<string>("all");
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

  useEffect(() => { fetchRooms(); }, []);

  // Get unique room types for filter
  const roomTypes = useMemo(() => {
    const types = new Set(rooms.map((r) => r.type));
    return Array.from(types).sort();
  }, [rooms]);

  // Unique properties present in the result set, for the property filter
  // dropdown. Drops to an empty list when the host runs single-property,
  // so the dropdown self-hides.
  const propertyOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rooms) {
      if (r.properties?.id && r.properties.name) {
        map.set(r.properties.id, r.properties.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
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
    if (propertyFilter !== "all") {
      result = result.filter((r) => r.property_id === propertyFilter);
    }

    result.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = a.name.localeCompare(b.name);
      else if (sortKey === "price") cmp = a.price - b.price;
      else if (sortKey === "type") cmp = a.type.localeCompare(b.type);
      return sortDir === "asc" ? cmp : -cmp;
    });

    return result;
  }, [rooms, search, typeFilter, statusFilter, propertyFilter, sortKey, sortDir]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Reset page when filters change
  useEffect(() => {
    requestAnimationFrame(() => setCurrentPage(1));
  }, [search, typeFilter, statusFilter, propertyFilter]);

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
        title={t("rooms.title")}
        trailing={<Badge variant="secondary">{rooms.length}</Badge>}
      />
      <div className="flex items-center justify-end gap-2 -mt-4 mb-4">
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex border border-border rounded-lg overflow-hidden">
            <Button variant="ghost" size="icon" className={cn("h-8 w-8 rounded-none", view === "grid" && "bg-muted")} onClick={() => setView("grid")}>
              <LayoutGrid size={14} />
            </Button>
            <Button variant="ghost" size="icon" className={cn("h-8 w-8 rounded-none", view === "list" && "bg-muted")} onClick={() => setView("list")}>
              <List size={14} />
            </Button>
          </div>
          <Button size="sm" onClick={() => setDialogOpen(true)} disabled={!canAdd(rooms.length)}>
            <Plus size={16} /> {t("rooms.addRoom")}
          </Button>
        </div>
      </div>

      {/* Filters — single row on all screens */}
      {rooms.length > 0 && (
        <div className="flex gap-2 items-center">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("rooms.search")} className="pl-9" aria-label="Search rooms" />
          </div>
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
          {isMulti && propertyOptions.length > 1 && (
            <Select value={propertyFilter} onValueChange={setPropertyFilter}>
              <SelectTrigger className="w-32 sm:w-44 shrink-0">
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
            <h3 className="font-semibold text-foreground text-sm">{t("rooms.noRooms")}</h3>
            <p className="text-base text-muted-foreground max-w-xs">
              {t("rooms.emptyDesc")}
            </p>
            <Button size="sm" className="mt-2" onClick={() => setDialogOpen(true)}>
              <Plus size={16} /> {t("rooms.addRoom")}
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          {t("rooms.noMatch")}
        </div>
      ) : view === "grid" ? (
        /* ─── GRID VIEW ─── */
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {paginated.map((room) => (
            <Card key={room.id} className={cn("overflow-hidden flex flex-col group", !room.active && "opacity-60")}>
              <Link href={`/manager/rooms/${room.id}`} className="block">
                <PhotoCarousel photos={room.photos || []} alt={room.name} height="h-40" showArrows={false} />
              </Link>
              <CardContent className="flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/manager/rooms/${room.id}`} className="font-semibold text-card-foreground truncate hover:text-primary transition-colors">
                    {room.name}
                  </Link>
                  <div className="flex items-center gap-2 shrink-0">
                    <RoomToggle id={room.id} active={room.active} roomName={room.name} />
                  </div>
                </div>
                {isMulti && room.properties?.name && (
                  <Badge variant="outline" className="mt-1 self-start text-xs font-normal">
                    {room.properties.name}
                  </Badge>
                )}
                <div className="text-sm text-muted-foreground mt-1">
                  {room.type} · {room.size_sqm ? `${room.size_sqm}m²` : "—"} · Max {room.max_guests}
                </div>
                <div className="text-lg font-bold text-primary mt-1">
                  &euro;{room.price}
                  <span className="text-xs font-normal text-muted-foreground">/{t("rooms.night")}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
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
                      {isMulti && room.properties?.name && (
                        <div className="text-xs text-muted-foreground">{room.properties.name}</div>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant="secondary">{room.type}</Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {room.size_sqm ? `${room.size_sqm}m²` : "—"} · Max {room.max_guests}
                    </TableCell>
                    <TableCell>
                      <span className="font-bold text-foreground">€{room.price}</span>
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
            <ResponsiveDialogTitle>{t("rooms.addNewRoom")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{t("rooms.addNewRoomDesc")}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <RoomForm onSuccess={() => { setDialogOpen(false); toast.success(t("rooms.created")); analytics.roomAdded(); if (rooms.length === 0) analytics.firstRoomCreated(); fetchRooms(); }} />
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
