import KpiCard from "@/components/manager/KpiCard";
import StatusBadge from "@/components/manager/StatusBadge";
import { MOCK_BOOKINGS, MOCK_ROOMS, MOCK_TASKS, getRoomStatus } from "@/lib/mock-data";

export default function HomePage() {
  const todayStr = new Date().toISOString().split("T")[0];
  const todayCheckIns = MOCK_BOOKINGS.filter((b) => b.check_in === todayStr && b.status === "confirmed");
  const todayCheckOuts = MOCK_BOOKINGS.filter((b) => b.check_out === todayStr);
  const checkedIn = MOCK_BOOKINGS.filter((b) => b.status === "checked-in");
  const todayRevenue = MOCK_BOOKINGS.filter((b) => b.check_in === todayStr).reduce((s, b) => s + b.total, 0);
  const occupancy = Math.round((checkedIn.length / MOCK_ROOMS.length) * 100);

  return (
    <div className="p-4 space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3">
        <KpiCard icon="💰" label="Today's Revenue" value={`€${todayRevenue || 847}`} subtitle="+12% vs last week" />
        <KpiCard icon="📊" label="Occupancy" value={`${occupancy || 67}%`} subtitle={`${checkedIn.length}/${MOCK_ROOMS.length} rooms`} />
        <KpiCard icon="🚪" label="Check-ins" value={`${todayCheckIns.length || 2}`} subtitle="Today" />
        <KpiCard icon="👋" label="Check-outs" value={`${todayCheckOuts.length || 1}`} subtitle="Today" />
      </div>

      {/* Today's Activity */}
      <section>
        <h2 className="text-lg font-semibold text-foreground mb-3">Today&apos;s Activity</h2>
        <div className="space-y-2">
          {MOCK_BOOKINGS.filter((b) => b.check_in === todayStr || b.check_out === todayStr || b.status === "checked-in")
            .slice(0, 4)
            .map((b) => (
              <div key={b.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                <span className="text-2xl">{b.room_emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-card-foreground text-sm truncate">{b.guest_name}</div>
                  <div className="text-xs text-muted-foreground">{b.room_name}</div>
                </div>
                <StatusBadge status={b.status} />
              </div>
            ))}
        </div>
      </section>

      {/* Room Status */}
      <section>
        <h2 className="text-lg font-semibold text-foreground mb-3">Room Status</h2>
        <div className="space-y-2">
          {MOCK_ROOMS.map((room) => {
            const status = getRoomStatus(room.id);
            const colors = { occupied: "bg-primary/10 text-primary", available: "bg-green-100 text-green-700", cleaning: "bg-yellow-100 text-yellow-700" };
            return (
              <div key={room.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                <span className="text-2xl">{room.emoji}</span>
                <div className="flex-1">
                  <div className="font-medium text-card-foreground text-sm">{room.name}</div>
                  <div className="text-xs text-muted-foreground">{room.type} · {room.size_sqm}m²</div>
                </div>
                <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize ${colors[status]}`}>
                  {status}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tasks */}
      <section>
        <h2 className="text-lg font-semibold text-foreground mb-3">Tasks</h2>
        <div className="space-y-2">
          {MOCK_TASKS.map((task) => {
            const priorityColors = { high: "text-red-500", medium: "text-yellow-500", low: "text-green-500" };
            return (
              <div key={task.id} className="flex items-start gap-3 rounded-xl border border-border bg-card p-3">
                <div className={`mt-0.5 h-5 w-5 rounded-md border-2 flex items-center justify-center text-xs ${task.status === "done" ? "bg-primary border-primary text-primary-foreground" : "border-border"}`}>
                  {task.status === "done" && "✓"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium ${task.status === "done" ? "line-through text-muted-foreground" : "text-card-foreground"}`}>
                    {task.description}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    {task.assignee && <span className="text-xs text-muted-foreground">{task.assignee}</span>}
                    <span className={`text-xs font-medium ${priorityColors[task.priority]}`}>{task.priority}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
