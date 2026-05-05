"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { analytics } from "@/lib/analytics/events";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { InfoPopover } from "@/components/manager/InfoPopover";
import { BarChart3, TrendingUp, TrendingDown, Euro, Percent, CalendarDays, Clock, XCircle, AlertCircle, Wallet } from "lucide-react";
import { PageHeader } from "@/components/manager/PageHeader";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import { CountUp } from "@/components/manager/CountUp";

// Channel brand colors
const CHANNEL_COLORS: Record<string, string> = {
  "Direct": "bg-primary",
  "Airbnb": "bg-[#FF5A5F]",
  "Booking.com": "bg-[#003580]",
  "Expedia": "bg-[#FBAF17]",
  "Vrbo": "bg-[#3B5998]",
};
const DEFAULT_CHANNEL_COLOR = "bg-muted-foreground";

type StatsData = {
  dailyRevenue: number[];
  dailyLabels: string[];
  sparkRevenue: number[];
  periodTotal: number;
  prevPeriodTotal: number;
  revenueChange: number;
  totalRevenue: number;
  occupancy: number;
  occupancyChange: number;
  adr: number;
  avgStay: number;
  cancellationRate: number;
  totalBookings: number;
  channels: { name: string; pct: number; revenue: number }[];
  topRooms: { name: string; revenue: number; bookings: number; id: string }[];
};

type Period = 7 | 30 | 90;

function DeltaBadge({ value, unit = "%", context }: { value: number; unit?: string; context?: string }) {
  if (value === 0) return null;
  const positive = value > 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", positive ? "text-success-foreground" : "text-destructive")}>
      {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {positive ? "+" : ""}{value}{unit}{context ? ` ${context}` : ""}
    </span>
  );
}

/** Tiny inline SVG sparkline */
function Sparkline({ data, className }: { data: number[]; className?: string }) {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data, 1);
  const w = 60;
  const h = 20;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - (v / max) * (h - 2) - 1;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={cn("shrink-0", className)}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type RoomWithProperty = {
  id: string;
  property_id?: string;
  properties?: { id: string; name: string } | null;
};

export default function StatsPage() {
  const { t } = useI18n();
  const { has } = usePlan();
  const isMulti = has("multi_property");
  const router = useRouter();
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>(7);
  const [hasRooms, setHasRooms] = useState<boolean>(false);
  const [propertyFilter, setPropertyFilter] = useState<string>("all");
  const [propertyOptions, setPropertyOptions] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    requestAnimationFrame(() => analytics.statsViewed());
    let cancelled = false;
    requestAnimationFrame(() => { if (!cancelled) setLoading(true); });
    const url = propertyFilter === "all"
      ? `/api/stats?period=${period}`
      : `/api/stats?period=${period}&property_id=${propertyFilter}`;
    fetch(url)
      .then((res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((json) => { if (!cancelled) { if (json.error) throw new Error(json.error); setData(json); } })
      .catch((err) => { if (!cancelled) setError(err.message ?? "Failed to load"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [period, propertyFilter]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/rooms?all=true")
      .then((res) => res.ok ? res.json() : [])
      .then((rooms: RoomWithProperty[]) => {
        if (cancelled || !Array.isArray(rooms)) return;
        setHasRooms(rooms.length > 0);
        const map = new Map<string, string>();
        for (const r of rooms) {
          if (r.properties?.id && r.properties.name) {
            map.set(r.properties.id, r.properties.name);
          }
        }
        setPropertyOptions(Array.from(map.entries()).map(([id, name]) => ({ id, name })));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const infoPopover = (
    <InfoPopover
      title={t("stats.understandTitle")}
      steps={[t("stats.understandStep1"), t("stats.understandStep2"), t("stats.understandStep3"), t("stats.understandStep4")]}
      note={t("stats.understandNote")}
    />
  );

  const periodSelector = (
    <div className="flex items-center gap-2 flex-wrap">
      {isMulti && propertyOptions.length > 1 && (
        <Select value={propertyFilter} onValueChange={setPropertyFilter}>
          <SelectTrigger className="h-9 w-32 sm:w-44 text-sm">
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
      <div className="flex gap-1 bg-muted/50 rounded-full p-0.5">
        {([7, 30, 90] as Period[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap",
              period === p ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t(`stats.period${p}` as Parameters<typeof t>[0])}
          </button>
        ))}
      </div>
    </div>
  );

  if (loading && !data) {
    return (
      <div className="p-2 lg:p-0 space-y-6">
        <Skeleton className="h-7 w-32" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <div className="lg:grid lg:grid-cols-3 lg:gap-4 space-y-4 lg:space-y-0">
          <Skeleton className="h-56 rounded-xl lg:col-span-2" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-2 lg:p-0 space-y-4">
        <PageHeader icon={BarChart3} title={t("stats.title")} trailing={infoPopover} />
        <Alert variant="destructive"><AlertCircle size={16} /><AlertTitle>{error}</AlertTitle></Alert>
      </div>
    );
  }

  if (!data || data.totalBookings === 0) {
    return (
      <div className="p-2 lg:p-0 space-y-6">
        <PageHeader icon={BarChart3} title={t("stats.title")} trailing={infoPopover} />
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <BarChart3 size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground text-sm">{t("stats.noData")}</h3>
            <p className="text-sm text-muted-foreground max-w-xs">{hasRooms ? t("empty.statsShareDesc") : t("empty.statsDesc")}</p>
            <Button size="sm" asChild className="mt-2">
              <Link href={hasRooms ? "/manager/settings/visibility" : "/manager/rooms"}>
                {hasRooms ? t("empty.statsShareAction") : t("empty.statsAction")}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const maxRoomRevenue = data.topRooms.length > 0 ? Math.max(...data.topRooms.map((r) => r.revenue), 1) : 1;

  // For the chart, aggregate into 7 buckets when period > 7
  const chartBuckets = (() => {
    if (period === 7) {
      const weekDays = t("calendar.weekDays").split(",");
      return data.dailyRevenue.map((val, i) => ({ val, label: weekDays[i] || "" }));
    }
    // Aggregate into ~7-10 buckets
    const bucketSize = Math.ceil(data.dailyRevenue.length / 7);
    const buckets: { val: number; label: string }[] = [];
    for (let i = 0; i < data.dailyRevenue.length; i += bucketSize) {
      const slice = data.dailyRevenue.slice(i, i + bucketSize);
      const sum = slice.reduce((a, b) => a + b, 0);
      const dateStr = data.dailyLabels[i];
      const d = new Date(dateStr + "T00:00:00");
      const label = `${d.getDate()}/${d.getMonth() + 1}`;
      buckets.push({ val: sum, label });
    }
    return buckets;
  })();
  const chartMax = Math.max(...chartBuckets.map((b) => b.val), 1);

  return (
    <div className={cn("p-2 lg:p-0 space-y-6", loading && "opacity-60 pointer-events-none")}>
      {/* Header with period selector */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <PageHeader icon={BarChart3} title={t("stats.title")} trailing={infoPopover} />
        {periodSelector}
      </div>

      {/* KPI row — 5 cards, last one spans full width on mobile */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1">
        <Card density="compact">
          <CardContent>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Euro size={14} />
                <span className="text-xs font-medium">{t("stats.revenue")}</span>
              </div>
              <Sparkline data={data.sparkRevenue} className="text-primary" />
            </div>
            <div className="text-2xl font-bold text-foreground"><CountUp value={data.periodTotal} prefix="€" /></div>
            <DeltaBadge value={data.revenueChange} unit="%" context={t("stats.vsLastPeriod")} />
          </CardContent>
        </Card>
        <Card density="compact">
          <CardContent>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Percent size={14} />
                <span className="text-xs font-medium">{t("stats.occupancyRate")}</span>
              </div>
            </div>
            <div className="text-2xl font-bold text-foreground"><CountUp value={data.occupancy} suffix="%" /></div>
            <DeltaBadge value={data.occupancyChange} unit="pp" context={t("stats.vsLastMonth")} />
          </CardContent>
        </Card>
        <Card density="compact">
          <CardContent>
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <CalendarDays size={14} />
              <span className="text-xs font-medium">{t("stats.adr")}</span>
            </div>
            <div className="text-2xl font-bold text-foreground"><CountUp value={data.adr} prefix="€" /></div>
            <span className="text-xs text-muted-foreground">{t("stats.avgPerNight")}</span>
          </CardContent>
        </Card>
        <Card density="compact">
          <CardContent>
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Clock size={14} />
              <span className="text-xs font-medium">{t("stats.avgStay")}</span>
            </div>
            <div className="text-2xl font-bold text-foreground"><CountUp value={data.avgStay} decimals={1} /></div>
            <span className="text-xs text-muted-foreground">{t("stats.nightsPerBooking")}</span>
          </CardContent>
        </Card>
        {/* Total revenue — was hidden in footer */}
        <Card density="compact">
          <CardContent>
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Wallet size={14} />
              <span className="text-xs font-medium">{t("stats.totalRevenue")}</span>
            </div>
            <div className="text-2xl font-bold text-foreground"><CountUp value={data.totalRevenue} prefix="€" /></div>
            <span className="text-xs text-muted-foreground">{data.totalBookings} {data.totalBookings === 1 ? t("stats.booking") : t("stats.bookings")}</span>
          </CardContent>
        </Card>
      </div>

      {/* Charts row */}
      <div className="lg:grid lg:grid-cols-3 lg:gap-4 space-y-4 lg:space-y-0">
        {/* Revenue chart */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{t("stats.revenue")}</CardTitle>
              <span className="text-lg font-bold text-primary">€{data.periodTotal}</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-1.5 h-40">
              {chartBuckets.map((bucket, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <span className={cn("text-xs font-medium transition-opacity", bucket.val > 0 ? "text-foreground" : "text-muted-foreground/0")}>
                    {bucket.val > 0 ? `€${bucket.val}` : ""}
                  </span>
                  <div
                    className="w-full rounded-t-lg bg-primary transition-all cursor-default min-h-[4px]"
                    style={{ height: chartMax > 0 && bucket.val > 0 ? `${Math.max((bucket.val / chartMax) * 100, 8)}%` : "4px" }}
                  />
                  <span className="text-xs text-muted-foreground">{bucket.label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Occupancy + cancellation */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.occupancyRate")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl font-bold text-foreground">{data.occupancy}%</span>
                <DeltaBadge value={data.occupancyChange} unit="pp" />
              </div>
              <Progress value={data.occupancy} className="h-3" />
              <p className="text-xs text-muted-foreground mt-1.5">{t("stats.thisMonthBookings")} · {data.totalBookings} {data.totalBookings === 1 ? t("stats.booking") : t("stats.bookings")}</p>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <XCircle size={14} className="text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">{t("stats.cancellationRate")}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xl font-bold text-foreground">{data.cancellationRate}%</span>
                <Progress value={data.cancellationRate} className="flex-1 h-2" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom row */}
      <div className="lg:grid lg:grid-cols-2 lg:gap-4 space-y-4 lg:space-y-0">
        {/* Channels — with brand colors + min width */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.channels")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.channels.map((ch) => {
              const barColor = CHANNEL_COLORS[ch.name] || DEFAULT_CHANNEL_COLOR;
              return (
                <div key={ch.name} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-foreground font-medium">{ch.name}</span>
                    <span className="text-muted-foreground">€{ch.revenue} ({ch.pct}%)</span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${Math.max(ch.pct, 4)}%` }} />
                  </div>
                </div>
              );
            })}
            {data.channels.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">{t("stats.noChannelData")}</p>
            )}
          </CardContent>
        </Card>

        {/* Top Rooms — with revenue bar.
            Hidden when the property has <= 1 bookable unit: a single-row
            ranking adds no signal (covers entire_unit listings where the
            synthetic room is the only row, plus single-room B&Bs). */}
        {data.topRooms.length > 1 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.topRooms")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {data.topRooms.map((room, i) => (
              <button
                key={room.id}
                onClick={() => router.push(`/manager/rooms/${room.id}`)}
                className="w-full flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-muted/50 transition-colors text-left relative overflow-hidden"
              >
                {/* Background revenue bar */}
                <div
                  className="absolute inset-y-0 left-0 bg-primary/8 rounded-lg transition-all"
                  style={{ width: `${(room.revenue / maxRoomRevenue) * 100}%` }}
                />
                <span className="text-sm font-bold text-muted-foreground w-5 relative">{i + 1}</span>
                <div className="flex-1 min-w-0 relative">
                  <div className="text-sm font-medium text-foreground">{room.name}</div>
                  <div className="text-xs text-muted-foreground">{room.bookings} {room.bookings === 1 ? t("stats.booking") : t("stats.bookings")}</div>
                </div>
                <span className="font-bold text-foreground relative">€{room.revenue}</span>
              </button>
            ))}
          </CardContent>
        </Card>
        )}
      </div>
    </div>
  );
}
