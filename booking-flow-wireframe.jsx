import { useState, useEffect } from "react";

const ROOMS = [
  { id: 1, name: "Olive Suite", type: "Double", price: 89, maxGuests: 2, size: "28m²", amenities: ["Wi-Fi", "A/C", "Balcony", "Mini Bar"], desc: "Sun-drenched suite with olive grove views and private balcony.", img: "🫒" },
  { id: 2, name: "Lavender Room", type: "Twin", price: 72, maxGuests: 2, size: "22m²", amenities: ["Wi-Fi", "A/C", "Garden View"], desc: "Cozy twin room overlooking the lavender garden.", img: "💜" },
  { id: 3, name: "Rosemary Loft", type: "Family", price: 115, maxGuests: 4, size: "38m²", amenities: ["Wi-Fi", "A/C", "Kitchenette", "Terrace", "Crib"], desc: "Spacious loft with kitchenette, perfect for families.", img: "🌿" },
];

const EXTRAS = [
  { id: "breakfast", name: "Daily Breakfast", price: 12, unit: "/person/night", icon: "🥐" },
  { id: "parking", name: "Private Parking", price: 8, unit: "/night", icon: "🅿️" },
  { id: "transfer", name: "Airport Transfer", price: 35, unit: "one-way", icon: "🚐" },
  { id: "latecheckout", name: "Late Check-out (2pm)", price: 20, unit: "flat", icon: "🕐" },
];

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS = ["Mo","Tu","We","Th","Fr","Sa","Su"];

function getDaysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
function getFirstDay(y, m) { return (new Date(y, m, 1).getDay() + 6) % 7; }

export default function BookingFlow() {
  const [step, setStep] = useState(0);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [checkIn, setCheckIn] = useState(null);
  const [checkOut, setCheckOut] = useState(null);
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [extras, setExtras] = useState({});
  const [guest, setGuest] = useState({ name: "", email: "", phone: "" });
  const [payMethod, setPayMethod] = useState("apple");
  const [anim, setAnim] = useState(true);
  const [showRoomDetail, setShowRoomDetail] = useState(null);

  useEffect(() => { requestAnimationFrame(() => setAnim(true)); }, [step]);

  const nights = checkIn && checkOut ? Math.round((checkOut - checkIn) / 86400000) : 0;
  const roomTotal = selectedRoom ? selectedRoom.price * nights : 0;
  const extrasTotal = Object.entries(extras).reduce((sum, [id, on]) => {
    if (!on) return sum;
    const e = EXTRAS.find(x => x.id === id);
    if (id === "breakfast") return sum + e.price * 2 * nights;
    if (id === "parking") return sum + e.price * nights;
    return sum + e.price;
  }, 0);
  const total = roomTotal + extrasTotal;

  const goNext = () => setStep(s => s + 1);
  const goBack = () => step > 0 && setStep(s => s - 1);

  const canProceedDates = checkIn && checkOut && nights > 0;
  const canProceedGuest = guest.name.length > 1 && guest.email.includes("@") && guest.phone.length > 5;

  const formatDate = d => d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : "—";

  const handleDayClick = (day) => {
    const date = new Date(calYear, calMonth, day);
    const today = new Date(); today.setHours(0,0,0,0);
    if (date < today) return;
    if (!checkIn || (checkIn && checkOut)) {
      setCheckIn(date); setCheckOut(null);
    } else if (date > checkIn) {
      setCheckOut(date);
    } else {
      setCheckIn(date); setCheckOut(null);
    }
  };

  const isInRange = (day) => {
    if (!checkIn || !checkOut) return false;
    const d = new Date(calYear, calMonth, day);
    return d > checkIn && d < checkOut;
  };
  const isCheckIn = (day) => checkIn && new Date(calYear, calMonth, day).toDateString() === checkIn.toDateString();
  const isCheckOut = (day) => checkOut && new Date(calYear, calMonth, day).toDateString() === checkOut.toDateString();
  const isPast = (day) => { const d = new Date(calYear, calMonth, day); const t = new Date(); t.setHours(0,0,0,0); return d < t; };

  const steps = ["Dates", "Room", "Extras", "Info", "Pay", "Done"];

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-start", minHeight: "100vh", padding: "20px 0", fontFamily: "'DM Sans', 'Avenir', 'Helvetica Neue', sans-serif" }}>
      <div style={{
        width: 390, minHeight: 780, background: "#FDFBF7", borderRadius: 40, overflow: "hidden",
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

        {/* Header */}
        <div style={{ padding: "16px 24px 12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {step > 0 && step < 5 ? (
            <button onClick={goBack} style={{ background: "none", border: "none", fontSize: 22, cursor: "pointer", padding: 4, color: "#2C5F2D" }}>←</button>
          ) : <div style={{ width: 30 }} />}
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#1a1a1a", letterSpacing: "-0.3px" }}>Casa Serena</div>
            <div style={{ fontSize: 11, color: "#8B7E6A", fontWeight: 500, letterSpacing: 1.5, textTransform: "uppercase", marginTop: 1 }}>Boutique Rooms</div>
          </div>
          <div style={{ width: 30 }} />
        </div>

        {/* Progress */}
        {step < 5 && (
          <div style={{ padding: "0 24px 16px", display: "flex", gap: 4 }}>
            {steps.slice(0, 5).map((s, i) => (
              <div key={i} style={{
                flex: 1, height: 3, borderRadius: 2,
                background: i <= step ? "#2C5F2D" : "#E8E2D6",
                transition: "background 0.4s ease"
              }} />
            ))}
          </div>
        )}

        {/* Content */}
        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
          
          {/* STEP 0: DATES */}
          {step === 0 && (
            <div style={{ padding: "0 24px 24px", animation: "fadeUp 0.4s ease" }}>
              <h2 style={{ fontSize: 26, fontWeight: 700, color: "#1a1a1a", margin: "0 0 4px", letterSpacing: "-0.5px" }}>When are you coming?</h2>
              <p style={{ fontSize: 14, color: "#8B7E6A", margin: "0 0 20px" }}>Select your check-in and check-out dates</p>

              {/* Date Summary Pills */}
              <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
                <div style={{
                  flex: 1, padding: "14px 16px", borderRadius: 16,
                  background: checkIn ? "#2C5F2D" : "#F5F0E8", color: checkIn ? "#fff" : "#1a1a1a",
                  transition: "all 0.3s"
                }}>
                  <div style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, opacity: 0.7, fontWeight: 600 }}>Check-in</div>
                  <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{formatDate(checkIn)}</div>
                </div>
                <div style={{
                  flex: 1, padding: "14px 16px", borderRadius: 16,
                  background: checkOut ? "#2C5F2D" : "#F5F0E8", color: checkOut ? "#fff" : "#1a1a1a",
                  transition: "all 0.3s"
                }}>
                  <div style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, opacity: 0.7, fontWeight: 600 }}>Check-out</div>
                  <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{formatDate(checkOut)}</div>
                </div>
              </div>

              {nights > 0 && (
                <div style={{ textAlign: "center", fontSize: 13, color: "#2C5F2D", fontWeight: 600, marginBottom: 16, padding: "8px 0", background: "#E8F0E8", borderRadius: 10 }}>
                  {nights} night{nights > 1 ? "s" : ""} · from €{ROOMS[0].price}/night
                </div>
              )}

              {/* Calendar */}
              <div style={{ background: "#fff", borderRadius: 20, padding: 20, border: "1px solid #EDE8DE" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <button onClick={() => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); } else setCalMonth(m => m - 1); }}
                    style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "#2C5F2D", fontWeight: 700, width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>‹</button>
                  <span style={{ fontSize: 16, fontWeight: 700, color: "#1a1a1a" }}>{MONTHS[calMonth]} {calYear}</span>
                  <button onClick={() => { if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); } else setCalMonth(m => m + 1); }}
                    style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "#2C5F2D", fontWeight: 700, width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>›</button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, marginBottom: 6 }}>
                  {DAYS.map(d => (
                    <div key={d} style={{ textAlign: "center", fontSize: 11, fontWeight: 600, color: "#B0A898", padding: "6px 0" }}>{d}</div>
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
                  {Array(getFirstDay(calYear, calMonth)).fill(null).map((_, i) => <div key={`e${i}`} />)}
                  {Array(getDaysInMonth(calYear, calMonth)).fill(null).map((_, i) => {
                    const day = i + 1;
                    const past = isPast(day);
                    const ci = isCheckIn(day);
                    const co = isCheckOut(day);
                    const inR = isInRange(day);
                    return (
                      <button key={day} onClick={() => !past && handleDayClick(day)} style={{
                        width: "100%", aspectRatio: "1", borderRadius: ci || co ? 12 : inR ? 0 : 12,
                        border: "none", fontSize: 14, fontWeight: ci || co ? 700 : 500, cursor: past ? "default" : "pointer",
                        background: ci || co ? "#2C5F2D" : inR ? "#E8F0E8" : "transparent",
                        color: past ? "#D5CDBD" : ci || co ? "#fff" : "#1a1a1a",
                        transition: "all 0.2s"
                      }}>{day}</button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 1: ROOM SELECTION */}
          {step === 1 && (
            <div style={{ padding: "0 24px 24px", animation: "fadeUp 0.4s ease" }}>
              <h2 style={{ fontSize: 26, fontWeight: 700, color: "#1a1a1a", margin: "0 0 4px", letterSpacing: "-0.5px" }}>Choose your room</h2>
              <p style={{ fontSize: 14, color: "#8B7E6A", margin: "0 0 20px" }}>
                {formatDate(checkIn)} → {formatDate(checkOut)} · {nights} night{nights > 1 ? "s" : ""}
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {ROOMS.map(room => (
                  <button key={room.id} onClick={() => { setSelectedRoom(room); setShowRoomDetail(room.id); }}
                    style={{
                      background: selectedRoom?.id === room.id ? "#2C5F2D" : "#fff",
                      border: selectedRoom?.id === room.id ? "2px solid #2C5F2D" : "1px solid #EDE8DE",
                      borderRadius: 20, padding: 0, cursor: "pointer", overflow: "hidden", textAlign: "left",
                      transition: "all 0.3s", transform: selectedRoom?.id === room.id ? "scale(1.02)" : "scale(1)"
                    }}>
                    {/* Room Image Placeholder */}
                    <div style={{
                      height: 140, background: selectedRoom?.id === room.id 
                        ? "linear-gradient(135deg, #3a7d3e, #2C5F2D)" 
                        : "linear-gradient(135deg, #F5F0E8, #EDE8DE)",
                      display: "flex", alignItems: "center", justifyContent: "center", fontSize: 50,
                      position: "relative"
                    }}>
                      {room.img}
                      <div style={{
                        position: "absolute", top: 12, right: 12,
                        background: selectedRoom?.id === room.id ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.06)",
                        padding: "6px 12px", borderRadius: 20, fontSize: 11, fontWeight: 600,
                        color: selectedRoom?.id === room.id ? "#fff" : "#8B7E6A"
                      }}>{room.type}</div>
                    </div>
                    <div style={{ padding: "16px 20px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div>
                          <div style={{ fontSize: 18, fontWeight: 700, color: selectedRoom?.id === room.id ? "#fff" : "#1a1a1a" }}>{room.name}</div>
                          <div style={{ fontSize: 12, color: selectedRoom?.id === room.id ? "rgba(255,255,255,0.7)" : "#8B7E6A", marginTop: 3 }}>
                            {room.size} · Up to {room.maxGuests} guests
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: 22, fontWeight: 800, color: selectedRoom?.id === room.id ? "#fff" : "#2C5F2D" }}>€{room.price}</div>
                          <div style={{ fontSize: 11, color: selectedRoom?.id === room.id ? "rgba(255,255,255,0.6)" : "#B0A898" }}>/night</div>
                        </div>
                      </div>
                      <div style={{ fontSize: 13, color: selectedRoom?.id === room.id ? "rgba(255,255,255,0.8)" : "#6B6156", marginTop: 10, lineHeight: 1.4 }}>{room.desc}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
                        {room.amenities.map(a => (
                          <span key={a} style={{
                            fontSize: 11, padding: "4px 10px", borderRadius: 8, fontWeight: 500,
                            background: selectedRoom?.id === room.id ? "rgba(255,255,255,0.15)" : "#F5F0E8",
                            color: selectedRoom?.id === room.id ? "#fff" : "#6B6156"
                          }}>{a}</span>
                        ))}
                      </div>
                      <div style={{
                        marginTop: 14, textAlign: "center", fontSize: 14, fontWeight: 700,
                        color: selectedRoom?.id === room.id ? "#fff" : "#2C5F2D",
                        padding: "10px 0", borderRadius: 12,
                        background: selectedRoom?.id === room.id ? "rgba(255,255,255,0.15)" : "#E8F0E8"
                      }}>
                        {selectedRoom?.id === room.id ? "✓ Selected" : `€${room.price * nights} total`}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2: EXTRAS */}
          {step === 2 && (
            <div style={{ padding: "0 24px 24px", animation: "fadeUp 0.4s ease" }}>
              <h2 style={{ fontSize: 26, fontWeight: 700, color: "#1a1a1a", margin: "0 0 4px", letterSpacing: "-0.5px" }}>Make it special</h2>
              <p style={{ fontSize: 14, color: "#8B7E6A", margin: "0 0 20px" }}>Add extras to enhance your stay — or skip</p>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {EXTRAS.map(extra => (
                  <button key={extra.id} onClick={() => setExtras(e => ({ ...e, [extra.id]: !e[extra.id] }))}
                    style={{
                      display: "flex", alignItems: "center", gap: 14, padding: "16px 18px",
                      background: extras[extra.id] ? "#E8F0E8" : "#fff", borderRadius: 16,
                      border: extras[extra.id] ? "2px solid #2C5F2D" : "1px solid #EDE8DE",
                      cursor: "pointer", textAlign: "left", transition: "all 0.2s"
                    }}>
                    <span style={{ fontSize: 28 }}>{extra.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 600, color: "#1a1a1a" }}>{extra.name}</div>
                      <div style={{ fontSize: 12, color: "#8B7E6A", marginTop: 2 }}>€{extra.price} {extra.unit}</div>
                    </div>
                    <div style={{
                      width: 28, height: 28, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
                      background: extras[extra.id] ? "#2C5F2D" : "#F5F0E8", color: "#fff", fontSize: 16, fontWeight: 700,
                      transition: "all 0.2s"
                    }}>{extras[extra.id] ? "✓" : ""}</div>
                  </button>
                ))}
              </div>

              {extrasTotal > 0 && (
                <div style={{ marginTop: 16, padding: "12px 16px", background: "#F5F0E8", borderRadius: 12, display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                  <span style={{ color: "#8B7E6A", fontWeight: 500 }}>Extras total</span>
                  <span style={{ color: "#1a1a1a", fontWeight: 700 }}>+€{extrasTotal}</span>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: GUEST INFO */}
          {step === 3 && (
            <div style={{ padding: "0 24px 24px", animation: "fadeUp 0.4s ease" }}>
              <h2 style={{ fontSize: 26, fontWeight: 700, color: "#1a1a1a", margin: "0 0 4px", letterSpacing: "-0.5px" }}>Almost there!</h2>
              <p style={{ fontSize: 14, color: "#8B7E6A", margin: "0 0 24px" }}>No account needed — just your contact details</p>

              {[
                { key: "name", label: "Full Name", placeholder: "Maria Rossi", type: "text", icon: "👤" },
                { key: "email", label: "Email", placeholder: "maria@email.com", type: "email", icon: "✉️" },
                { key: "phone", label: "Phone (WhatsApp)", placeholder: "+39 333 123 4567", type: "tel", icon: "📱" },
              ].map(field => (
                <div key={field.key} style={{ marginBottom: 16 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#8B7E6A", marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>{field.label}</label>
                  <div style={{ position: "relative" }}>
                    <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", fontSize: 18 }}>{field.icon}</span>
                    <input
                      type={field.type}
                      placeholder={field.placeholder}
                      value={guest[field.key]}
                      onChange={e => setGuest(g => ({ ...g, [field.key]: e.target.value }))}
                      style={{
                        width: "100%", padding: "16px 16px 16px 44px", fontSize: 16, border: "1px solid #EDE8DE",
                        borderRadius: 14, background: "#fff", outline: "none", boxSizing: "border-box",
                        fontFamily: "inherit", color: "#1a1a1a", transition: "border 0.2s"
                      }}
                      onFocus={e => e.target.style.borderColor = "#2C5F2D"}
                      onBlur={e => e.target.style.borderColor = "#EDE8DE"}
                    />
                  </div>
                </div>
              ))}

              <div style={{ marginTop: 12, padding: "14px 16px", background: "#F5F0E8", borderRadius: 14, display: "flex", alignItems: "flex-start", gap: 10 }}>
                <span style={{ fontSize: 16 }}>🔒</span>
                <div style={{ fontSize: 12, color: "#6B6156", lineHeight: 1.5 }}>
                  Your data is secure and only used for this booking. We&apos;ll send your confirmation and check-in details via WhatsApp.
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: PAYMENT */}
          {step === 4 && (
            <div style={{ padding: "0 24px 24px", animation: "fadeUp 0.4s ease" }}>
              <h2 style={{ fontSize: 26, fontWeight: 700, color: "#1a1a1a", margin: "0 0 20px", letterSpacing: "-0.5px" }}>Review & Pay</h2>

              {/* Summary Card */}
              <div style={{ background: "#fff", borderRadius: 20, border: "1px solid #EDE8DE", overflow: "hidden", marginBottom: 20 }}>
                <div style={{ padding: "18px 20px", borderBottom: "1px solid #F5F0E8" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: 18, fontWeight: 700, color: "#1a1a1a" }}>{selectedRoom?.name}</div>
                      <div style={{ fontSize: 13, color: "#8B7E6A", marginTop: 3 }}>{selectedRoom?.type} · {selectedRoom?.size}</div>
                    </div>
                    <span style={{ fontSize: 32 }}>{selectedRoom?.img}</span>
                  </div>
                </div>
                <div style={{ padding: "14px 20px", fontSize: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                    <span style={{ color: "#8B7E6A" }}>{formatDate(checkIn)} → {formatDate(checkOut)}</span>
                    <span style={{ fontWeight: 600, color: "#1a1a1a" }}>{nights} nights</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ color: "#8B7E6A" }}>Room ({nights} × €{selectedRoom?.price})</span>
                    <span style={{ fontWeight: 600, color: "#1a1a1a" }}>€{roomTotal}</span>
                  </div>
                  {Object.entries(extras).filter(([, v]) => v).map(([id]) => {
                    const e = EXTRAS.find(x => x.id === id);
                    const cost = id === "breakfast" ? e.price * 2 * nights : id === "parking" ? e.price * nights : e.price;
                    return (
                      <div key={id} style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                        <span style={{ color: "#8B7E6A" }}>{e.icon} {e.name}</span>
                        <span style={{ fontWeight: 600, color: "#1a1a1a" }}>€{cost}</span>
                      </div>
                    );
                  })}
                  <div style={{ borderTop: "1px solid #F5F0E8", paddingTop: 12, marginTop: 8, display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: 16, fontWeight: 700, color: "#1a1a1a" }}>Total</span>
                    <span style={{ fontSize: 22, fontWeight: 800, color: "#2C5F2D" }}>€{total}</span>
                  </div>
                </div>
              </div>

              {/* Guest Summary */}
              <div style={{ background: "#F5F0E8", borderRadius: 14, padding: "14px 18px", marginBottom: 20, fontSize: 13 }}>
                <div style={{ fontWeight: 700, color: "#1a1a1a", marginBottom: 6 }}>Guest Details</div>
                <div style={{ color: "#6B6156" }}>{guest.name} · {guest.email}</div>
                <div style={{ color: "#6B6156" }}>{guest.phone}</div>
              </div>

              {/* Payment Method */}
              <div style={{ fontSize: 12, fontWeight: 600, color: "#8B7E6A", marginBottom: 10, textTransform: "uppercase", letterSpacing: 1 }}>Payment Method</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                {[
                  { id: "apple", label: " Pay", bg: "#000" },
                  { id: "google", label: "G Pay", bg: "#4285F4" },
                  { id: "card", label: "💳 Card", bg: "#6B6156" },
                ].map(m => (
                  <button key={m.id} onClick={() => setPayMethod(m.id)} style={{
                    flex: 1, padding: "14px 8px", borderRadius: 12, border: payMethod === m.id ? "2px solid #2C5F2D" : "1px solid #EDE8DE",
                    background: payMethod === m.id ? m.bg : "#fff", color: payMethod === m.id ? "#fff" : "#1a1a1a",
                    fontSize: 14, fontWeight: 700, cursor: "pointer", transition: "all 0.2s"
                  }}>{m.label}</button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 5: CONFIRMATION */}
          {step === 5 && (
            <div style={{ padding: "0 24px 24px", textAlign: "center", animation: "fadeUp 0.5s ease" }}>
              <div style={{
                width: 80, height: 80, borderRadius: "50%", background: "#2C5F2D",
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "20px auto 20px", fontSize: 36, color: "#fff",
                animation: "popIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)"
              }}>✓</div>
              <h2 style={{ fontSize: 28, fontWeight: 800, color: "#1a1a1a", margin: "0 0 6px", letterSpacing: "-0.5px" }}>Booking Confirmed!</h2>
              <p style={{ fontSize: 14, color: "#8B7E6A", margin: "0 0 24px" }}>Confirmation sent via WhatsApp & Email</p>

              <div style={{ background: "#fff", borderRadius: 20, border: "1px solid #EDE8DE", padding: 20, textAlign: "left", marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <div style={{ fontSize: 11, color: "#8B7E6A", textTransform: "uppercase", letterSpacing: 1, fontWeight: 600 }}>Booking ID</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "#2C5F2D", fontFamily: "monospace" }}>#CS-2847</div>
                </div>
                <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
                  <div style={{ flex: 1, background: "#F5F0E8", borderRadius: 12, padding: "12px 14px" }}>
                    <div style={{ fontSize: 10, color: "#8B7E6A", textTransform: "uppercase", fontWeight: 600 }}>Check-in</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "#1a1a1a", marginTop: 4 }}>{formatDate(checkIn)}</div>
                    <div style={{ fontSize: 11, color: "#8B7E6A" }}>after 3:00 PM</div>
                  </div>
                  <div style={{ flex: 1, background: "#F5F0E8", borderRadius: 12, padding: "12px 14px" }}>
                    <div style={{ fontSize: 10, color: "#8B7E6A", textTransform: "uppercase", fontWeight: 600 }}>Check-out</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "#1a1a1a", marginTop: 4 }}>{formatDate(checkOut)}</div>
                    <div style={{ fontSize: 11, color: "#8B7E6A" }}>before 11:00 AM</div>
                  </div>
                </div>
                <div style={{ fontSize: 14, color: "#1a1a1a", fontWeight: 600 }}>{selectedRoom?.name}</div>
                <div style={{ fontSize: 13, color: "#8B7E6A", marginTop: 2 }}>{nights} nights · €{total} paid</div>
              </div>

              {/* Action buttons */}
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <button style={{
                  width: "100%", padding: "16px", borderRadius: 14, border: "none",
                  background: "#25D366", color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer"
                }}>💬 Open in WhatsApp</button>
                <button style={{
                  width: "100%", padding: "16px", borderRadius: 14, border: "1px solid #EDE8DE",
                  background: "#fff", color: "#1a1a1a", fontSize: 15, fontWeight: 700, cursor: "pointer"
                }}>📅 Add to Calendar</button>
              </div>

              <div style={{ marginTop: 20, padding: "16px", background: "#E8F0E8", borderRadius: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#2C5F2D" }}>📍 What happens next?</div>
                <div style={{ fontSize: 12, color: "#6B6156", marginTop: 6, lineHeight: 1.6, textAlign: "left" }}>
                  → Confirmation on WhatsApp now<br />
                  → Digital guide 3 days before arrival<br />
                  → Smart lock code 1 day before<br />
                  → Self check-in on arrival day
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom CTA */}
        {step < 5 && (
          <div style={{ padding: "16px 24px 34px", borderTop: "1px solid #EDE8DE", background: "#FDFBF7" }}>
            {step === 0 && (
              <button onClick={() => canProceedDates && goNext()} disabled={!canProceedDates} style={{
                width: "100%", padding: "18px", borderRadius: 16, border: "none",
                background: canProceedDates ? "#2C5F2D" : "#D5CDBD", color: "#fff",
                fontSize: 16, fontWeight: 700, cursor: canProceedDates ? "pointer" : "default",
                transition: "all 0.3s", letterSpacing: "0.3px"
              }}>
                {canProceedDates ? `Continue · ${nights} night${nights > 1 ? "s" : ""}` : "Select your dates"}
              </button>
            )}
            {step === 1 && (
              <button onClick={() => selectedRoom && goNext()} disabled={!selectedRoom} style={{
                width: "100%", padding: "18px", borderRadius: 16, border: "none",
                background: selectedRoom ? "#2C5F2D" : "#D5CDBD", color: "#fff",
                fontSize: 16, fontWeight: 700, cursor: selectedRoom ? "pointer" : "default",
                transition: "all 0.3s"
              }}>
                {selectedRoom ? `Continue · ${selectedRoom.name} · €${selectedRoom.price * nights}` : "Select a room"}
              </button>
            )}
            {step === 2 && (
              <button onClick={goNext} style={{
                width: "100%", padding: "18px", borderRadius: 16, border: "none",
                background: "#2C5F2D", color: "#fff",
                fontSize: 16, fontWeight: 700, cursor: "pointer"
              }}>
                {extrasTotal > 0 ? `Continue · +€${extrasTotal} extras` : "Skip — No extras"}
              </button>
            )}
            {step === 3 && (
              <button onClick={() => canProceedGuest && goNext()} disabled={!canProceedGuest} style={{
                width: "100%", padding: "18px", borderRadius: 16, border: "none",
                background: canProceedGuest ? "#2C5F2D" : "#D5CDBD", color: "#fff",
                fontSize: 16, fontWeight: 700, cursor: canProceedGuest ? "pointer" : "default",
                transition: "all 0.3s"
              }}>
                {canProceedGuest ? "Review Booking" : "Fill in your details"}
              </button>
            )}
            {step === 4 && (
              <button onClick={goNext} style={{
                width: "100%", padding: "18px", borderRadius: 16, border: "none",
                background: "#1a1a1a", color: "#fff",
                fontSize: 16, fontWeight: 700, cursor: "pointer",
                transition: "all 0.3s"
              }}>
                {payMethod === "apple" ? " Pay · €" + total : payMethod === "google" ? "G Pay · €" + total : "Pay €" + total}
              </button>
            )}
          </div>
        )}

        {/* Restart button on confirmation */}
        {step === 5 && (
          <div style={{ padding: "8px 24px 34px", textAlign: "center" }}>
            <button onClick={() => { setStep(0); setSelectedRoom(null); setCheckIn(null); setCheckOut(null); setExtras({}); setGuest({ name: "", email: "", phone: "" }); }}
              style={{ background: "none", border: "none", fontSize: 13, color: "#8B7E6A", cursor: "pointer", textDecoration: "underline" }}>
              ↺ Restart demo
            </button>
          </div>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,500;0,9..40,700;0,9..40,800;1,9..40,400&display=swap');
        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes popIn { from { transform: scale(0); } to { transform: scale(1); } }
        input::placeholder { color: #C4BAA8; }
        ::-webkit-scrollbar { width: 0; }
      `}</style>
    </div>
  );
}
