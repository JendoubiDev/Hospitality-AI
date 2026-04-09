import KpiCard from "@/components/manager/KpiCard";
import StatusBadge from "@/components/manager/StatusBadge";
import { TaskCheckbox } from "./task-checkbox";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Euro, Percent, LogIn, LogOut, Activity, BedDouble, ClipboardList } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const todayStr = new Date().toISOString().split("T")[0];

  const [bookingsRes, roomsRes, tasksRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("*, rooms(name, emoji, photos), guests(name)")
      .order("created_at", { ascending: false }),
    supabase.from("rooms").select("*").eq("active", true),
    supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const bookings = bookingsRes.data ?? [];
  const rooms = roomsRes.data ?? [];
  const tasks = tasksRes.data ?? [];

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

  return (
    <div className="p-4 lg:p-0 space-y-8">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon={<Euro size={18} />}
          label="Revenue"
          value={`€${todayRevenue}`}
          subtitle="Today"
        />
        <KpiCard
          icon={<Percent size={18} />}
          label="Occupancy"
          value={`${occupancy}%`}
          subtitle={`${checkedIn.length} of ${rooms.length} rooms`}
        />
        <KpiCard
          icon={<LogIn size={18} />}
          label="Check-ins"
          value={`${todayCheckIns.length}`}
          subtitle="Today"
        />
        <KpiCard
          icon={<LogOut size={18} />}
          label="Check-outs"
          value={`${todayCheckOuts.length}`}
          subtitle="Today"
        />
      </div>

      {/* Main content grid */}
      <div className="lg:grid lg:grid-cols-3 lg:gap-6 space-y-8 lg:space-y-0">
        {/* Today's Activity */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-primary" />
              <CardTitle className="text-base">Today&apos;s Activity</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {todayActivity.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground text-base">
                No activity today yet
              </div>
            ) : (
              <div className="space-y-4">
                {todayActivity.map((b) => (
                  <div key={b.id} className="flex items-center gap-4">
                    {b.rooms?.photos?.[0] ? (
                      <div className="h-10 w-10 rounded-lg overflow-hidden shrink-0">
                        <img src={b.rooms.photos[0]} alt={b.rooms?.name || "Room"} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        <BedDouble size={18} className="text-muted-foreground" />
                      </div>
                    )}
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
              <CardTitle className="text-base">Room Status</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {rooms.map((room) => {
                const status = getRoomStatus(room.id);
                return (
                  <div key={room.id} className="flex items-center gap-4">
                    {room.photos?.[0] ? (
                      <div className="h-10 w-10 rounded-lg overflow-hidden shrink-0">
                        <img src={room.photos[0]} alt={room.name} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        <BedDouble size={18} className="text-muted-foreground" />
                      </div>
                    )}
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
              <CardTitle className="text-base">Tasks</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {tasks.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground text-base">
                No tasks yet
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
