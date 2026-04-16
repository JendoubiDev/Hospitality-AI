"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { analytics } from "@/lib/analytics/events";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { InfoPopover } from "@/components/manager/InfoPopover";
import { BarChart3, BedDouble, TrendingUp, TrendingDown, Euro, Percent, CalendarDays, Clock, XCircle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

type StatsData = {
  weekRevenue: number[];
  weekLabels: string[];
  thisWeekTotal: number;
  lastWeekTotal: number;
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

function DeltaBadge({ value, suffix = "%" }: { value: number; suffix?: string }) {
  if (value === 0) return null;
  const positive = value > 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", positive ? "text-green-600" : "text-destructive")}>
      {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {positive ? "+" : ""}{value}{suffix}
    </span>
  );
}

export default function StatsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    analytics.statsViewed();
    fetch("/api/stats")
      .then((res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((json) => { if (json.error) throw new Error(json.error); setData(json); })
      .catch((err) => setError(err.message ?? "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-4 lg:p-0 space-y-6">
        <Skeleton className="h-7 w-32" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <div className="lg:grid lg:grid-cols-2 lg:gap-4 space-y-4 lg:space-y-0">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 lg:p-0 space-y-4">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-foreground">{t("stats.title")}</h2>
          <InfoPopover
            title="Understanding your stats"
            steps={[
              "Revenue: total income from confirmed bookings in the period",
              "Occupancy: % of room-nights booked vs available",
              "ADR (Average Daily Rate): revenue ÷ nights sold",
              "Avg Stay: average number of nights per booking",
            ]}
            note="Data updates in real-time from your bookings."
          />
        </div>
        <Alert variant="destructive"><AlertCircle size={16} /><AlertTitle>{error}</AlertTitle></Alert>
      </div>
    );
  }

  if (!data || data.totalBookings === 0) {
    return (
      <div className="p-4 lg:p-0 space-y-6">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-foreground">{t("stats.title")}</h2>
          <InfoPopover
            title="Understanding your stats"
            steps={[
              "Revenue: total income from confirmed bookings in the period",
              "Occupancy: % of room-nights booked vs available",
              "ADR (Average Daily Rate): revenue ÷ nights sold",
              "Avg Stay: average number of nights per booking",
            ]}
            note="Data updates in real-time from your bookings."
          />
        </div>
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-4">
            <BarChart3 size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground">{t("stats.noData")}</h3>
            <p className="text-sm text-muted-foreground max-w-xs">
              Statistics will appear here once you receive your first booking.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const maxRevenue = Math.max(...data.weekRevenue, 1);

  return (
    <div className="p-4 lg:p-0 space-y-6">
      <h2 className="text-lg font-semibold text-foreground">{t("stats.title")}</h2>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Euro size={14} />
              <span className="text-xs font-medium">{t("stats.thisWeek")}</span>
            </div>
            <div className="text-2xl font-bold text-foreground">€{data.thisWeekTotal}</div>
            <DeltaBadge value={data.revenueChange} suffix="% vs last week" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Percent size={14} />
              <span className="text-xs font-medium">{t("stats.occupancyRate")}</span>
            </div>
            <div className="text-2xl font-bold text-foreground">{data.occupancy}%</div>
            <DeltaBadge value={data.occupancyChange} suffix="pp vs last month" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <CalendarDays size={14} />
              <span className="text-xs font-medium">ADR</span>
            </div>
            <div className="text-2xl font-bold text-foreground">€{data.adr}</div>
            <span className="text-xs text-muted-foreground">avg. per night</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Clock size={14} />
              <span className="text-xs font-medium">Avg. Stay</span>
            </div>
            <div className="text-2xl font-bold text-foreground">{data.avgStay}</div>
            <span className="text-xs text-muted-foreground">nights per booking</span>
          </CardContent>
        </Card>
      </div>

      {/* Charts row */}
      <div className="lg:grid lg:grid-cols-2 lg:gap-4 space-y-4 lg:space-y-0">
        {/* Weekly Revenue */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{t("stats.thisWeek")}</CardTitle>
              <span className="text-lg font-bold text-primary">€{data.thisWeekTotal}</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2 h-40">
              {data.weekRevenue.map((val, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                  <span className="text-xs font-medium text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                    €{val}
                  </span>
                  <div
                    className="w-full rounded-t-lg bg-primary hover:bg-primary/90 transition-all cursor-default min-h-[4px]"
                    style={{ height: maxRevenue > 0 && val > 0 ? `${Math.max((val / maxRevenue) * 100, 8)}%` : "4px" }}
                    title={`€${val}`}
                  />
                  <span className="text-xs text-muted-foreground">{data.weekLabels[i]}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Occupancy + Cancellation */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.occupancyRate")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl font-bold text-foreground">{data.occupancy}%</span>
                <DeltaBadge value={data.occupancyChange} suffix="pp" />
              </div>
              <Progress value={data.occupancy} className="h-3" />
              <p className="text-xs text-muted-foreground mt-1.5">This month · {data.totalBookings} bookings</p>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-2">
                <XCircle size={14} className="text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">Cancellation rate</span>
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
        {/* Channels */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.channels")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.channels.map((ch) => (
              <div key={ch.name} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-foreground font-medium">{ch.name}</span>
                  <span className="text-muted-foreground">€{ch.revenue} ({ch.pct}%)</span>
                </div>
                <Progress value={ch.pct} className="h-2" />
              </div>
            ))}
            {data.channels.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">No channel data yet</p>
            )}
          </CardContent>
        </Card>

        {/* Top Rooms — clickable */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.topRooms")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {data.topRooms.map((room, i) => (
              <button
                key={room.id}
                onClick={() => router.push(`/manager/rooms/${room.id}`)}
                className="w-full flex items-center gap-3 py-2 px-1 rounded-lg hover:bg-muted/50 transition-colors text-left"
              >
                <span className="text-sm font-bold text-muted-foreground w-5">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground">{room.name}</div>
                  <div className="text-xs text-muted-foreground">{room.bookings} bookings</div>
                </div>
                <span className="font-bold text-foreground">€{room.revenue}</span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Total revenue footer */}
      <div className="text-center text-sm text-muted-foreground pb-4">
        Total revenue: <span className="font-semibold text-foreground">€{data.totalRevenue}</span> · {data.totalBookings} bookings
      </div>
    </div>
  );
}
