"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BarChart3, BedDouble } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

type StatsData = {
  weekRevenue: number[];
  weekLabels: string[];
  totalRevenue: number;
  occupancy: number;
  channels: { name: string; pct: number; revenue: number }[];
  topRooms: { name: string; revenue: number; bookings: number }[];
};

export default function StatsPage() {
  const { t } = useI18n();
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load stats");
        return res.json();
      })
      .then((json) => {
        if (json.error) throw new Error(json.error);
        setData(json);
      })
      .catch((err) => setError(err.message ?? "Unknown error"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-4 space-y-8">
        <h2 className="text-lg font-semibold text-foreground">{t("stats.title")}</h2>
        <div className="lg:grid lg:grid-cols-2 lg:gap-4 space-y-8 lg:space-y-0">
          <Card><CardContent className="py-6"><Skeleton className="h-32 w-full" /></CardContent></Card>
          <Card><CardContent className="py-6"><Skeleton className="h-32 w-full" /></CardContent></Card>
        </div>
        <div className="lg:grid lg:grid-cols-2 lg:gap-4 space-y-8 lg:space-y-0">
          <Card><CardContent className="py-6 space-y-4">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-3/4" />
          </CardContent></Card>
          <Card><CardContent className="py-6 space-y-4">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </CardContent></Card>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 space-y-4">
        <h2 className="text-lg font-semibold text-foreground">{t("stats.title")}</h2>
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const hasData = data && data.weekRevenue.some((v) => v > 0);

  if (!hasData) {
    return (
      <div className="p-4 space-y-8">
        <h2 className="text-lg font-semibold text-foreground">{t("stats.title")}</h2>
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

  const maxRevenue = Math.max(...data.weekRevenue);

  return (
    <div className="p-4 space-y-8">
      <h2 className="text-lg font-semibold text-foreground">{t("stats.title")}</h2>

      <div className="lg:grid lg:grid-cols-2 lg:gap-4 space-y-8 lg:space-y-0">
        {/* Revenue Chart */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{t("stats.thisWeek")}</CardTitle>
              <span className="text-xl font-bold text-primary">&euro;{data.totalRevenue}</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2 h-32">
              {data.weekRevenue.map((val, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-medium text-muted-foreground">&euro;{val}</span>
                  <div
                    className="w-full rounded-t-lg bg-primary/80 transition-all"
                    style={{ height: maxRevenue > 0 ? `${(val / maxRevenue) * 100}%` : "0%" }}
                  />
                  <span className="text-xs text-muted-foreground">{data.weekLabels[i]}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Occupancy */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.occupancyRate")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <span className="text-3xl font-bold text-foreground">{data.occupancy}%</span>
              <Progress value={data.occupancy} className="flex-1 h-3" />
            </div>
            <p className="text-xs text-muted-foreground mt-2">Current period occupancy rate</p>
          </CardContent>
        </Card>
      </div>

      <div className="lg:grid lg:grid-cols-2 lg:gap-4 space-y-8 lg:space-y-0">
        {/* Channels */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.channels")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.channels.map((ch) => (
              <div key={ch.name} className="space-y-1">
                <div className="flex justify-between text-base">
                  <span className="text-card-foreground font-medium">{ch.name}</span>
                  <span className="text-muted-foreground">&euro;{ch.revenue} ({ch.pct}%)</span>
                </div>
                <Progress value={ch.pct} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Top Rooms */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("stats.topRooms")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.topRooms.map((room, i) => (
              <div key={room.name} className="flex items-center gap-3">
                <span className="text-sm font-bold text-muted-foreground w-5">{i + 1}</span>
                <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <BedDouble size={16} className="text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <div className="text-base font-medium text-card-foreground">{room.name}</div>
                  <div className="text-sm text-muted-foreground">{room.bookings} bookings</div>
                </div>
                <span className="font-bold text-card-foreground">&euro;{room.revenue}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
