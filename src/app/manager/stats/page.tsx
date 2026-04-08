import { MOCK_STATS } from "@/lib/mock-data";

export default function StatsPage() {
  const maxRevenue = Math.max(...MOCK_STATS.weekRevenue);

  return (
    <div className="p-4 space-y-6">
      <h2 className="text-lg font-semibold text-foreground">Statistics</h2>

      {/* Revenue Chart */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-card-foreground">This Week</h3>
          <span className="text-xl font-bold text-primary">€{MOCK_STATS.totalRevenue}</span>
        </div>
        <div className="flex items-end gap-2 h-32">
          {MOCK_STATS.weekRevenue.map((val, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <div
                className="w-full rounded-t-lg bg-primary/80 transition-all"
                style={{ height: `${(val / maxRevenue) * 100}%` }}
              />
              <span className="text-xs text-muted-foreground">{MOCK_STATS.weekLabels[i]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Occupancy */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold text-card-foreground">Occupancy Rate</h3>
        <div className="flex items-center gap-4">
          <span className="text-3xl font-bold text-foreground">{MOCK_STATS.occupancy}%</span>
          <div className="flex-1 h-3 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${MOCK_STATS.occupancy}%` }} />
          </div>
        </div>
      </div>

      {/* Channels */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold text-card-foreground">Booking Channels</h3>
        <div className="space-y-3">
          {MOCK_STATS.channels.map((ch) => (
            <div key={ch.name} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-card-foreground font-medium">{ch.name}</span>
                <span className="text-muted-foreground">€{ch.revenue} ({ch.pct}%)</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-primary/70" style={{ width: `${ch.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Rooms */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold text-card-foreground">Top Rooms</h3>
        <div className="space-y-2">
          {MOCK_STATS.topRooms.map((room, i) => (
            <div key={room.name} className="flex items-center gap-3">
              <span className="text-sm font-bold text-muted-foreground w-5">{i + 1}</span>
              <span className="text-xl">{room.emoji}</span>
              <div className="flex-1">
                <div className="text-sm font-medium text-card-foreground">{room.name}</div>
                <div className="text-xs text-muted-foreground">{room.bookings} bookings</div>
              </div>
              <span className="font-bold text-card-foreground">€{room.revenue}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
