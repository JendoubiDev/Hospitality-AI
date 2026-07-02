"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useBookingStore } from "../store";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { deriveUnitTerm, getUnitForms, unitParams } from "@/lib/i18n/unit-lexicon";
import type { PropertyType } from "@/lib/supabase/types";
import { type Room } from "../data";
import { localISODate } from "@/lib/utils/local-date";
import { calculateRoomTotal } from "@/lib/pricing/booking-total";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useWidgetData } from "../WidgetDataProvider";
import { formatMoney, type BookingCurrency } from "@/lib/currency";
import { getAmenityIcon } from "@/lib/amenities";
import { CalendarSearch, ArrowLeft, Check, Plus, X, Camera } from "lucide-react";
import { analytics } from "@/lib/analytics/events";
import { useWidgetLocale } from "../use-widget-locale";

const ROOM_IMAGES: Record<string, string> = {
  "Olive Suite": "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=400&q=80&auto=format&fit=crop",
  "Lavender Room": "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=400&q=80&auto=format&fit=crop",
  "Rosemary Loft": "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=400&q=80&auto=format&fit=crop",
};

function formatDate(d: Date | null): string {
  if (!d) return "---";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function mapRoom(r: Record<string, unknown>): Room {
  const num = (v: unknown): number | null => (v == null ? null : Number(v));
  return {
    id: r.id as string,
    name: r.name as string,
    emoji: (r.emoji as string) || "🏠",
    type: r.type as string,
    pricePerNight: Number(r.price),
    maxGuests: r.max_guests as number,
    sizeSqm: r.size_sqm as number,
    amenities: r.amenities as string[],
    description: (r.description as string) || "",
    image: (r.photos as string[])?.[0] || ROOM_IMAGES[(r.name as string)] || undefined,
    baseGuests: num(r.base_guests),
    extraAdultFee: num(r.extra_adult_fee),
    childFee: num(r.child_fee),
    childFreeUnderAge: num(r.child_free_under_age),
    weekendPrice: num(r.weekend_price),
    weekendDays: Array.isArray(r.weekend_days) ? r.weekend_days as number[] : [5, 6],
    unit_kind: r.unit_kind === "unit" ? "unit" : "room",
    bedrooms: num(r.bedrooms),
    bathrooms: num(r.bathrooms),
    ratePeriods: Array.isArray(r.room_rate_periods)
      ? (r.room_rate_periods as Array<Record<string, unknown>>).map((p) => ({
          id: p.id as string,
          start_date: p.start_date as string,
          end_date: p.end_date as string,
          nightly_price: Number(p.nightly_price),
          weekend_price: p.weekend_price != null ? Number(p.weekend_price) : null,
          recurring_yearly: Boolean(p.recurring_yearly),
        }))
      : null,
  };
}

function RoomCard({
  room,
  nights,
  isSelected,
  onToggle,
  multiMode,
  isBestValue,
  partyTotalPerNight,
  partyTotal,
  hasSurcharge,
  tt,
  locale,
  currency,
}: {
  room: Room;
  nights: number;
  isSelected: boolean;
  onToggle: () => void;
  multiMode: boolean;
  isBestValue: boolean;
  /** Per-night total at current adults/children/childrenUnderAgeCount.
   *  When the room has no tier pricing this equals room.pricePerNight. */
  partyTotalPerNight: number;
  /** Same value × nights. */
  partyTotal: number;
  /** True when the per-night total is higher than the base — used to
   *  show the small "from €X base" caption explaining the surcharge. */
  hasSurcharge: boolean;
  tt: (key: Parameters<typeof translate>[0], extra?: Record<string, string | number>) => string;
  locale: Locale;
  currency: BookingCurrency;
}) {

  return (
    <Card
      className={cn(
        "cursor-pointer transition-all border-2",
        isSelected
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/30"
      )}
      onClick={onToggle}
    >
      {/* Room image */}
      {room.image ? (
        <div className="h-36 overflow-hidden rounded-t-xl -mx-px -mt-px relative">
          <Image src={room.image} alt={room.name} fill className="object-cover" sizes="(max-width: 640px) 100vw, 50vw" priority />
          {isBestValue && (
            <div className="absolute top-2 left-2">
              <Badge variant="success">{tt("widget.room.bestValue")}</Badge>
            </div>
          )}
        </div>
      ) : (
        <div className="h-36 rounded-t-xl -mx-px -mt-px bg-muted flex items-center justify-center relative">
          <Camera size={24} className="text-muted-foreground" />
          {isBestValue && (
            <div className="absolute top-2 left-2">
              <Badge variant="success">{tt("widget.room.bestValue")}</Badge>
            </div>
          )}
        </div>
      )}

      <CardContent className={cn("p-4", room.image && "pt-3")}>
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-3">
            <div>
              <div className="font-semibold text-foreground">{room.name}</div>
              <Badge variant="secondary" className="mt-1">
                {/* Unit rows carry the legacy synthetic type "Entire place" —
                    show the localized kind label instead of raw English. */}
                {room.unit_kind === "unit" ? tt("rooms.unitKind.unit") : room.type}
              </Badge>
            </div>
          </div>
          <div className={cn(
            "w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors",
            isSelected ? "bg-primary" : multiMode ? "border-2 border-border" : "opacity-0"
          )}>
            {isSelected && <Check size={14} className="text-primary-foreground" />}
          </div>
        </div>

        <p className="text-base text-muted-foreground mb-3 line-clamp-2">
          {room.description}
        </p>

        <div className="flex items-center gap-3 text-sm text-muted-foreground mb-3">
          {room.unit_kind === "unit" ? (
            <>
              <span>{tt("widget.room.guestsMeta", { n: room.maxGuests })}</span>
              {room.bedrooms != null && room.bedrooms > 0 && (
                <><span>&middot;</span><span>{tt(room.bedrooms === 1 ? "setup.review.bedroomsOne" : "setup.review.bedroomsMany", { n: room.bedrooms })}</span></>
              )}
              {room.bathrooms != null && room.bathrooms > 0 && (
                <><span>&middot;</span><span>{tt(room.bathrooms === 1 ? "setup.review.bathroomsOne" : "setup.review.bathroomsMany", { n: room.bathrooms })}</span></>
              )}
              {room.sizeSqm > 0 && (
                <><span>&middot;</span><span>{room.sizeSqm}m&sup2;</span></>
              )}
            </>
          ) : (
            <>
              <span>{room.sizeSqm}m&sup2;</span>
              <span>&middot;</span>
              <span>Max {room.maxGuests} guests</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 mb-3">
          {room.amenities.map((a) => {
            const Icon = getAmenityIcon(a);
            return (
              <Badge key={a} variant="secondary" className="text-sm inline-flex items-center gap-1">
                {Icon && <Icon size={12} />}
                {a}
              </Badge>
            );
          })}
        </div>

        <Separator className="mb-3" />

        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-lg font-bold text-foreground">
              {formatMoney(partyTotalPerNight, currency)}
            </span>
            <span className="text-sm text-muted-foreground">{tt("widget.date.perNightSuffix")}</span>
            {hasSurcharge && (
              <span className="text-xs text-muted-foreground ml-1">
                ({tt("widget.rooms.base")} {formatMoney(room.pricePerNight, currency)})
              </span>
            )}
          </div>
          <div className="text-sm font-semibold text-foreground">
            {tt("widget.review.total")} {formatMoney(partyTotal, currency)}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type AlternativeDate = {
  checkIn: Date;
  checkOut: Date;
  roomCount: number;
};

export default function RoomStep() {
  const {
    checkIn, checkOut, nights,
    selectedRoom, selectedRooms, selectRoom, toggleRoom,
    next, setCheckIn, setCheckOut, goTo,
    adults, children: childrenCount, childrenUnderAgeCount,
  } = useBookingStore();
  const { propertyId, rooms: widgetRooms, propertyType, currency } = useWidgetData();
  const locale: Locale = useWidgetLocale();
  const unitForms = getUnitForms(
    deriveUnitTerm([{
      propertyType: (propertyType as PropertyType | null) ?? null,
      unitKinds: {
        room: widgetRooms.filter((r) => r.unit_kind !== "unit").length,
        unit: widgetRooms.filter((r) => r.unit_kind === "unit").length,
      },
    }]),
    locale
  );
  const up = unitParams(unitForms);
  const tt = (key: Parameters<typeof translate>[0], extra?: Record<string, string | number>) =>
    translate(key, locale, { ...up, ...extra });

  // Helper: per-night total + flag-if-surcharge for a single room at the
  // current party size. Returns the legacy flat price when the room has
  // no tier pricing or party fits within base_guests with no children.
  function roomPartyPricing(room: Room): { perNight: number; total: number; hasSurcharge: boolean } {
    const breakdown = calculateRoomTotal(
      {
        price: room.pricePerNight,
        base_guests: room.baseGuests,
        extra_adult_fee: room.extraAdultFee,
        child_fee: room.childFee,
        child_free_under_age: room.childFreeUnderAge,
        weekend_price: room.weekendPrice,
        weekend_days: room.weekendDays,
        // Pass rate_periods so the card preview matches what ReviewStep
        // ultimately charges (seasonal periods apply to the per-night total).
        rate_periods: room.ratePeriods ?? undefined,
      },
      { adults, children: childrenCount, children_under_age_count: childrenUnderAgeCount },
      nights || 1,
      {
        checkIn: checkIn ? localISODate(checkIn) : undefined,
        checkOut: checkOut ? localISODate(checkOut) : undefined,
      }
    );
    const perNight = Math.round((breakdown.total / (nights || 1)) * 100) / 100;
    const hasSurcharge = perNight > room.pricePerNight;
    return { perNight, total: breakdown.total, hasSurcharge };
  }

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [alternatives, setAlternatives] = useState<AlternativeDate[]>([]);
  const [loadingAlts, setLoadingAlts] = useState(false);
  const [multiMode, setMultiMode] = useState(false);

  async function findAlternatives() {
    if (!checkIn || !checkOut) return;
    setLoadingAlts(true);
    const alts: AlternativeDate[] = [];
    for (const offset of [-1, 1, -2, 2, -3, 3]) {
      const altIn = new Date(checkIn);
      altIn.setDate(altIn.getDate() + offset);
      const altOut = new Date(altIn);
      altOut.setDate(altOut.getDate() + nights);
      if (altIn < new Date()) continue;
      try {
        const pidParam = propertyId ? `&propertyId=${propertyId}` : "";
        const res = await fetch(`/api/rooms?checkIn=${localISODate(altIn)}&checkOut=${localISODate(altOut)}${pidParam}`);
        if (!res.ok) continue;
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          alts.push({ checkIn: altIn, checkOut: altOut, roomCount: data.length });
        }
      } catch { /* skip */ }
      if (alts.length >= 3) break;
    }
    setAlternatives(alts);
    setLoadingAlts(false);
  }

  useEffect(() => {
    if (!checkIn || !checkOut) return;
    // Arm the skeleton via queueMicrotask, NOT requestAnimationFrame. The old
    // rAF deferred setLoading(true) to the next frame (~16ms); when the rooms
    // fetch resolved before that frame (fast / cached responses), the
    // .finally(setLoading(false)) ran first and the queued rAF re-set
    // loading=true last → skeleton stuck forever. A microtask runs at the end
    // of the current tick — always before the network fetch (a macrotask) can
    // resolve — so setLoading(false) is guaranteed to win. (A deferred callback
    // also keeps the react-hooks/set-state-in-effect lint rule happy.)
    // Surfaced on multi-unit apartment properties — the room-step's first real
    // render, since single-unit listings auto-skip the picker.
    queueMicrotask(() => {
      setLoading(true);
      setLoadError(false);
      setAlternatives([]);
    });
    // Format as local YYYY-MM-DD — see #112 (UTC offset shifted dates by 1).
    const ci = localISODate(checkIn);
    const co = localISODate(checkOut);
    const pid = propertyId ? `&propertyId=${propertyId}` : "";
    fetch(`/api/rooms?checkIn=${ci}&checkOut=${co}${pid}`)
      .then((r) => {
        if (!r.ok) throw new Error(`rooms fetch failed: ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data)) {
          const mapped = data.map(mapRoom);
          setRooms(mapped);
          if (data.length === 0) findAlternatives();
          // Auto-skip room selection when the property has a single
          // bookable unit (entire_unit listings have exactly one synthetic
          // room; also catches single-room B&Bs). No picker UI for a
          // one-option choice.
          if (mapped.length === 1 && selectedRooms.length === 0) {
            selectRoom(mapped[0]);
            goTo("extras");
          }
        }
      })
      .catch(() => {
        setRooms([]);
        setLoadError(true);
      })
      .finally(() => setLoading(false));
  }, [checkIn, checkOut]);

  // Sync multiMode with selectedRooms
  useEffect(() => {
    if (selectedRooms.length > 1) requestAnimationFrame(() => setMultiMode(true));
  }, [selectedRooms]);

  function handleRoomClick(room: Room) {
    if (multiMode) {
      toggleRoom(room);
    } else {
      selectRoom(selectedRoom?.id === room.id ? null : room);
    }
  }

  // Total price uses the party-aware calculator so 3A+1C reflects
  // the real surcharges in the bottom bar.
  const totalPrice = selectedRooms.reduce(
    (sum, r) => sum + roomPartyPricing(r).total,
    0
  );
  const noRooms = !loading && !loadError && rooms.length === 0;

  // Calculate best value room — uses party-adjusted total/m² so a room
  // with cheap base but high surcharge won't win over a more inclusive
  // one once the actual party size is in.
  const bestValueRoomId = (() => {
    const eligible = rooms.filter((r) => r.sizeSqm > 0);
    if (eligible.length < 2) return null;
    let best = eligible[0];
    let bestRatio = roomPartyPricing(best).perNight / best.sizeSqm;
    for (const r of eligible) {
      const ratio = roomPartyPricing(r).perNight / r.sizeSqm;
      if (ratio < bestRatio) {
        bestRatio = ratio;
        best = r;
      }
    }
    return best.id;
  })();

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-1">
          {multiMode ? tt("widget.rooms.chooseHeadingPlural") : tt("widget.rooms.chooseHeading")}
        </h2>

        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
          <span>{formatDate(checkIn)}</span>
          <span>&rarr;</span>
          <span>{formatDate(checkOut)}</span>
          <span>&middot;</span>
          <span>{(nights === 1 ? tt("widget.review.nightCount") : tt("widget.review.nightsCount")).replace("{n}", String(nights))}</span>
        </div>

        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="overflow-hidden">
                <div className="h-36 bg-muted animate-pulse" />
                <CardContent className="p-4 space-y-3">
                  <div className="h-5 w-2/3 bg-muted animate-pulse rounded" />
                  <div className="h-4 w-1/3 bg-muted animate-pulse rounded" />
                  <div className="h-4 w-full bg-muted animate-pulse rounded" />
                  <div className="flex gap-2">
                    <div className="h-6 w-16 bg-muted animate-pulse rounded-full" />
                    <div className="h-6 w-16 bg-muted animate-pulse rounded-full" />
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <div className="h-5 w-20 bg-muted animate-pulse rounded" />
                    <div className="h-5 w-16 bg-muted animate-pulse rounded" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Load error */}
        {loadError && !loading && (
          <Card className="border-destructive/30 bg-destructive/5">
            <CardContent className="p-5 text-center space-y-3">
              <CalendarSearch size={32} className="mx-auto text-muted-foreground" />
              <div className="font-semibold text-foreground">Couldn&apos;t load rooms</div>
              <p className="text-base text-muted-foreground">
                {tt("widget.room.errorLoad")}
              </p>
              <div className="pt-1">
                <Button className="w-full" onClick={() => window.location.reload()}>
                  {tt("widget.common.retry")}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* No rooms */}
        {noRooms && (
          <div className="space-y-4">
            <Card className="border-destructive/30 bg-destructive/5">
              <CardContent className="p-5 text-center space-y-3">
                <CalendarSearch size={32} className="mx-auto text-muted-foreground" />
                <div className="font-semibold text-foreground">{tt("widget.room.noRooms")}</div>
                <p className="text-base text-muted-foreground">
                  All rooms are booked for {formatDate(checkIn)} &rarr; {formatDate(checkOut)}.
                </p>
                <div className="pt-1">
                  <Button className="w-full" onClick={() => goTo("dates")}>
                    <ArrowLeft size={16} /> {tt("widget.room.changeDates")}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {loadingAlts && (
              <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground text-sm">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" /> {tt("widget.room.checkingNearby")}
              </div>
            )}
            {alternatives.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">{tt("widget.room.availableNearby")}</h3>
                {alternatives.map((alt, i) => (
                  <Card key={i} className="cursor-pointer border-2 border-border hover:border-primary/30 transition-all" onClick={() => { setCheckIn(alt.checkIn); setCheckOut(alt.checkOut); }}>
                    <CardContent className="flex items-center justify-between p-3">
                      <div>
                        <div className="text-sm font-medium text-foreground">{formatDate(alt.checkIn)} &rarr; {formatDate(alt.checkOut)}</div>
                        <div className="text-xs text-muted-foreground">{(nights === 1 ? tt("widget.review.nightCount") : tt("widget.review.nightsCount")).replace("{n}", String(nights))}</div>
                      </div>
                      <Badge variant="success">{alt.roomCount} room{alt.roomCount !== 1 ? "s" : ""}</Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
            {!loadingAlts && alternatives.length === 0 && !loading && (
              <p className="text-base text-muted-foreground text-center py-2">{tt("widget.room.noAvailNearby")}</p>
            )}
          </div>
        )}

        {/* Room list */}
        {!noRooms && !loading && !loadError && (
          <>
            {/* Multi-room toggle */}
            {!multiMode && selectedRooms.length <= 1 && rooms.length > 1 && (
              <Button
                variant="outline"
                size="sm"
                className="mb-4"
                onClick={() => setMultiMode(true)}
              >
                <Plus size={14} /> {tt("widget.room.needMultiple")}
              </Button>
            )}

            {/* Selected rooms summary (multi mode) */}
            {multiMode && selectedRooms.length > 0 && (
              <Card className="mb-4 border-primary/20 bg-primary/5">
                <CardContent className="p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Selected rooms ({selectedRooms.length})
                    </span>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-muted-foreground" onClick={() => { setMultiMode(false); selectRoom(selectedRooms[0] || null); }}>
                      {tt("widget.room.singleMode")}
                    </Button>
                  </div>
                  {selectedRooms.map((r) => (
                    <div key={r.id} className="flex items-center justify-between text-sm">
                      <span className="text-foreground">{r.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">{formatMoney(r.pricePerNight * nights, currency)}</span>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={(e) => { e.stopPropagation(); toggleRoom(r); }}>
                          <X size={14} />
                        </Button>
                      </div>
                    </div>
                  ))}
                  <Separator />
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span className="text-foreground">Total</span>
                    <span className="text-foreground">{formatMoney(totalPrice, currency)}</span>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="space-y-3">
              {rooms.map((room) => {
                const pricing = roomPartyPricing(room);
                return (
                  <RoomCard
                    key={room.id}
                    room={room}
                    nights={nights}
                    isSelected={selectedRooms.some((r) => r.id === room.id)}
                    onToggle={() => handleRoomClick(room)}
                    multiMode={multiMode}
                    isBestValue={room.id === bestValueRoomId}
                    partyTotalPerNight={pricing.perNight}
                    partyTotal={pricing.total}
                    hasSurcharge={pricing.hasSurcharge}
                    tt={tt}
                    locale={locale}
                    currency={currency}
                  />
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Bottom bar */}
      {!noRooms && !loadError && (
        <div className="border-t border-border px-6 py-4 bg-card">
          <Button
            disabled={selectedRooms.length === 0}
            onClick={() => { if (selectedRooms[0]) analytics.bookingRoomSelected(selectedRooms[0].name, selectedRooms[0].pricePerNight); next(); }}
            className="w-full rounded-xl py-3.5 h-auto"
          >
            {selectedRooms.length === 0
              ? tt("widget.rooms.selectRoom")
              : selectedRooms.length === 1
              ? `${tt("widget.common.continue")} \u00B7 \u20AC${totalPrice}`
              : `${tt("widget.rooms.continueMulti").replace("{n}", String(selectedRooms.length))} \u00B7 \u20AC${totalPrice}`}
          </Button>
        </div>
      )}
    </div>
  );
}
