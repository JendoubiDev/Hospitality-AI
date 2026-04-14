import { useState, useEffect } from "react";

const BOOKINGS = [
  { id: "CS-2847", guest: "Maria Rossi", room: "Olive Suite", checkIn: "Apr 8", checkOut: "Apr 11", nights: 3, total: 297, status: "arriving", phone: "+39 333 1234567", email: "maria@email.com", extras: ["Breakfast", "Parking"], channel: "Direct", paid: 297 },
  { id: "CS-2846", guest: "Hans Müller", room: "Lavender Room", checkIn: "Apr 7", checkOut: "Apr 10", nights: 3, total: 246, status: "in-house", phone: "+49 170 5678901", email: "hans@email.de", extras: ["Breakfast"], channel: "Booking.com", paid: 246 },
  { id: "CS-2845", guest: "Sophie Durand", room: "Rosemary Loft", checkIn: "Apr 7", checkOut: "Apr 9", nights: 2, total: 260, status: "checkout", phone: "+33 6 12345678", email: "sophie@email.fr", extras: ["Late checkout"], channel: "Airbnb", paid: 260 },
  { id: "CS-2844", guest: "James Wilson", room: "Olive Suite", checkIn: "Apr 12", checkOut: "Apr 15", nights: 3, total: 297, status: "confirmed", phone: "+44 7911 123456", email: "james@email.co.uk", extras: [], channel: "Direct", paid: 148 },
  { id: "CS-2843", guest: "Yuki Tanaka", room: "Lavender Room", checkIn: "Apr 11", checkOut: "Apr 14", nights: 3, total: 252, status: "confirmed", phone: "+81 90 1234 5678", email: "yuki@email.jp", extras: ["Breakfast", "Transfer"], channel: "Direct", paid: 0 },
];

const ROOMS = [
  { name: "Olive Suite", status: "occupied", guest: "Hans Müller", until: "Apr 10", cleaning: false, price: 89 },
  { name: "Lavender Room", status: "turnover", guest: null, until: null, cleaning: true, price: 72 },
  { name: "Rosemary Loft", status: "checkout", guest: "Sophie Durand", until: "Apr 9", cleaning: false, price: 115 },
];

const MESSAGES = [
  { id: 1, guest: "Maria Rossi", msg: "Hi! What time can I check in tomorrow?", time: "10 min ago", unread: true, channel: "WhatsApp" },
  { id: 2, guest: "Hans Müller", msg: "The Wi-Fi password isn't working in my room", time: "32 min ago", unread: true, channel: "In-app" },
  { id: 3, guest: "James Wilson", msg: "Can I add breakfast to my booking?", time: "2h ago", unread: false, channel: "Email" },
  { id: 4, guest: "Yuki Tanaka", msg: "Is airport transfer available for April 11?", time: "5h ago", unread: false, channel: "WhatsApp" },
];

const TASKS = [
  { id: 1, task: "Clean Lavender Room", due: "Today 2pm", priority: "high", assignee: "Anna", done: false },
  { id: 2, task: "Restock minibar — Olive Suite", due: "Today 3pm", priority: "medium", assignee: "Marco", done: false },
  { id: 3, task: "Prepare welcome kit — Maria Rossi", due: "Tomorrow 2pm", priority: "medium", assignee: "Anna", done: false },
  { id: 4, task: "Fix bathroom faucet — Rosemary Loft", due: "Today 5pm", priority: "high", assignee: "Paolo", done: true },
];

const WEEK_CALENDAR = [
  { day: "Mon", date: 7, olive: "occupied", lavender: "occupied", rosemary: "occupied" },
  { day: "Tue", date: 8, olive: "arriving", lavender: "turnover", rosemary: "checkout" },
  { day: "Wed", date: 9, olive: "occupied", lavender: "free", rosemary: "free" },
  { day: "Thu", date: 10, olive: "occupied", lavender: "free", rosemary: "free" },
  { day: "Fri", date: 11, olive: "checkout", lavender: "arriving", rosemary: "free" },
  { day: "Sat", date: 12, olive: "arriving", lavender: "occupied", rosemary: "free" },
  { day: "Sun", date: 13, olive: "occupied", lavender: "occupied", rosemary: "arriving" },
];

const statusColor = (s) => ({ occupied: "#2196F3", arriving: "#4CAF50", checkout: "#FF9800", confirmed: "#9C27B0", free: "#E8E2D6", turnover: "#F44336" }[s] || "#ccc");
const statusLabel = (s) => ({ occupied: "In-house", arriving: "Arriving", checkout: "Check-out", confirmed: "Upcoming", free: "Free", turnover: "Cleaning" }[s] || s);

export default function ManagerDashboard() {
  const [activeTab, setActiveTab] = useState("home");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [expandedMsg, setExpandedMsg] = useState(null);
  const [taskStates, setTaskStates] = useState(TASKS.map(t => t.done));
  const [aiReply, setAiReply] = useState(null);
  const [showAiSuggestion, setShowAiSuggestion] = useState(null);

  const toggleTask = (i) => setTaskStates(ts => ts.map((t, j) => j === i ? !t : t));

  const todayRevenue = BOOKINGS.filter(b => ["arriving", "in-house", "checkout"].includes(b.status)).reduce((s, b) => s + Math.round(b.total / b.nights), 0);
  const weekRevenue = BOOKINGS.reduce((s, b) => s + b.total, 0);
  const occupancy = Math.round((ROOMS.filter(r => r.status !== "free").length / ROOMS.length) * 100);
  const unreadCount = MESSAGES.filter(m => m.unread).length;

  const aiSuggestions = {
    1: "Hi Maria! 👋 Check-in is available anytime after 3:00 PM. I'll send you the smart lock code tomorrow morning. Safe travels!",
    2: "Hi Hans! Sorry about that. The Wi-Fi password is 'CasaSerena2026' (case sensitive). If it still doesn't work, I can reset the router for your room. Let me know!",
    3: "Hi James! Of course — I've added daily breakfast (€12/person/night) to your booking. Your new total is €369. See you on the 12th!",
    4: "Hi Yuki! Yes, airport transfer is available for April 11. It's €35 one-way. Would you like me to add it to your booking? I'll need your flight arrival time."
  };

  const tabs = [
    { id: "home", icon: "⌂", label: "Home" },
    { id: "bookings", icon: "📋", label: "Bookings" },
    { id: "calendar", icon: "📅", label: "Calendar" },
    { id: "inbox", icon: "💬", label: "Inbox" },
    { id: "analytics", icon: "📊", label: "Stats" },
  ];

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-start", minHeight: "100vh", padding: "20px 0", fontFamily: "'DM Sans', 'Avenir', 'Helvetica Neue', sans-serif" }}>
      <div style={{
        width: 390, minHeight: 780, maxHeight: 844, background: "#F8F6F1", borderRadius: 40, overflow: "hidden",
        boxShadow: "0 25px 80px rgba(0,0,0,0.12), 0 0 0 1px rgba(0,0,0,0.05)",
        display: "flex", flexDirection: "column", position: "relative"
      }}>
        {/* Status Bar */}
        <div style={{ padding: "14px 28px 0", display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, color: "#1a1a1a" }}>
          <span>9:41</span>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span style={{ fontSize: 11 }}>5G</span>
            <div style={{ width: 18, height: 10, border: "1.5px solid #1a1a1a", borderRadius: 3, position: "relative" }}>
              <div style={{ position: "absolute", top: 1.5, left: 1.5, width: 11, height: 5, background: "#1a1a1a", borderRadius: 1 }} />
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>

          {/* HOME TAB */}
          {activeTab === "home" && (
            <div style={{ padding: "16px 24px 100px", animation: "fadeUp 0.3s ease" }}>
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 14, color: "#8B7E6A", fontWeight: 500 }}>Good morning ☀️</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#1a1a1a", letterSpacing: "-0.5px" }}>Casa Serena</div>
                <div style={{ fontSize: 13, color: "#8B7E6A", marginTop: 2 }}>Tuesday, April 8 · 3 rooms</div>
              </div>

              {/* KPI Cards */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20 }}>
                {[
                  { label: "Today's Revenue", value: `€${todayRevenue}`, sub: "3 active stays", color: "#2C5F2D", bg: "#E8F0E8" },
                  { label: "Occupancy", value: `${occupancy}%`, sub: "2 of 3 rooms", color: "#2196F3", bg: "#E3F2FD" },
                  { label: "Week Revenue", value: `€${weekRevenue}`, sub: "5 bookings", color: "#9C27B0", bg: "#F3E5F5" },
                  { label: "Unread Messages", value: unreadCount, sub: "2 need reply", color: "#FF9800", bg: "#FFF3E0" },
                ].map((kpi, i) => (
                  <div key={i} style={{
                    background: "#fff", borderRadius: 18, padding: "16px 18px",
                    border: "1px solid #EDE8DE"
                  }}>
                    <div style={{ fontSize: 10, fontWeight: 600, color: "#8B7E6A", textTransform: "uppercase", letterSpacing: 1 }}>{kpi.label}</div>
                    <div style={{ fontSize: 26, fontWeight: 800, color: kpi.color, marginTop: 6 }}>{kpi.value}</div>
                    <div style={{ fontSize: 11, color: "#B0A898", marginTop: 2 }}>{kpi.sub}</div>
                  </div>
                ))}
              </div>

              {/* Today&apos;s Activity */}
              <div style={{ fontSize: 16, fontWeight: 700, color: "#1a1a1a", marginBottom: 12 }}>Today&apos;s Activity</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 24 }}>
                {BOOKINGS.filter(b => ["arriving", "checkout", "in-house"].includes(b.status)).map(b => (
                  <div key={b.id} style={{
                    display: "flex", alignItems: "center", gap: 12, padding: "14px 16px",
                    background: "#fff", borderRadius: 16, border: "1px solid #EDE8DE",
                    cursor: "pointer"
                  }} onClick={() => { setSelectedBooking(b); setActiveTab("bookings"); }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 12, background: statusColor(b.status) + "18",
                      display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18,
                      color: statusColor(b.status)
                    }}>
                      {b.status === "arriving" ? "🚪" : b.status === "checkout" ? "👋" : "🛏️"}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a" }}>{b.guest}</div>
                      <div style={{ fontSize: 12, color: "#8B7E6A" }}>{b.room} · {b.checkIn}–{b.checkOut}</div>
                    </div>
                    <div style={{
                      padding: "4px 10px", borderRadius: 8, fontSize: 11, fontWeight: 600,
                      background: statusColor(b.status) + "18", color: statusColor(b.status)
                    }}>{statusLabel(b.status)}</div>
                  </div>
                ))}
              </div>

              {/* Room Status */}
              <div style={{ fontSize: 16, fontWeight: 700, color: "#1a1a1a", marginBottom: 12 }}>Room Status</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 24 }}>
                {ROOMS.map((r, i) => (
                  <div key={i} style={{
                    padding: "14px 16px", background: "#fff", borderRadius: 16, border: "1px solid #EDE8DE",
                    display: "flex", justifyContent: "space-between", alignItems: "center"
                  }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a" }}>{r.name}</div>
                      <div style={{ fontSize: 12, color: "#8B7E6A", marginTop: 2 }}>
                        {r.guest ? `${r.guest} · until ${r.until}` : r.cleaning ? "Cleaning in progress" : "Available"}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {r.cleaning && <span style={{ fontSize: 16 }}>🧹</span>}
                      <div style={{
                        width: 12, height: 12, borderRadius: "50%",
                        background: statusColor(r.status)
                      }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Tasks */}
              <div style={{ fontSize: 16, fontWeight: 700, color: "#1a1a1a", marginBottom: 12 }}>Tasks</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {TASKS.map((t, i) => (
                  <div key={t.id} onClick={() => toggleTask(i)} style={{
                    display: "flex", alignItems: "center", gap: 12, padding: "12px 16px",
                    background: "#fff", borderRadius: 14, border: "1px solid #EDE8DE",
                    opacity: taskStates[i] ? 0.5 : 1, cursor: "pointer", transition: "opacity 0.2s"
                  }}>
                    <div style={{
                      width: 24, height: 24, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center",
                      background: taskStates[i] ? "#2C5F2D" : t.priority === "high" ? "#FFF3E0" : "#F5F0E8",
                      border: taskStates[i] ? "none" : t.priority === "high" ? "2px solid #FF9800" : "1px solid #EDE8DE",
                      color: "#fff", fontSize: 14, fontWeight: 700
                    }}>{taskStates[i] ? "✓" : ""}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#1a1a1a", textDecoration: taskStates[i] ? "line-through" : "none" }}>{t.task}</div>
                      <div style={{ fontSize: 11, color: "#8B7E6A" }}>{t.assignee} · {t.due}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BOOKINGS TAB */}
          {activeTab === "bookings" && !selectedBooking && (
            <div style={{ padding: "16px 24px 100px", animation: "fadeUp 0.3s ease" }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#1a1a1a", letterSpacing: "-0.5px", marginBottom: 20 }}>Bookings</div>
              {["arriving", "in-house", "checkout", "confirmed"].map(status => {
                const filtered = BOOKINGS.filter(b => b.status === status);
                if (!filtered.length) return null;
                return (
                  <div key={status} style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: statusColor(status), textTransform: "uppercase", letterSpacing: 1, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: statusColor(status) }} />
                      {statusLabel(status)} ({filtered.length})
                    </div>
                    {filtered.map(b => (
                      <div key={b.id} onClick={() => setSelectedBooking(b)} style={{
                        padding: "16px", background: "#fff", borderRadius: 16, border: "1px solid #EDE8DE",
                        marginBottom: 8, cursor: "pointer", transition: "transform 0.2s"
                      }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                          <div>
                            <div style={{ fontSize: 16, fontWeight: 700, color: "#1a1a1a" }}>{b.guest}</div>
                            <div style={{ fontSize: 12, color: "#8B7E6A", marginTop: 3 }}>{b.room} · {b.checkIn} → {b.checkOut} · {b.nights}n</div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <div style={{ fontSize: 18, fontWeight: 800, color: "#2C5F2D" }}>€{b.total}</div>
                            <div style={{ fontSize: 11, color: "#8B7E6A" }}>via {b.channel}</div>
                          </div>
                        </div>
                        {b.extras.length > 0 && (
                          <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                            {b.extras.map(e => (
                              <span key={e} style={{ fontSize: 10, padding: "3px 8px", borderRadius: 6, background: "#F5F0E8", color: "#6B6156", fontWeight: 500 }}>{e}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* BOOKING DETAIL */}
          {activeTab === "bookings" && selectedBooking && (
            <div style={{ padding: "16px 24px 100px", animation: "fadeUp 0.3s ease" }}>
              <button onClick={() => setSelectedBooking(null)} style={{ background: "none", border: "none", fontSize: 16, cursor: "pointer", color: "#2C5F2D", fontWeight: 600, marginBottom: 16, padding: 0 }}>← Back</button>

              <div style={{ background: "#fff", borderRadius: 20, border: "1px solid #EDE8DE", overflow: "hidden", marginBottom: 16 }}>
                <div style={{ padding: "20px", background: statusColor(selectedBooking.status) + "10", borderBottom: "1px solid #EDE8DE" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontSize: 22, fontWeight: 800, color: "#1a1a1a" }}>{selectedBooking.guest}</div>
                      <div style={{ fontSize: 13, color: "#8B7E6A", marginTop: 4 }}>{selectedBooking.id} · via {selectedBooking.channel}</div>
                    </div>
                    <div style={{ padding: "6px 12px", borderRadius: 10, fontSize: 12, fontWeight: 700, background: statusColor(selectedBooking.status), color: "#fff" }}>
                      {statusLabel(selectedBooking.status)}
                    </div>
                  </div>
                </div>
                <div style={{ padding: 20 }}>
                  {[
                    { label: "Room", value: selectedBooking.room },
                    { label: "Dates", value: `${selectedBooking.checkIn} → ${selectedBooking.checkOut} (${selectedBooking.nights} nights)` },
                    { label: "Total", value: `€${selectedBooking.total}` },
                    { label: "Paid", value: `€${selectedBooking.paid}` },
                    { label: "Phone", value: selectedBooking.phone },
                    { label: "Email", value: selectedBooking.email },
                  ].map((row, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: i < 5 ? "1px solid #F5F0E8" : "none" }}>
                      <span style={{ fontSize: 13, color: "#8B7E6A" }}>{row.label}</span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "#1a1a1a" }}>{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Actions */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {[
                  { icon: "💬", label: "Message Guest", bg: "#25D366" },
                  { icon: "🔑", label: "Send Lock Code", bg: "#2196F3" },
                  { icon: "✏️", label: "Edit Booking", bg: "#FF9800" },
                  { icon: "🧾", label: "Send Invoice", bg: "#9C27B0" },
                ].map((a, i) => (
                  <button key={i} style={{
                    padding: "16px 12px", borderRadius: 14, border: "none",
                    background: a.bg + "12", color: a.bg, fontSize: 13, fontWeight: 700,
                    cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6
                  }}>
                    <span style={{ fontSize: 24 }}>{a.icon}</span>
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* CALENDAR TAB */}
          {activeTab === "calendar" && (
            <div style={{ padding: "16px 24px 100px", animation: "fadeUp 0.3s ease" }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#1a1a1a", letterSpacing: "-0.5px", marginBottom: 4 }}>Calendar</div>
              <div style={{ fontSize: 13, color: "#8B7E6A", marginBottom: 20 }}>Week of April 7–13, 2026</div>

              {/* Weekly Grid */}
              <div style={{ background: "#fff", borderRadius: 20, border: "1px solid #EDE8DE", overflow: "hidden" }}>
                {/* Header */}
                <div style={{ display: "grid", gridTemplateColumns: "90px repeat(7, 1fr)", borderBottom: "1px solid #EDE8DE" }}>
                  <div style={{ padding: "12px 14px", fontSize: 11, fontWeight: 600, color: "#8B7E6A" }}>Room</div>
                  {WEEK_CALENDAR.map(d => (
                    <div key={d.day} style={{
                      padding: "10px 4px", textAlign: "center",
                      background: d.date === 8 ? "#2C5F2D" : "transparent",
                      color: d.date === 8 ? "#fff" : "#1a1a1a", borderRadius: d.date === 8 ? "10px 10px 0 0" : 0
                    }}>
                      <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.7 }}>{d.day}</div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>{d.date}</div>
                    </div>
                  ))}
                </div>
                {/* Rows */}
                {["olive", "lavender", "rosemary"].map((room, ri) => (
                  <div key={room} style={{ display: "grid", gridTemplateColumns: "90px repeat(7, 1fr)", borderBottom: ri < 2 ? "1px solid #F5F0E8" : "none" }}>
                    <div style={{ padding: "14px 14px", fontSize: 12, fontWeight: 600, color: "#1a1a1a", display: "flex", alignItems: "center" }}>
                      {room === "olive" ? "🫒 Olive" : room === "lavender" ? "💜 Lavender" : "🌿 Rosemary"}
                    </div>
                    {WEEK_CALENDAR.map(d => {
                      const st = d[room];
                      return (
                        <div key={d.day} style={{
                          padding: "10px 2px", display: "flex", alignItems: "center", justifyContent: "center",
                          background: d.date === 8 ? "#2C5F2D08" : "transparent"
                        }}>
                          <div style={{
                            width: "90%", padding: "6px 2px", borderRadius: 8, textAlign: "center",
                            background: statusColor(st) + "20", fontSize: 9, fontWeight: 600,
                            color: statusColor(st)
                          }}>{statusLabel(st)}</div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Occupancy Bar */}
              <div style={{ marginTop: 20, background: "#fff", borderRadius: 16, padding: 18, border: "1px solid #EDE8DE" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", marginBottom: 12 }}>This Week&apos;s Occupancy</div>
                <div style={{ display: "flex", gap: 4 }}>
                  {WEEK_CALENDAR.map(d => {
                    const occ = [d.olive, d.lavender, d.rosemary].filter(s => s !== "free").length;
                    return (
                      <div key={d.day} style={{ flex: 1, textAlign: "center" }}>
                        <div style={{ height: 80, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                          <div style={{
                            height: `${(occ / 3) * 100}%`, background: d.date === 8 ? "#2C5F2D" : "#C8D8C8",
                            borderRadius: "6px 6px 0 0", minHeight: 4, transition: "height 0.3s"
                          }} />
                        </div>
                        <div style={{ fontSize: 10, color: d.date === 8 ? "#2C5F2D" : "#8B7E6A", fontWeight: 600, marginTop: 6 }}>{d.day}</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: d.date === 8 ? "#2C5F2D" : "#1a1a1a" }}>{Math.round(occ / 3 * 100)}%</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* INBOX TAB */}
          {activeTab === "inbox" && (
            <div style={{ padding: "16px 24px 100px", animation: "fadeUp 0.3s ease" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#1a1a1a", letterSpacing: "-0.5px" }}>Inbox</div>
                {unreadCount > 0 && (
                  <div style={{ padding: "4px 12px", borderRadius: 20, background: "#FF9800", color: "#fff", fontSize: 12, fontWeight: 700 }}>{unreadCount} unread</div>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {MESSAGES.map(m => (
                  <div key={m.id}>
                    <div onClick={() => setExpandedMsg(expandedMsg === m.id ? null : m.id)} style={{
                      padding: "16px", background: m.unread ? "#fff" : "#FDFBF7", borderRadius: 16,
                      border: m.unread ? "2px solid #2C5F2D" : "1px solid #EDE8DE",
                      cursor: "pointer", transition: "all 0.2s"
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a" }}>{m.guest}</span>
                            {m.unread && <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#2C5F2D" }} />}
                          </div>
                          <div style={{ fontSize: 13, color: "#6B6156", marginTop: 4, lineHeight: 1.4 }}>{m.msg}</div>
                        </div>
                        <div style={{ textAlign: "right", marginLeft: 12, flexShrink: 0 }}>
                          <div style={{ fontSize: 11, color: "#B0A898" }}>{m.time}</div>
                          <div style={{ fontSize: 10, color: "#8B7E6A", marginTop: 4, padding: "2px 8px", background: "#F5F0E8", borderRadius: 6, fontWeight: 500 }}>{m.channel}</div>
                        </div>
                      </div>
                    </div>
                    {expandedMsg === m.id && (
                      <div style={{ padding: "12px 16px", background: "#E8F0E8", borderRadius: "0 0 16px 16px", marginTop: -8, paddingTop: 20 }}>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "#2C5F2D", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                          <span>🤖</span> AI Suggested Reply
                        </div>
                        <div style={{ fontSize: 13, color: "#2C5F2D", lineHeight: 1.5, marginBottom: 12, background: "#fff", padding: "12px 14px", borderRadius: 12 }}>
                          {aiSuggestions[m.id]}
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button style={{
                            flex: 1, padding: "10px", borderRadius: 10, border: "none",
                            background: "#2C5F2D", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer"
                          }}>✓ Send as is</button>
                          <button style={{
                            flex: 1, padding: "10px", borderRadius: 10, border: "1px solid #2C5F2D",
                            background: "#fff", color: "#2C5F2D", fontSize: 12, fontWeight: 700, cursor: "pointer"
                          }}>✏️ Edit first</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ANALYTICS TAB */}
          {activeTab === "analytics" && (
            <div style={{ padding: "16px 24px 100px", animation: "fadeUp 0.3s ease" }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#1a1a1a", letterSpacing: "-0.5px", marginBottom: 20 }}>Analytics</div>

              {/* Revenue Card */}
              <div style={{ background: "#2C5F2D", borderRadius: 20, padding: 22, marginBottom: 16, color: "#fff" }}>
                <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1.2, opacity: 0.7 }}>April Revenue</div>
                <div style={{ fontSize: 36, fontWeight: 800, marginTop: 6 }}>€1,352</div>
                <div style={{ fontSize: 13, opacity: 0.8, marginTop: 4 }}>↑ 23% vs March · 5 bookings</div>
                {/* Mini bar chart */}
                <div style={{ display: "flex", gap: 6, marginTop: 16, alignItems: "flex-end", height: 60 }}>
                  {[40, 65, 55, 80, 45, 90, 72, 100, 30, 0, 0, 0].map((v, i) => (
                    <div key={i} style={{
                      flex: 1, height: `${v}%`, background: i < 8 ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.08)",
                      borderRadius: 4, minHeight: 3
                    }} />
                  ))}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 9, opacity: 0.5 }}>
                  <span>1</span><span>5</span><span>10</span><span>15</span><span>20</span><span>25</span><span>30</span>
                </div>
              </div>

              {/* Booking Channels */}
              <div style={{ background: "#fff", borderRadius: 18, padding: 20, border: "1px solid #EDE8DE", marginBottom: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", marginBottom: 16 }}>Booking Channels</div>
                {[
                  { channel: "Direct", count: 3, pct: 60, revenue: 846, color: "#2C5F2D" },
                  { channel: "Booking.com", count: 1, pct: 20, revenue: 246, color: "#003580" },
                  { channel: "Airbnb", count: 1, pct: 20, revenue: 260, color: "#FF5A5F" },
                ].map(ch => (
                  <div key={ch.channel} style={{ marginBottom: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
                      <span style={{ fontWeight: 600, color: "#1a1a1a" }}>{ch.channel}</span>
                      <span style={{ color: "#8B7E6A" }}>{ch.count} bookings · €{ch.revenue}</span>
                    </div>
                    <div style={{ height: 8, background: "#F5F0E8", borderRadius: 4, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${ch.pct}%`, background: ch.color, borderRadius: 4, transition: "width 0.5s ease" }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Room Performance */}
              <div style={{ background: "#fff", borderRadius: 18, padding: 20, border: "1px solid #EDE8DE", marginBottom: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", marginBottom: 14 }}>Room Performance</div>
                {ROOMS.map(r => {
                  const rev = r.name === "Olive Suite" ? 594 : r.name === "Lavender Room" ? 498 : 260;
                  const occ = r.name === "Olive Suite" ? 85 : r.name === "Lavender Room" ? 71 : 43;
                  return (
                    <div key={r.name} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderBottom: "1px solid #F5F0E8" }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#1a1a1a" }}>{r.name}</div>
                        <div style={{ fontSize: 11, color: "#8B7E6A" }}>€{r.price}/night · {occ}% occ.</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 16, fontWeight: 800, color: "#2C5F2D" }}>€{rev}</div>
                        <div style={{ fontSize: 10, color: "#8B7E6A" }}>this month</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* AI Insight */}
              <div style={{ background: "linear-gradient(135deg, #F3E5F5, #E8F0E8)", borderRadius: 18, padding: 20, border: "1px solid #E0D8F0" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#6A1B9A", marginBottom: 8 }}>🤖 AI Insight</div>
                <div style={{ fontSize: 13, color: "#4A148C", lineHeight: 1.6 }}>
                  Rosemary Loft is underperforming at 43% occupancy. Consider lowering the price by &euro;10 on weekdays or offering a &quot;3 nights for 2&quot; deal for April. Your direct bookings are growing — 60% this month vs 40% last month!
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Tab Bar */}
        <div style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          padding: "8px 16px 28px", background: "rgba(253,251,247,0.95)",
          backdropFilter: "blur(20px)", borderTop: "1px solid #EDE8DE",
          display: "flex", justifyContent: "space-around"
        }}>
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => { setActiveTab(tab.id); setSelectedBooking(null); }}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                background: "none", border: "none", cursor: "pointer", padding: "6px 12px",
                position: "relative"
              }}>
              <span style={{ fontSize: 20, filter: activeTab === tab.id ? "none" : "grayscale(1)", opacity: activeTab === tab.id ? 1 : 0.5, transition: "all 0.2s" }}>{tab.icon}</span>
              <span style={{ fontSize: 10, fontWeight: activeTab === tab.id ? 700 : 500, color: activeTab === tab.id ? "#2C5F2D" : "#8B7E6A", transition: "all 0.2s" }}>{tab.label}</span>
              {tab.id === "inbox" && unreadCount > 0 && (
                <div style={{ position: "absolute", top: 2, right: 6, width: 16, height: 16, borderRadius: "50%", background: "#FF4444", color: "#fff", fontSize: 9, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{unreadCount}</div>
              )}
            </button>
          ))}
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,500;0,9..40,700;0,9..40,800&display=swap');
        @keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        ::-webkit-scrollbar { width: 0; }
      `}</style>
    </div>
  );
}
