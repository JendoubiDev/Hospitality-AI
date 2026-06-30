"use client";

import { useState, useEffect } from "react";
import { localISODate } from "@/lib/utils/local-date";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { useScope } from "@/lib/scope/context";
import { TaskCheckbox } from "./task-checkbox";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  LogOut,
  BedDouble,
  ClipboardList,
  MessageCircle,
  AlertCircle,
  ChevronRight,
  TrendingUp,
  CheckCircle2,
  Circle,
  Sparkles,
  Home,
  LogIn,
} from "lucide-react";
import { PendingReviewsWidget } from "@/components/manager/PendingReviewsWidget";
import { TodayArrivalsWidget } from "@/components/manager/TodayArrivalsWidget";
import { PushPermissionPrompt } from "@/components/manager/PushPermissionPrompt";
import { PropertyBadge } from "@/components/ui/property-badge";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/manager/CountUp";
import { PageHeader } from "@/components/manager/PageHeader";
import { Confetti } from "@/components/manager/Confetti";

type Booking = {
  id: string;
  booking_ref: string;
  room_id: string;
  check_in: string;
  check_out: string;
  status: "pending" | "confirmed" | "checked-in" | "checked-out" | "cancelled";
  total: number;
  guests?: { name: string };
  rooms?: { name: string; emoji?: string; photos?: string[]; property_id?: string };
};

// D-5: server-computed home KPIs over ALL bookings (not the capped client page).
type DashboardData = {
  todayCheckins: Booking[];
  todayCheckouts: Booking[];
  occupancy: { occupied: number; total: number; pct: number };
  todayRevenue: number;
  pendingTasks: number;
  pendingBookings: number;
  occupiedRoomIds: string[];
  cleaningRoomIds: string[];
  recentBookings: Booking[];
};

type Room = {
  id: string;
  name: string;
  type: string;
  size_sqm: number;
  active: boolean;
};

type Task = {
  id: string;
  description: string;
  status: string;
  priority: string;
  assignee?: string;
  due_date?: string;
};

function getGreetingKey(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "home.goodMorning";
  if (hour < 18) return "home.goodAfternoon";
  return "home.goodEvening";
}

function formatToday(): string {
  return new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export default function HomePage() {
  const { t } = useI18n();
  const { tu } = useUnitLexicon();
  const router = useRouter();
  const { scope, properties } = useScope();
  const isMulti = scope === "all" && properties.length > 1;
  const [dash, setDash] = useState<DashboardData | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [property, setProperty] = useState<Record<string, unknown> | null>(null);
  // T16 host-account refactor: the "payouts required" alert no longer
  // gates on the deprecated properties.stripe_charges_enabled column.
  // It checks whether any of the host's Connect accounts have charges
  // enabled — same UX, sourced from stripe_connect_accounts.
  const [chargesEnabledAnywhere, setChargesEnabledAnywhere] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const todayStr = localISODate(new Date());

  useEffect(() => {
    // Pass ?property_id= explicitly when scoped to avoid cookie race condition.
    const pp = scope !== "all" && scope ? `&property_id=${encodeURIComponent(scope)}` : "";
    Promise.all([
      // D-5: KPIs/room-status/pending come from /api/dashboard (1 call, computed
      // server-side over ALL bookings) instead of the 20-row-capped bookings-list.
      fetch(`/api/dashboard?${pp}`).then((r) => { if (!r.ok) throw new Error(`dashboard: ${r.status}`); return r.json(); }),
      fetch(`/api/rooms?all=true${pp}`).then((r) => { if (!r.ok) throw new Error(`rooms: ${r.status}`); return r.json(); }),
      fetch(`/api/tasks?${pp}`).then((r) => { if (!r.ok) throw new Error(`tasks: ${r.status}`); return r.json(); }),
      fetch("/api/messages/unread").then((r) => { if (!r.ok) return { count: 0 }; return r.json(); }),
      fetch("/api/property").then((r) => { if (!r.ok) return null; return r.json(); }),
      fetch("/api/stripe/connect/accounts").then((r) => { if (!r.ok) return { accounts: [] }; return r.json(); }),
    ]).then(([d, r, t, m, p, accountsRes]) => {
      setDash(d && !d.error ? d : null);
      setRooms(Array.isArray(r) ? r : []);
      setTasks(Array.isArray(t) ? t : []);
      setUnreadMessages(m?.count || 0);
      setProperty(p?.error ? null : p);
      const accounts = Array.isArray((accountsRes as { accounts?: unknown[] })?.accounts)
        ? ((accountsRes as { accounts: Array<{ charges_enabled?: boolean }> }).accounts)
        : [];
      setChargesEnabledAnywhere(accounts.some((a) => a.charges_enabled === true));
    }).catch((err) => {
      console.error("[home] Failed to load dashboard data:", err);
    }).finally(() => setLoading(false));
  }, [scope]);

  // Derived data — D-5: KPIs come from /api/dashboard (server-computed over ALL
  // bookings), not the old 20-row-capped client list. We keep the home's
  // semantic status filters on the (complete) today lists.
  const todayCheckIns = (dash?.todayCheckins ?? []).filter((b) => b.status === "confirmed" || b.status === "pending");
  const todayCheckOuts = (dash?.todayCheckouts ?? []).filter((b) => b.status === "checked-in");
  const occupancy = dash?.occupancy?.pct ?? 0;
  const overdueTasks = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < todayStr);
  const todayTasks = tasks.filter((t) => t.status !== "done" && t.due_date === todayStr);
  const pendingBookingsCount = dash?.pendingBookings ?? 0;

  const occupiedRoomIds = new Set(dash?.occupiedRoomIds ?? []);
  const cleaningRoomIds = new Set(dash?.cleaningRoomIds ?? []);
  function getRoomStatus(roomId: string) {
    if (occupiedRoomIds.has(roomId)) return "occupied";
    if (cleaningRoomIds.has(roomId)) return "cleaning";
    return "available";
  }

  // Colorblind-safe room status: states differ by FILL/SHAPE, hue is secondary.
  // Available  → hollow ring (border, transparent fill) — empty circle
  // Occupied   → solid filled dot                       — full circle
  // Cleaning   → solid dot + inset white ring (bullseye) — ringed circle
  // Grayscale: hollow / solid / solid-with-ring are distinct without any color.
  const roomStatusDot: Record<string, string> = {
    available: "border-2 border-green-600 bg-transparent",
    occupied:  "bg-destructive",
    cleaning:  "bg-primary ring-2 ring-white ring-offset-[1.5px] ring-offset-background",
  };

  // Count alerts
  const hasDepartures = todayCheckOuts.length > 0;

  // Onboarding checklist
  const settings = (property?.settings || {}) as Record<string, unknown>;
  const onboardingSteps = [
    { key: "property", label: t("home.setupProperty"), desc: t("home.setupPropertyDesc"), href: "/manager/settings/property", done: !!(property?.name && property?.address) },
    { key: "rooms", label: tu("home.addFirstRoom"), desc: t("home.addFirstRoomDesc"), href: "/manager/rooms", done: rooms.length > 0 },
    { key: "times", label: t("home.setTimes"), desc: t("home.setTimesDesc"), href: "/manager/settings/property", done: !!(settings.checkInTime && settings.checkOutTime) },
    { key: "branding", label: t("home.uploadLogo"), desc: t("home.uploadLogoDesc"), href: "/manager/settings/property", done: !!settings.logoUrl },
    { key: "guide", label: t("home.setupGuide"), desc: t("home.setupGuideDesc"), href: "/manager/settings/property", done: !!(settings.wifiName && settings.houseRules) },
  ];
  const completedSteps = onboardingSteps.filter((s) => s.done).length;
  const onboardingComplete = completedSteps === onboardingSteps.length;
  const onboardingDismissed = typeof window !== "undefined" && localStorage.getItem("onboarding-dismissed") === "true";
  const showOnboarding = !onboardingComplete && !onboardingDismissed && !loading;

  // Confetti on first onboarding completion
  const [showConfetti, setShowConfetti] = useState(false);
  useEffect(() => {
    if (onboardingComplete && !loading) {
      const celebrated = localStorage.getItem("onboarding-celebrated");
      if (!celebrated) {
        localStorage.setItem("onboarding-celebrated", "true");
        requestAnimationFrame(() => setShowConfetti(true));
      }
    }
  }, [onboardingComplete, loading]);

  if (loading) {
    return (
      <div className="p-2 lg:p-0 space-y-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-40" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
        {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
      </div>
    );
  }

  return (
    <div className="p-2 lg:p-0 space-y-6">
      <PendingReviewsWidget />
      <Confetti active={showConfetti} />

      <PageHeader icon={Home} title={`${t(getGreetingKey() as Parameters<typeof t>[0])} 👋`} subtitle={formatToday()} />

      {/* Push permission prompt — shown once to hosts who haven't enabled browser notifications */}
      <PushPermissionPrompt />

      {/* Onboarding checklist */}
      {showOnboarding && (
        <Card className="border-2 border-primary/20 bg-primary/5">
          <CardContent>
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-primary" />
                <div>
                  <h3 className="font-semibold text-foreground text-sm">{t("home.getStarted")}</h3>
                  <p className="text-sm text-muted-foreground">{t("home.stepsCompleted").replace("{done}", String(completedSteps)).replace("{total}", String(onboardingSteps.length))}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={() => { localStorage.setItem("onboarding-dismissed", "true"); window.location.reload(); }}
              >
                {t("home.dismiss")}
              </Button>
            </div>

            {/* Progress */}
            <div className="flex gap-1.5 mb-4">
              {onboardingSteps.map((step) => (
                <div key={step.key} className={cn("flex-1 h-1.5 rounded-full", step.done ? "bg-primary" : "bg-border")} />
              ))}
            </div>

            {/* Steps */}
            <div className="space-y-1">
              {onboardingSteps.map((step) => (
                <button
                  key={step.key}
                  onClick={() => router.push(step.href)}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                    step.done ? "opacity-60" : "hover:bg-background"
                  )}
                >
                  {step.done ? (
                    <CheckCircle2 size={20} className="text-primary shrink-0" />
                  ) : (
                    <Circle size={20} className="text-muted-foreground shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className={cn("text-sm font-medium", step.done ? "line-through text-muted-foreground" : "text-foreground")}>
                      {step.label}
                    </div>
                    <div className="text-xs text-muted-foreground">{step.desc}</div>
                  </div>
                  {!step.done && <ChevronRight size={16} className="text-muted-foreground shrink-0" />}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alerts */}
      {property && chargesEnabledAnywhere === false && (
        <Alert variant="warning" className="items-start">
          <AlertCircle size={16} className="mt-0.5" />
          <div className="flex-1 space-y-2">
            <AlertTitle>{t("home.payoutsRequired")}</AlertTitle>
            <AlertDescription>{t("home.payoutsRequiredDesc")}</AlertDescription>
            <Button type="button" size="sm" variant="outline" onClick={() => router.push("/manager/settings/payouts")}>
              {t("home.payoutsSetupCta")}
            </Button>
          </div>
        </Alert>
      )}
      {overdueTasks.length > 0 && (
        <Alert variant="destructive" className="items-start">
          <AlertCircle size={16} className="mt-0.5" />
          <div className="flex-1 space-y-2">
            <AlertTitle>
              {overdueTasks.length === 1
                ? t("home.overdueTasksTitleOne")
                : t("home.overdueTasksTitle").replace("{count}", String(overdueTasks.length))}
            </AlertTitle>
            <AlertDescription>{t("home.overdueTasksDesc")}</AlertDescription>
            <Button type="button" size="sm" variant="outline" onClick={() => router.push("/manager/tasks")}>
              {t("home.overdueTasksCta")}
            </Button>
          </div>
        </Alert>
      )}
      {pendingBookingsCount > 0 && (
        <Alert variant="warning" className="items-start">
          <AlertCircle size={16} className="mt-0.5" />
          <div className="flex-1 space-y-2">
            <AlertTitle>
              {pendingBookingsCount === 1
                ? t("home.pendingBookingsTitleOne")
                : t("home.pendingBookingsTitle").replace("{count}", String(pendingBookingsCount))}
            </AlertTitle>
            <AlertDescription>{tu("home.pendingBookingsDesc")}</AlertDescription>
            <Button type="button" size="sm" variant="outline" onClick={() => router.push("/manager/bookings?status=pending")}>
              {t("home.pendingBookingsCta")}
            </Button>
          </div>
        </Alert>
      )}

      {/* Quick stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="overflow-hidden transition-colors hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring">
          <button onClick={() => router.push("/manager/bookings")} className="w-full text-left focus:outline-none">
            <CardContent>
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <LogIn size={14} />
                <span className="text-xs font-medium">{t("home.checkIns")}</span>
              </div>
              <div className="text-2xl font-bold text-foreground"><CountUp value={todayCheckIns.length} /></div>
            </CardContent>
          </button>
        </Card>
        <Card className="overflow-hidden transition-colors hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring">
          <button onClick={() => router.push("/manager/bookings")} className="w-full text-left focus:outline-none">
            <CardContent>
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <LogOut size={14} />
                <span className="text-xs font-medium">{t("home.checkOuts")}</span>
              </div>
              <div className="text-2xl font-bold text-foreground"><CountUp value={todayCheckOuts.length} /></div>
            </CardContent>
          </button>
        </Card>
        <Card className="overflow-hidden transition-colors hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring">
          <button onClick={() => router.push("/manager/inbox")} className="w-full text-left focus:outline-none">
            <CardContent>
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <MessageCircle size={14} />
                <span className="text-xs font-medium">{t("home.messages")}</span>
              </div>
              <div className="text-2xl font-bold text-foreground"><CountUp value={unreadMessages} /></div>
            </CardContent>
          </button>
        </Card>
        <Card className="overflow-hidden transition-colors hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring">
          <button onClick={() => router.push("/manager/stats")} className="w-full text-left focus:outline-none">
            <CardContent>
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <TrendingUp size={14} />
                <span className="text-xs font-medium">{t("home.occupancy")}</span>
              </div>
              <div className="text-2xl font-bold text-foreground"><CountUp value={occupancy} suffix="%" /></div>
            </CardContent>
          </button>
        </Card>
      </div>

      {/* Today's arrivals — traffic-light check-in status widget */}
      <TodayArrivalsWidget />

      {/* Departures */}
      {hasDepartures && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LogOut size={16} className="text-primary" />
                <CardTitle className="text-base">{t("home.departingToday")}</CardTitle>
                <Badge variant="secondary">{todayCheckOuts.length}</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-0 divide-y divide-border">
            {todayCheckOuts.map((b) => (
              <button
                key={b.id}
                onClick={() => router.push(`/manager/bookings/${b.id}`)}
                className="flex items-center gap-3 py-3 w-full text-left hover:bg-muted/30 transition-colors -mx-card-current px-card-current"
              >
                <div className="h-10 w-10 rounded-full bg-accent flex items-center justify-center shrink-0 text-sm font-bold text-accent-foreground">
                  {(b.guests?.name || "G").split(" ").map((n: string) => n[0]).join("")}
                </div>
                <div className="min-w-0">
                  <div className="font-medium text-foreground truncate">{b.guests?.name || "Guest"}</div>
                  <div className="text-sm text-muted-foreground flex items-center gap-1.5">
                    {b.rooms?.name || "Room"}
                    {isMulti && b.rooms?.property_id && (
                      <PropertyBadge propertyId={b.rooms.property_id} propertyName={properties.find(p => p.id === b.rooms?.property_id)?.name} />
                    )}
                  </div>
                </div>
                <div className="ml-3">
                  <Badge variant="warning">{t("home.checkOut")}</Badge>
                </div>
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Two column: Room status + Tasks */}
      <div className="lg:grid lg:grid-cols-2 lg:gap-6 space-y-6 lg:space-y-0">
        {/* Room status — compact dots */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BedDouble size={16} className="text-primary" />
                <CardTitle className="text-base">{tu("home.roomStatus")}</CardTitle>
              </div>
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => router.push("/manager/rooms")}>
                {t("home.manage")} <ChevronRight size={14} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {rooms.filter((r) => r.active).map((room) => {
                const status = getRoomStatus(room.id);
                return (
                  <div key={room.id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
                    <span
                      className={cn("h-3 w-3 rounded-full shrink-0", roomStatusDot[status])}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-foreground truncate">{room.name}</span>
                  </div>
                );
              })}
            </div>
            {/* Legend — mirrors dot shapes so color is never the sole channel */}
            <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full shrink-0 border-2 border-green-600 bg-transparent" aria-hidden="true" />
                {t("home.available")}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full shrink-0 bg-destructive" aria-hidden="true" />
                {t("home.occupied")}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full shrink-0 bg-primary ring-2 ring-white ring-offset-[1.5px] ring-offset-background" aria-hidden="true" />
                {t("home.cleaning")}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tasks to do */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardList size={16} className="text-primary" />
                <CardTitle className="text-base">{t("home.tasks")}</CardTitle>
                {(overdueTasks.length + todayTasks.length) > 0 && (
                  <Badge variant={overdueTasks.length > 0 ? "destructive" : "secondary"}>
                    {overdueTasks.length + todayTasks.length}
                  </Badge>
                )}
              </div>
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => router.push("/manager/tasks")}>
                {t("home.allTasks")} <ChevronRight size={14} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {overdueTasks.length === 0 && todayTasks.length === 0 ? (
              <div className="text-center text-sm text-muted-foreground">
                {t("home.allCaughtUp")}
              </div>
            ) : (
              <div className="space-y-2">
                {[...overdueTasks, ...todayTasks].slice(0, 5).map((task) => {
                  const isOverdue = task.due_date && task.due_date < todayStr;
                  return (
                    <div key={task.id} className="flex items-start gap-3">
                      <TaskCheckbox id={task.id} status={task.status} />
                      <div className="flex-1 min-w-0">
                        <div className={cn("text-sm font-medium", task.status === "done" ? "line-through text-muted-foreground" : "text-foreground")}>
                          {task.description}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          {isOverdue && <Badge variant="destructive" className="text-xs px-1.5 py-0">{t("home.overdue")}</Badge>}
                          {task.assignee && <span className="text-xs text-muted-foreground">{task.assignee}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {(overdueTasks.length + todayTasks.length) > 5 && (
                  <button onClick={() => router.push("/manager/tasks")} className="text-xs text-primary hover:underline pt-1">
                    {t("home.andMore").replace("{count}", String(overdueTasks.length + todayTasks.length - 5))}
                  </button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
