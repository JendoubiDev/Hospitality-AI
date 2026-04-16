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

function DeltaBadge({ value, unit = "%", context }: { value: number; unit?: string; context?: string }) {
  if (value === 0) return null;
  const positive = value > 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", positive ? "text-green-600" : "text-destructive")}>
      {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {positive ? "+" : ""}{value}{unit}{context ? ` ${context}` : ""}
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
            title={t("stats.understandTitle")}
            steps={[
              t("stats.understandStep1"),
              t("stats.understandStep2"),
              t("stats.understandStep3"),
              t("stats.understandStep4"),
            ]}
            note={t("stats.understandNote")}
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
            title={t("stats.understandTitle")}
            steps={[
              t("stats.understandStep1"),
              t("stats.understandStep2"),
              t("stats.understandStep3"),
              t("stats.understandStep4"),
            ]}
            note={t("stats.understandNote")}
          />
        </div>
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-4">
            <BarChart3 size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground">{t("stats.noData")}</h3>
            <p className="text-sm text-muted-foreground max-w-xs">
              {t("stats.noDataDesc")}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const maxRevenue = Math.max(...data.weekRevenue, 1);
  const weekDays = t("calendar.weekDays").split(",");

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
            <DeltaBadge value={data.revenueChange} unit="%" context={t("stats.vsLastWeek")} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Percent size={14} />
              <span className="text-xs font-medium">{t("stats.occupancyRate")}</span>
            </div>
            <div className="text-2xl font-bold text-foreground">{data.occupancy}%</div>
            <DeltaBadge value={data.occupancyChange} unit="pp" context={t("stats.vsLastMonth")} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <CalendarDays size={14} />
              <span className="text-xs font-medium">{t("stats.adr")}</span>
            </div>
            <div className="text-2xl font-bold text-foreground">€{data.adr}</div>
            <span className="text-xs text-muted-foreground">{t("stats.avgPerNight")}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Clock size={14} />
              <span className="text-xs font-medium">{t("stats.avgStay")}</span>
            </div>
            <div className="text-2xl font-bold text-foreground">{data.avgStay}</div>
            <span className="text-xs text-muted-foreground">{t("stats.nightsPerBooking")}</span>
          </CardContent>
        </Card>
      </div>

      {/* Charts row */}
      <div className="lg:grid lg:grid-cols-3 lg:gap-4 space-y-4 lg:space-y-0">
        {/* Weekly Revenue */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{t("stats.weeklyRevenue")}</CardTitle>
              <span className="text-lg font-bold text-primary">€{data.thisWeekTotal}</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2 h-40">
              {data.weekRevenue.map((val, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <span className={cn("text-xs font-medium transition-opacity", val > 0 ? "text-foreground" : "text-muted-foreground")}>
                    €{val}
                  </span>
                  <div
                    className="w-full rounded-t-lg bg-primary transition-all cursor-default min-h-[4px]"
                    style={{ height: maxRevenue > 0 && val > 0 ? `${Math.max((val / maxRevenue) * 100, 8)}%` : "4px" }}
                  />
                  <span className="text-xs text-muted-foreground">{weekDays[i]}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Occupancy — standalone */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.occupancyRate")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl font-bold text-foreground">{data.occupancy}%</span>
                <DeltaBadge value={data.occupancyChange} unit="pp" />
              </div>
              <Progress value={data.occupancy} className="h-3" />
              <p className="text-xs text-muted-foreground mt-1.5">{t("stats.thisMonthBookings")} · {data.totalBookings} {data.totalBookings === 1 ? t("stats.booking") : t("stats.bookings")}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cancellation rate — separate card */}
      <div className="lg:grid lg:grid-cols-3 lg:gap-4 space-y-4 lg:space-y-0">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <XCircle size={14} />
              <span className="text-xs font-medium">{t("stats.cancellationRate")}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold text-foreground">{data.cancellationRate}%</span>
              <Progress value={data.cancellationRate} className="flex-1 h-2" />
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
            {data.channels.map((ch) => {
              const barColor = CHANNEL_COLORS[ch.name] || DEFAULT_CHANNEL_COLOR;
              return (
                <div key={ch.name} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-foreground font-medium">{ch.name}</span>
                    <span className="text-muted-foreground">€{ch.revenue} ({ch.pct}%)</span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${ch.pct}%` }} />
                  </div>
                </div>
              );
            })}
            {data.channels.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">{t("stats.noChannelData")}</p>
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
                  <div className="text-xs text-muted-foreground">{room.bookings} {room.bookings === 1 ? t("stats.booking") : t("stats.bookings")}</div>
                </div>
                <span className="font-bold text-foreground">€{room.revenue}</span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Total revenue footer */}
      <div className="text-center text-sm text-muted-foreground pb-4">
        {t("stats.totalRevenue")}: <span className="font-semibold text-foreground">€{data.totalRevenue}</span> · {data.totalBookings} {t("nav.bookings").toLowerCase()}
      </div>
    </div>
  );
}
