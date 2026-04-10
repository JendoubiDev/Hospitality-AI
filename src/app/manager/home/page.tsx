"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import StatusBadge from "@/components/manager/StatusBadge";
import { TaskCheckbox } from "./task-checkbox";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
} from "lucide-react";
import { cn } from "@/lib/utils";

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

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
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
  const [loading, setLoading] = useState(true);

  const todayStr = new Date().toISOString().split("T")[0];

  useEffect(() => {
    Promise.all([
      fetch("/api/bookings-list").then((r) => r.json()),
      fetch("/api/rooms?all=true").then((r) => r.json()),
      fetch("/api/tasks").then((r) => r.json()),
      fetch("/api/messages/unread").then((r) => r.json()),
    ]).then(([b, r, t, m]) => {
      setBookings(Array.isArray(b) ? b : []);
      setRooms(Array.isArray(r) ? r : []);
      setTasks(Array.isArray(t) ? t : []);
      setUnreadMessages(m?.count || 0);
    }).catch(() => {})
      .finally(() => setLoading(false));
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
    occupied: "bg-primary",
    cleaning: "bg-amber-500",
    available: "bg-green-500",
  };

  // Count alerts
  const alertCount = overdueTasks.length + pendingBookings.length;
  const hasArrivals = todayCheckIns.length > 0;
  const hasDepartures = todayCheckOuts.length > 0;

  if (loading) {
    return (
      <div className="p-4 lg:p-0 space-y-6">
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
    <div className="p-4 lg:p-0 space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-xl font-bold text-foreground">{getGreeting()} 👋</h1>
        <p className="text-sm text-muted-foreground">{formatToday()}</p>
      </div>

      {/* Alerts */}
      {overdueTasks.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle size={16} />
          <AlertDescription>
            {overdueTasks.length} overdue task{overdueTasks.length !== 1 ? "s" : ""} need attention
          </AlertDescription>
        </Alert>
      )}
      {pendingBookings.length > 0 && (
        <Alert>
          <AlertDescription>
            {pendingBookings.length} booking{pendingBookings.length !== 1 ? "s" : ""} waiting for confirmation
          </AlertDescription>
        </Alert>
      )}

      {/* Quick stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button onClick={() => router.push("/manager/bookings")} className="text-left rounded-xl border border-border bg-card p-4 hover:bg-muted/50 transition-colors">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <LogIn size={14} />
            <span className="text-xs font-medium">{t("home.checkIns")}</span>
          </div>
          <div className="text-2xl font-bold text-foreground">{todayCheckIns.length}</div>
        </button>
        <button onClick={() => router.push("/manager/bookings")} className="text-left rounded-xl border border-border bg-card p-4 hover:bg-muted/50 transition-colors">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <LogOut size={14} />
            <span className="text-xs font-medium">{t("home.checkOuts")}</span>
          </div>
          <div className="text-2xl font-bold text-foreground">{todayCheckOuts.length}</div>
        </button>
        <button onClick={() => router.push("/manager/inbox")} className="text-left rounded-xl border border-border bg-card p-4 hover:bg-muted/50 transition-colors">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <MessageCircle size={14} />
            <span className="text-xs font-medium">Messages</span>
          </div>
          <div className="text-2xl font-bold text-foreground">{unreadMessages}</div>
        </button>
        <button onClick={() => router.push("/manager/stats")} className="text-left rounded-xl border border-border bg-card p-4 hover:bg-muted/50 transition-colors">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <TrendingUp size={14} />
            <span className="text-xs font-medium">{t("home.occupancy")}</span>
          </div>
          <div className="text-2xl font-bold text-foreground">{occupancy}%</div>
        </button>
      </div>

      {/* Arrivals */}
      {hasArrivals && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LogIn size={16} className="text-green-600" />
                <CardTitle className="text-base">Arriving today</CardTitle>
                <Badge variant="secondary">{todayCheckIns.length}</Badge>
              </div>
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => router.push("/manager/bookings")}>
                View all <ChevronRight size={14} />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-0 divide-y divide-border">
            {todayCheckIns.map((b) => (
              <button
                key={b.id}
                onClick={() => router.push(`/manager/bookings/${b.id}`)}
                className="flex items-center gap-3 py-3 w-full text-left hover:bg-muted/30 transition-colors -mx-6 px-6"
              >
                <div className="h-10 w-10 rounded-full bg-green-500/10 flex items-center justify-center shrink-0 text-sm font-bold text-green-700">
                  {(b.guests?.name || "G").split(" ").map((n: string) => n[0]).join("")}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground truncate">{b.guests?.name || "Guest"}</div>
                  <div className="text-sm text-muted-foreground">{b.rooms?.name || "Room"}</div>
                </div>
                <StatusBadge status={b.status} />
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Departures */}
      {hasDepartures && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LogOut size={16} className="text-amber-600" />
                <CardTitle className="text-base">Departing today</CardTitle>
                <Badge variant="secondary">{todayCheckOuts.length}</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-0 divide-y divide-border">
            {todayCheckOuts.map((b) => (
              <button
                key={b.id}
                onClick={() => router.push(`/manager/bookings/${b.id}`)}
                className="flex items-center gap-3 py-3 w-full text-left hover:bg-muted/30 transition-colors -mx-6 px-6"
              >
                <div className="h-10 w-10 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0 text-sm font-bold text-amber-700">
                  {(b.guests?.name || "G").split(" ").map((n: string) => n[0]).join("")}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground truncate">{b.guests?.name || "Guest"}</div>
                  <div className="text-sm text-muted-foreground">{b.rooms?.name || "Room"}</div>
                </div>
                <Badge variant="warning">Check out</Badge>
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {/* No arrivals/departures */}
      {!hasArrivals && !hasDepartures && (
        <Card>
          <CardContent className="py-8 text-center">
            <CalendarCheck size={32} className="mx-auto text-muted-foreground/30 mb-2" />
            <p className="text-sm text-muted-foreground">No arrivals or departures today</p>
          </CardContent>
        </Card>
      )}

      {/* Two column: Room status + Tasks */}
      <div className="lg:grid lg:grid-cols-2 lg:gap-6 space-y-6 lg:space-y-0">
        {/* Room status — compact dots */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BedDouble size={16} className="text-primary" />
                <CardTitle className="text-base">{t("home.roomStatus")}</CardTitle>
              </div>
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => router.push("/manager/rooms")}>
                Manage <ChevronRight size={14} />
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
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-green-500" /> Available</div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> Occupied</div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" /> Cleaning</div>
            </div>
          </CardContent>
        </Card>

        {/* Tasks to do */}
        <Card>
          <CardHeader className="pb-3">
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
                All tasks <ChevronRight size={14} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {overdueTasks.length === 0 && todayTasks.length === 0 ? (
              <div className="py-4 text-center text-sm text-muted-foreground">
                All caught up! No tasks due today.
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
                          {isOverdue && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Overdue</Badge>}
                          {task.assignee && <span className="text-xs text-muted-foreground">{task.assignee}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
