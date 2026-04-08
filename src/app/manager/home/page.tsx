import KpiCard from "@/components/manager/KpiCard";
import StatusBadge from "@/components/manager/StatusBadge";
import { TaskCheckbox } from "./task-checkbox";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Euro, Percent, LogIn, LogOut } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const todayStr = new Date().toISOString().split("T")[0];

  // Fetch all data in parallel
  const [bookingsRes, roomsRes, tasksRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("*, rooms(name, emoji), guests(name)")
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

  // Active bookings for today's activity
  const todayActivity = bookings
    .filter(
      (b) =>
        b.check_in === todayStr ||
        b.check_out === todayStr ||
        b.status === "checked-in"
    )
    .slice(0, 4);

  // Room status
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
    <div className="p-4 space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          icon={<Euro size={16} />}
          label="Today's Revenue"
          value={`€${todayRevenue}`}
        />
        <KpiCard
          icon={<Percent size={16} />}
          label="Occupancy"
          value={`${occupancy}%`}
          subtitle={`${checkedIn.length}/${rooms.length} rooms`}
        />
        <KpiCard
          icon={<LogIn size={16} />}
          label="Check-ins"
          value={`${todayCheckIns.length}`}
          subtitle="Today"
        />
        <KpiCard
          icon={<LogOut size={16} />}
          label="Check-outs"
          value={`${todayCheckOuts.length}`}
          subtitle="Today"
        />
      </div>

      <Separator />

      <div className="lg:grid lg:grid-cols-3 lg:gap-6 space-y-6 lg:space-y-0">
      {/* Today's Activity */}
      <section>
        <h2 className="text-lg font-semibold text-foreground mb-3">
          Today&apos;s Activity
        </h2>
        {todayActivity.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground text-sm">
              No activity today yet
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {todayActivity.map((b) => (
              <Card key={b.id}>
                <CardContent className="flex items-center gap-3 p-3">
                  <span className="text-2xl">{b.rooms?.emoji || "🏠"}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-card-foreground text-sm truncate">
                      {b.guests?.name || "Guest"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {b.rooms?.name || "Room"}
                    </div>
                  </div>
                  <StatusBadge status={b.status} />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Room Status */}
      <section>
        <h2 className="text-lg font-semibold text-foreground mb-3">
          Room Status
        </h2>
        <div className="space-y-2">
          {rooms.map((room) => {
            const status = getRoomStatus(room.id);
            return (
              <Card key={room.id}>
                <CardContent className="flex items-center gap-3 p-3">
                  <span className="text-2xl">{room.emoji || "🏠"}</span>
                  <div className="flex-1">
                    <div className="font-medium text-card-foreground text-sm">
                      {room.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {room.type} · {room.size_sqm}m²
                    </div>
                  </div>
                  <Badge variant={statusVariantMap[status]}>
                    {status}
                  </Badge>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Tasks */}
      <section>
        <h2 className="text-lg font-semibold text-foreground mb-3">Tasks</h2>
        {tasks.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground text-sm">
              No tasks yet
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {tasks.map((task) => (
              <Card key={task.id}>
                <CardContent className="flex items-start gap-3 p-3">
                  <TaskCheckbox id={task.id} status={task.status} />
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-sm font-medium ${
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
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
      </div>

      {/* Total bookings */}
      <div className="text-center text-xs text-muted-foreground pb-4">
        {bookings.length} total booking{bookings.length !== 1 ? "s" : ""}
      </div>
    </div>
  );
}
