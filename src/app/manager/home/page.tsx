"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";
import KpiCard from "@/components/manager/KpiCard";
import StatusBadge from "@/components/manager/StatusBadge";
import { TaskCheckbox } from "./task-checkbox";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Euro, Percent, LogIn, LogOut, Activity, BedDouble, ClipboardList } from "lucide-react";

type Booking = {
  id: string;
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
};

export default function HomePage() {
  const { t } = useI18n();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const todayStr = new Date().toISOString().split("T")[0];

  useEffect(() => {
    fetch("/api/bookings-list")
      .then((r) => r.json())
      .then((data) => setBookings(Array.isArray(data) ? data : []))
      .catch(() => {});

    fetch("/api/rooms?all=true")
      .then((r) => r.json())
      .then((data) => setRooms(Array.isArray(data) ? data : []))
      .catch(() => {});

    fetch("/api/tasks")
      .then((r) => r.json())
      .then((data) => setTasks(Array.isArray(data) ? data.slice(0, 5) : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const todayCheckIns = bookings.filter(
    (b) => b.check_in === todayStr && b.status === "confirmed"
  );
  const todayCheckOuts = bookings.filter((b) => b.check_out === todayStr);
  const checkedIn = bookings.filter((b) => b.status === "checked-in");
  const todayRevenue = bookings
    .filter((b) => b.check_in === todayStr)
    .reduce((s, b) => s + Number(b.total), 0);
  const occupancy =
    rooms.length > 0
      ? Math.round((checkedIn.length / rooms.length) * 100)
      : 0;

  const todayActivity = bookings
    .filter(
      (b) =>
        b.check_in === todayStr ||
        b.check_out === todayStr ||
        b.status === "checked-in"
    )
    .slice(0, 4);

  function getRoomStatus(roomId: string) {
    if (bookings.some((b) => b.room_id === roomId && b.status === "checked-in"))
      return "occupied";
    if (
      bookings.some(
        (b) =>
          b.room_id === roomId &&
          b.status === "checked-out" &&
          b.check_out === todayStr
      )
    )
      return "cleaning";
    return "available";
  }

  const statusVariantMap: Record<string, "default" | "success" | "warning"> = {
    occupied: "default",
    available: "success",
    cleaning: "warning",
  };
  const priorityColors = {
    high: "text-red-500",
    medium: "text-yellow-500",
    low: "text-green-500",
  };

  if (loading) {
    return (
      <div className="p-4 lg:p-0 space-y-8">
        <div>
          <Skeleton className="h-6 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}><CardContent className="p-5 space-y-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-8 w-20" /><Skeleton className="h-3 w-12" /></CardContent></Card>
          ))}
        </div>
        <div className="lg:grid lg:grid-cols-3 lg:gap-6 space-y-8 lg:space-y-0">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}><CardContent className="p-5 space-y-4">{Array.from({ length: 3 }).map((_, j) => (<Skeleton key={j} className="h-10 w-full" />))}</CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-0 space-y-8">
      {/* Welcome */}
      <div>
        <h1 className="text-xl font-bold text-foreground">{t("home.welcome")}</h1>
        <p className="text-sm text-muted-foreground">{t("home.subtitle")}</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon={<Euro size={18} />}
          label={t("home.revenue")}
          value={`€${todayRevenue}`}
          subtitle={t("home.today")}
        />
        <KpiCard
          icon={<Percent size={18} />}
          label={t("home.occupancy")}
          value={`${occupancy}%`}
          subtitle={`${checkedIn.length} of ${rooms.length} rooms`}
        />
        <KpiCard
          icon={<LogIn size={18} />}
          label={t("home.checkIns")}
          value={`${todayCheckIns.length}`}
          subtitle={t("home.today")}
        />
        <KpiCard
          icon={<LogOut size={18} />}
          label={t("home.checkOuts")}
          value={`${todayCheckOuts.length}`}
          subtitle={t("home.today")}
        />
      </div>

      {/* Main content grid */}
      <div className="lg:grid lg:grid-cols-3 lg:gap-6 space-y-8 lg:space-y-0">
        {/* Today's Activity */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-primary" />
              <CardTitle className="text-base">{t("home.todayActivity")}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {todayActivity.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground text-base">
                {t("home.noActivity")}
              </div>
            ) : (
              <div className="space-y-4">
                {todayActivity.map((b) => (
                  <div key={b.id} className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                      {(b.guests?.name || "G").split(" ").map((n: string) => n[0]).join("")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-card-foreground text-base truncate">
                        {b.guests?.name || "Guest"}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {b.rooms?.name || "Room"}
                      </div>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Room Status */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <BedDouble size={16} className="text-primary" />
              <CardTitle className="text-base">{t("home.roomStatus")}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {rooms.map((room) => {
                const status = getRoomStatus(room.id);
                return (
                  <div key={room.id} className="flex items-center gap-4">
                    <div className="flex-1">
                      <div className="font-medium text-card-foreground text-base">
                        {room.name}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {room.type} · {room.size_sqm}m²
                      </div>
                    </div>
                    <Badge variant={statusVariantMap[status]}>
                      {status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Tasks */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <ClipboardList size={16} className="text-primary" />
              <CardTitle className="text-base">{t("home.tasks")}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {tasks.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground text-base">
                {t("home.noTasks")}
              </div>
            ) : (
              <div className="space-y-4">
                {tasks.map((task) => (
                  <div key={task.id} className="flex items-start gap-4">
                    <TaskCheckbox id={task.id} status={task.status} />
                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-base font-medium ${
                          task.status === "done"
                            ? "line-through text-muted-foreground"
                            : "text-card-foreground"
                        }`}
                      >
                        {task.description}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {task.assignee && (
                          <span className="text-xs text-muted-foreground">
                            {task.assignee}
                          </span>
                        )}
                        <span
                          className={`text-xs font-medium ${priorityColors[task.priority as keyof typeof priorityColors] || "text-muted-foreground"}`}
                        >
                          {task.priority}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Footer */}
      <div className="text-center text-xs text-muted-foreground pb-4">
        {bookings.length} total booking{bookings.length !== 1 ? "s" : ""}
      </div>
    </div>
  );
}
