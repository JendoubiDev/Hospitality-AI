"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { analytics } from "@/lib/analytics/events";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { ChevronLeft, Plus, AlertCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { useScope } from "@/lib/scope/context";
import { formatMoney } from "@/lib/currency";
import { cn } from "@/lib/utils";

type FormError =
  | { kind: "validation"; titleKey: "newBooking.errorRoomTitle"; descKey: "newBooking.errorRoomDesc"; focusFieldId?: string }
  | { kind: "server"; titleKey: "newBooking.errorServerTitle" | "newBooking.errorGenericTitle"; descKey: "newBooking.errorServerDesc" | "newBooking.errorGenericDesc" }
  | { kind: "conflict"; titleKey: "newBooking.errorConflictTitle"; descKey: "newBooking.errorConflictDesc" }
  // Surface the server's verbatim message when it's known-actionable (max
  // guests, validation field detail, etc.) — avoids hiding real causes
  // behind the generic "Errore del server" fallback.
  | { kind: "raw"; message: string };

type Room = { id: string; name: string; price: number; property_id: string };

type Extra = {
  id: string;
  name: string;
  price: number;
  unit: "person/night" | "night" | "one-way" | "flat";
  icon: string | null;
  property_id: string;
};

// Computed line-item total for an extra over the stay. Mirrors the guest
// widget's ExtrasStep.calcExtraPrice — per-night units scale with nights,
// flat/one-way are charged once.
function calcExtraPrice(extra: Extra, nights: number): number {
  switch (extra.unit) {
    case "person/night":
    case "night":
      return extra.price * Math.max(1, nights);
    case "one-way":
    case "flat":
      return extra.price;
  }
}

function extraUnitKey(unit: Extra["unit"]): Parameters<ReturnType<typeof useI18n>["t"]>[0] {
  switch (unit) {
    case "person/night": return "extras.perPersonNight";
    case "night": return "extras.perNight";
    case "one-way": return "extras.oneWay";
    case "flat": return "extras.flatFee";
  }
}

export default function NewBookingPage() {
  return (
    <Suspense>
      <NewBookingForm />
    </Suspense>
  );
}

function NewBookingForm() {
  const { t } = useI18n();
  const { tu } = useUnitLexicon();
  const { currencyFor } = useScope();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const roomTriggerRef = useRef<HTMLButtonElement>(null);

  const prefillCheckIn = searchParams.get("checkIn") || "";
  const prefillCheckOut = searchParams.get("checkOut") || "";

  const [roomId, setRoomId] = useState("");
  const [checkIn, setCheckIn] = useState(prefillCheckIn);
  const [checkOut, setCheckOut] = useState(prefillCheckOut);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [channel, setChannel] = useState("direct");
  const [total, setTotal] = useState("");
  const [notes, setNotes] = useState("");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  // #309 — extras available for the selected room's property + the host's picks.
  const [extras, setExtras] = useState<Extra[]>([]);
  const [selectedExtraIds, setSelectedExtraIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch("/api/rooms?all=true")
      .then((r) => r.json())
      .then((data) => setRooms(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  const selectedRoom = rooms.find((r) => r.id === roomId);
  const selectedPropertyId = selectedRoom?.property_id ?? "";
  const formCurrency = currencyFor(selectedPropertyId || undefined);

  // Fetch extras for the selected room's property. Reset selection when the
  // property changes so a stale pick from another property can't leak through.
  useEffect(() => {
    if (!selectedPropertyId) {
      setExtras([]);
      setSelectedExtraIds(new Set());
      return;
    }
    fetch(`/api/extras?propertyId=${encodeURIComponent(selectedPropertyId)}`)
      .then((r) => r.json())
      .then((data) => setExtras(Array.isArray(data) ? data : []))
      .catch(() => setExtras([]));
    setSelectedExtraIds(new Set());
  }, [selectedPropertyId]);

  const nights =
    checkIn && checkOut
      ? Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000)
      : 0;

  const extrasTotal = extras
    .filter((e) => selectedExtraIds.has(e.id))
    .reduce((sum, e) => sum + calcExtraPrice(e, nights), 0);

  // Auto-calculate suggested total when room / dates / extras change.
  // Field stays editable — a later selection change recomputes the suggestion.
  useEffect(() => {
    if (roomId && checkIn && checkOut) {
      const room = rooms.find((r) => r.id === roomId);
      if (room && nights > 0) {
        const extrasSum = extras
          .filter((e) => selectedExtraIds.has(e.id))
          .reduce((sum, e) => sum + calcExtraPrice(e, nights), 0);
        setTotal(String(room.price * nights + extrasSum));
      }
    }
  }, [roomId, checkIn, checkOut, rooms, nights, extras, selectedExtraIds]);

  const toggleExtra = (id: string) => {
    setSelectedExtraIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  function classifyError(raw: string | undefined): FormError {
    const lc = (raw || "").toLowerCase();
    if (lc.includes("invalid uuid") || lc.includes("room_id")) {
      return { kind: "validation", titleKey: "newBooking.errorRoomTitle", descKey: "newBooking.errorRoomDesc", focusFieldId: "room" };
    }
    if (lc.includes("overlap") || lc.includes("conflict") || lc.includes("not available for the selected dates")) {
      return { kind: "conflict", titleKey: "newBooking.errorConflictTitle", descKey: "newBooking.errorConflictDesc" };
    }
    // Known-actionable server messages: surface verbatim so the host can
    // self-correct without us hiding the cause behind the generic banner.
    // Includes max-guests rejection, field-attributed validation errors,
    // forbidden / no-property cases.
    if (
      raw && (
        lc.includes("too many guests") ||
        lc.includes("max ") ||
        lc.includes("not authenticated") ||
        lc.includes("no property") ||
        lc.includes("forbidden") ||
        lc.includes("room not found")
      )
    ) {
      return { kind: "raw", message: raw };
    }
    // Every other non-ok response (500s, "failed to create guest", etc.) is a server-side issue the host can't fix by editing the form.
    return { kind: "server", titleKey: "newBooking.errorServerTitle", descKey: "newBooking.errorServerDesc" };
  }

  async function submitBooking() {
    setError(null);

    if (!roomId) {
      setError({ kind: "validation", titleKey: "newBooking.errorRoomTitle", descKey: "newBooking.errorRoomDesc", focusFieldId: "room" });
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/bookings/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: roomId,
          check_in: checkIn,
          check_out: checkOut,
          guest_name: guestName,
          guest_email: guestEmail,
          guest_phone: guestPhone,
          channel,
          total: Number(total),
          notes,
          adults,
          children,
          // #309 — persist each selected extra as { id, name, price } where
          // price is the computed line total (unit × nights folded in), the
          // same shape the guest widget stores.
          extras: extras
            .filter((e) => selectedExtraIds.has(e.id))
            .map((e) => ({ id: e.id, name: e.name, price: calcExtraPrice(e, nights) })),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(classifyError(data.error));
        return;
      }

      const booking = await res.json();
      toast.success(`Booking ${booking.booking_ref} created`);
      analytics.bookingCreated(channel);
      router.push("/manager/bookings");
    } catch {
      setError({ kind: "server", titleKey: "newBooking.errorGenericTitle", descKey: "newBooking.errorGenericDesc" });
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitBooking();
  }

  function focusFormField(fieldId: string | undefined) {
    if (!fieldId) return;
    if (fieldId === "room") {
      roomTriggerRef.current?.focus();
      roomTriggerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const el = document.getElementById(fieldId);
    if (el) {
      (el as HTMLElement).focus();
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  return (
    <div className="p-2 lg:p-0 space-y-6 max-w-2xl">
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1 px-2 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft size={16} />
          {t("bookingDetail.backToBookings")}
        </button>
        <h2 className="text-lg font-semibold text-foreground px-2">{t("newBooking.title")}</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("newBooking.details")}</CardTitle>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4 items-start">
              <AlertCircle size={16} className="mt-0.5" />
              <div className="flex-1 space-y-2">
                {error.kind === "raw" ? (
                  <AlertDescription>{error.message}</AlertDescription>
                ) : (
                  <>
                    <AlertTitle>{tu(error.titleKey)}</AlertTitle>
                    <AlertDescription>{tu(error.descKey)}</AlertDescription>
                  </>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {error.kind === "validation" && error.focusFieldId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => focusFormField(error.focusFieldId)}
                    >
                      {tu("newBooking.errorRoomAction")}
                    </Button>
                  )}
                  {error.kind === "server" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => submitBooking()}
                        disabled={loading}
                      >
                        {t("newBooking.errorRetry")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        asChild
                      >
                        <a href="mailto:support@bedly.io?subject=Booking%20creation%20failing">
                          {t("newBooking.errorContactSupport")}
                        </a>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="room">{tu("newBooking.room")}</Label>
              <Select value={roomId} onValueChange={setRoomId}>
                <SelectTrigger ref={roomTriggerRef} id="room">
                  <SelectValue placeholder={tu("newBooking.selectRoom")} />
                </SelectTrigger>
                <SelectContent>
                  {rooms.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name} — {formatMoney(r.price, currencyFor(r.property_id))}{t("common.perNight")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="checkIn">{t("bookingDetail.checkIn")}</Label>
                <DatePicker
                  id="checkIn"
                  value={checkIn}
                  onValueChange={setCheckIn}
                  placeholder={t("bookingDetail.checkIn")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="checkOut">{t("bookingDetail.checkOut")}</Label>
                <DatePicker
                  id="checkOut"
                  value={checkOut}
                  onValueChange={setCheckOut}
                  placeholder={t("bookingDetail.checkOut")}
                  minDate={checkIn ? new Date(`${checkIn}T12:00:00`) : undefined}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestName">{t("newBooking.guestName")}</Label>
              <Input
                id="guestName"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="guestEmail">{t("newBooking.email")}</Label>
                <Input
                  id="guestEmail"
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guestPhone">{t("newBooking.phone")}</Label>
                <Input
                  id="guestPhone"
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="adults">{t("guests.adults")}</Label>
                <Input
                  id="adults"
                  type="number"
                  min={1}
                  max={20}
                  value={adults}
                  onChange={(e) => setAdults(Math.max(1, Math.min(20, parseInt(e.target.value || "1", 10))))}
                />
                <p className="text-xs text-muted-foreground">{t("guests.adultsHint")}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="children">{t("guests.children")}</Label>
                <Input
                  id="children"
                  type="number"
                  min={0}
                  max={20}
                  value={children}
                  onChange={(e) => setChildren(Math.max(0, Math.min(20, parseInt(e.target.value || "0", 10))))}
                />
                <p className="text-xs text-muted-foreground">{t("guests.childrenHint")}</p>
              </div>
            </div>

            {/* #309 — extras selector. Shown once a room is picked. */}
            <div className="space-y-2">
              <Label>{t("newBooking.extras")}</Label>
              <p className="text-xs text-muted-foreground">{t("newBooking.extrasHint")}</p>
              {!roomId ? (
                <p className="text-sm text-muted-foreground py-2">{t("newBooking.extrasPickRoom")}</p>
              ) : extras.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">{t("newBooking.extrasNone")}</p>
              ) : (
                <div className="space-y-2">
                  {extras.map((extra) => {
                    const isSelected = selectedExtraIds.has(extra.id);
                    const lineTotal = calcExtraPrice(extra, nights);
                    return (
                      // A <label> (not a <button>) wraps the row: the DS Checkbox
                      // renders its own <button role="checkbox">, and a <button>
                      // inside a <button> is invalid HTML. The label forwards
                      // clicks to the checkbox (single toggle), so the whole row
                      // is still tappable and keyboard-accessible.
                      <label
                        key={extra.id}
                        className={cn(
                          "w-full flex items-center gap-3 rounded-lg border-2 p-3 text-left transition-colors cursor-pointer",
                          isSelected ? "border-primary bg-primary/5" : "border-border hover:border-primary/30",
                        )}
                      >
                        <span className="text-xl shrink-0">{extra.icon || "✨"}</span>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-foreground">{extra.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatMoney(extra.price, formCurrency)} · {t(extraUnitKey(extra.unit))}
                          </div>
                        </div>
                        <div className="text-sm font-semibold text-foreground shrink-0">{formatMoney(lineTotal, formCurrency)}</div>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleExtra(extra.id)}
                          className="h-5 w-5 shrink-0"
                        />
                      </label>
                    );
                  })}
                  {extrasTotal > 0 && (
                    <p className="text-xs text-right text-muted-foreground">
                      {t("newBooking.extras")}: <span className="font-semibold text-foreground">{formatMoney(extrasTotal, formCurrency)}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="channel">{t("newBooking.channel")}</Label>
                <Select value={channel} onValueChange={setChannel}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="direct">{t("channel.direct")}</SelectItem>
                    <SelectItem value="phone">{t("channel.phone")}</SelectItem>
                    <SelectItem value="walk-in">{t("channel.walkIn")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="total">{t("newBooking.total")}</Label>
                <Input
                  id="total"
                  type="number"
                  min="0"
                  step="0.01"
                  value={total}
                  onChange={(e) => setTotal(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">{t("newBooking.notes")}</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </div>

            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={loading}>
                <Plus size={16} className="mr-2" />
                {loading ? "..." : t("newBooking.create")}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.back()}>
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
