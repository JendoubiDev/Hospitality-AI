"use client";

import { useState, useEffect } from "react";
import { localISODate } from "@/lib/utils/local-date";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import StatusBadge from "@/components/manager/StatusBadge";
import { TaskCheckbox } from "./task-checkbox";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  LogIn,
  LogOut,
  BedDouble,
  ClipboardList,
  MessageCircle,
  AlertCircle,
  ChevronRight,
  CalendarCheck,
  TrendingUp,
  CheckCircle2,
  Circle,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/manager/CountUp";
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
  rooms?: { name: string; emoji?: string; photos?: string[] };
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
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [property, setProperty] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  const todayStr = localISODate(new Date());

  useEffect(() => {
    Promise.all([
      fetch("/api/bookings-list").then((r) => { if (!r.ok) throw new Error(`bookings-list: ${r.status}`); return r.json(); }),
      fetch("/api/rooms?all=true").then((r) => { if (!r.ok) throw new Error(`rooms: ${r.status}`); return r.json(); }),
      fetch("/api/tasks").then((r) => { if (!r.ok) throw new Error(`tasks: ${r.status}`); return r.json(); }),
      fetch("/api/messages/unread").then((r) => { if (!r.ok) return { count: 0 }; return r.json(); }),
      fetch("/api/property").then((r) => { if (!r.ok) return null; return r.json(); }),
    ]).then(([b, r, t, m, p]) => {
      setBookings(Array.isArray(b?.data) ? b.data : Array.isArray(b) ? b : []);
      setRooms(Array.isArray(r) ? r : []);
      setTasks(Array.isArray(t) ? t : []);
      setUnreadMessages(m?.count || 0);
      setProperty(p?.error ? null : p);
    }).catch((err) => {
      console.error("[home] Failed to load dashboard data:", err);
    }).finally(() => setLoading(false));
  }, []);

  // Derived data
  const todayCheckIns = bookings.filter((b) => b.check_in === todayStr && (b.status === "confirmed" || b.status === "pending"));
  const todayCheckOuts = bookings.filter((b) => b.check_out === todayStr && b.status === "checked-in");
  const checkedIn = bookings.filter((b) => b.status === "checked-in");
  const occupancy = rooms.length > 0 ? Math.round((checkedIn.length / rooms.length) * 100) : 0;
  const overdueTasks = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < todayStr);
  const todayTasks = tasks.filter((t) => t.status !== "done" && t.due_date === todayStr);
  const pendingBookings = bookings.filter((b) => b.status === "pending");

  function getRoomStatus(roomId: string) {
    if (bookings.some((b) => b.room_id === roomId && b.status === "checked-in")) return "occupied";
    if (bookings.some((b) => b.room_id === roomId && b.status === "checked-out" && b.check_out === todayStr)) return "cleaning";
    return "available";
  }

  const roomStatusColors: Record<string, string> = {
    occupied: "bg-destructive",
    cleaning: "bg-primary",
    available: "bg-green-600",
  };

  // Count alerts
  const hasArrivals = todayCheckIns.length > 0;
  const hasDepartures = todayCheckOuts.length > 0;

  // Onboarding checklist
  const settings = (property?.settings || {}) as Record<string, unknown>;
  const onboardingSteps = [
    { key: "property", label: t("home.setupProperty"), desc: t("home.setupPropertyDesc"), href: "/manager/settings/property", done: !!(property?.name && property?.address) },
    { key: "rooms", label: t("home.addFirstRoom"), desc: t("home.addFirstRoomDesc"), href: "/manager/rooms", done: rooms.length > 0 },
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
      <Confetti active={showConfetti} />

      {/* Greeting */}
      <div>
        <h1 className="text-xl font-bold text-foreground">{t(getGreetingKey() as Parameters<typeof t>[0])} 👋</h1>
        <p className="text-sm text-muted-foreground">{formatToday()}</p>
      </div>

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
      {property && property.stripe_charges_enabled === false && (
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
      {pendingBookings.length > 0 && (
        <Alert variant="warning" className="items-start">
          <AlertCircle size={16} className="mt-0.5" />
          <div className="flex-1 space-y-2">
            <AlertTitle>
              {pendingBookings.length === 1
                ? t("home.pendingBookingsTitleOne")
                : t("home.pendingBookingsTitle").replace("{count}", String(pendingBookings.length))}
            </AlertTitle>
            <AlertDescription>{t("home.pendingBookingsDesc")}</AlertDescription>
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

      {/* Arrivals */}
      {hasArrivals && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LogIn size={16} className="text-primary" />
                <CardTitle className="text-base">{t("home.arrivingToday")}</CardTitle>
                <Badge variant="secondary">{todayCheckIns.length}</Badge>
              </div>
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => router.push("/manager/bookings")}>
                {t("home.viewAll")} <ChevronRight size={14} />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-0 divide-y divide-border">
            {todayCheckIns.map((b) => (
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
                  <div className="text-sm text-muted-foreground">{b.rooms?.name || "Room"}</div>
                </div>
                <div className="ml-3">
                  <StatusBadge status={b.status} />
                </div>
              </button>
            ))}
          </CardContent>
        </Card>
      )}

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
                  <div className="text-sm text-muted-foreground">{b.rooms?.name || "Room"}</div>
                </div>
                <div className="ml-3">
                  <Badge variant="warning">{t("home.checkOut")}</Badge>
                </div>
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* No arrivals/departures */}
      {!hasArrivals && !hasDepartures && (
        <Card>
          <CardContent className="text-center">
            <CalendarCheck size={32} className="mx-auto text-muted-foreground/30 mb-2" />
            <p className="text-sm text-muted-foreground">{t("home.noArrivals")}</p>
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
                <CardTitle className="text-base">{t("home.roomStatus")}</CardTitle>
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
                    <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", roomStatusColors[status])} />
                    <span className="text-sm font-medium text-foreground truncate">{room.name}</span>
                  </div>
                );
              })}
            </div>
            {/* Legend */}
            <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-green-600" /> {t("home.available")}</div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-destructive" /> {t("home.occupied")}</div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> {t("home.cleaning")}</div>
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
