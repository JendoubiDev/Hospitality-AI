"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LogIn, CalendarX2, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { ArrivalItem, ManifestStatus } from "@/app/api/checkin/arrivals/route";

// ─── helpers ────────────────────────────────────────────────────────────────

type CheckinStatus = ArrivalItem["checkinStatus"];

/** Returns the colour token for the traffic-light dot. */
function dotColor(arrival: ArrivalItem): string {
  const { checkinStatus, manifestStatus } = arrival;
  if (checkinStatus === "done" || checkinStatus === "no_show" || checkinStatus === "cancelled") {
    return "bg-muted-foreground/40";
  }
  if (checkinStatus === "ready") return "bg-green-500";
  if (manifestStatus === "partial") return "bg-yellow-500";
  return "bg-red-500"; // not_started
}

function statusLabel(checkinStatus: CheckinStatus, manifestStatus: ManifestStatus): { key: "arrivals.statusDone" | "arrivals.statusNoShow" | "arrivals.statusCancelled" | "arrivals.statusReady" | "arrivals.statusPartial" | "arrivals.statusNotStarted"; variant: "success" | "warning" | "destructive" | "secondary" } {
  if (checkinStatus === "done") return { key: "arrivals.statusDone", variant: "secondary" };
  if (checkinStatus === "no_show") return { key: "arrivals.statusNoShow", variant: "secondary" };
  if (checkinStatus === "cancelled") return { key: "arrivals.statusCancelled", variant: "secondary" };
  if (checkinStatus === "ready") return { key: "arrivals.statusReady", variant: "success" };
  if (manifestStatus === "partial") return { key: "arrivals.statusPartial", variant: "warning" };
  return { key: "arrivals.statusNotStarted", variant: "destructive" };
}

// ─── action stubs ───────────────────────────────────────────────────────────

async function patchCheckinStatus(bookingId: string, status: CheckinStatus) {
  const action = status === "no_show" ? "mark_no_show" : "mark_done";
  const res = await fetch(`/api/checkin/${bookingId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
  if (!res.ok) throw new Error("Failed to update check-in status");
}

async function stubSendAccess(bookingId: string) {
  const res = await fetch(`/api/checkin/${bookingId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "send_access_manually" }),
  });
  if (!res.ok) throw new Error("Failed to send access info");
}

// ─── row actions ─────────────────────────────────────────────────────────────

interface ArrivalRowActionsProps {
  arrival: ArrivalItem;
  onOptimisticUpdate: (bookingId: string, status: CheckinStatus) => void;
}

function ArrivalRowActions({ arrival, onOptimisticUpdate }: ArrivalRowActionsProps) {
  const { t } = useI18n();
  const router = useRouter();
  const { bookingId, bookingRef, guestEmail, checkinStatus, manifestStatus } = arrival;

  const isDone = checkinStatus === "done" || checkinStatus === "no_show" || checkinStatus === "cancelled";
  if (isDone) return null;

  if (checkinStatus === "ready") {
    return (
      <div className="flex gap-2 flex-wrap mt-2 sm:mt-0">
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-7"
          onClick={async (e) => {
            e.stopPropagation();
            try {
              await stubSendAccess(bookingId);
              onOptimisticUpdate(bookingId, "done");
              toast.success(t("arrivals.toastSent").replace("{ref}", bookingRef));
            } catch {
              toast.error(t("arrivals.toastErrorAccess"));
            }
          }}
        >
          {t("arrivals.actionSendManual")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-7 text-destructive hover:text-destructive"
          onClick={async (e) => {
            e.stopPropagation();
            try {
              await patchCheckinStatus(bookingId, "no_show");
              onOptimisticUpdate(bookingId, "no_show");
              toast.success(t("arrivals.toastNoShow").replace("{ref}", bookingRef));
            } catch {
              toast.error(t("arrivals.toastErrorStatus"));
            }
          }}
        >
          {t("arrivals.actionMarkNoShow")}
        </Button>
      </div>
    );
  }

  if (manifestStatus === "partial") {
    return (
      <div className="flex gap-2 flex-wrap mt-2 sm:mt-0">
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-7"
          onClick={(e) => {
            e.stopPropagation();
            router.push(`/manager/bookings/${bookingId}`);
          }}
        >
          {t("arrivals.actionViewManifest")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-7"
          onClick={async (e) => {
            e.stopPropagation();
            try {
              await stubSendAccess(bookingId);
              onOptimisticUpdate(bookingId, "done");
              toast.success(t("arrivals.toastCodeSent").replace("{ref}", bookingRef));
            } catch {
              toast.error(t("arrivals.toastErrorCode"));
            }
          }}
        >
          {t("arrivals.actionSendAnyway")}
        </Button>
      </div>
    );
  }

  // not_started
  return (
    <div className="flex gap-2 flex-wrap mt-2 sm:mt-0">
      {guestEmail && (
        <Button
          size="sm"
          variant="outline"
          className="text-xs h-7"
          asChild
          onClick={(e) => e.stopPropagation()}
        >
          <a href={`mailto:${guestEmail}`}>{t("arrivals.actionContact")}</a>
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        className="text-xs h-7"
        onClick={async (e) => {
          e.stopPropagation();
          try {
            await patchCheckinStatus(bookingId, "done");
            onOptimisticUpdate(bookingId, "done");
            toast.success(t("arrivals.toastDone").replace("{ref}", bookingRef));
          } catch {
            toast.error(t("arrivals.toastErrorStatus"));
          }
        }}
      >
        {t("arrivals.actionMarkDone")}
      </Button>
    </div>
  );
}

// ─── single arrival row ───────────────────────────────────────────────────────

interface ArrivalRowProps {
  arrival: ArrivalItem;
  onOptimisticUpdate: (bookingId: string, status: CheckinStatus) => void;
}

function ArrivalRow({ arrival, onOptimisticUpdate }: ArrivalRowProps) {
  const { t } = useI18n();
  const router = useRouter();
  const { bookingId, guestName, roomName, checkIn, nights, checkinStatus, manifestStatus, guestCount, verifiedCount } = arrival;
  const label = statusLabel(checkinStatus, manifestStatus);
  const dot = dotColor(arrival);
  const isDone = checkinStatus === "done" || checkinStatus === "no_show" || checkinStatus === "cancelled";

  // Format time portion if available (check_in may be a full ISO string or date-only)
  const timeStr = checkIn.includes("T")
    ? new Date(checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => router.push(`/manager/bookings/${bookingId}`)}
      onKeyDown={(e) => e.key === "Enter" && router.push(`/manager/bookings/${bookingId}`)}
      className={cn(
        "group py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 cursor-pointer",
        "hover:bg-muted/30 transition-colors rounded-lg px-2 -mx-2",
        isDone && "opacity-60"
      )}
    >
      {/* Traffic light dot + room + guest */}
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <span
          className={cn("mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-black/5", dot)}
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-sm text-foreground truncate">{roomName}</span>
            <span className="text-sm text-muted-foreground truncate">{guestName}</span>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
            {timeStr ? <span>{t("arrivals.checkInAt").replace("{time}", timeStr)}</span> : <span>{t("arrivals.checkInFlexible")}</span>}
            <span className="text-muted-foreground/50">·</span>
            <span>{(nights === 1 ? t("arrivals.night") : t("arrivals.nights")).replace("{n}", String(nights))}</span>
            {guestCount > 0 && (
              <>
                <span className="text-muted-foreground/50">·</span>
                <span>{t("arrivals.docsCount").replace("{verified}", String(verifiedCount)).replace("{total}", String(guestCount))}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Status badge */}
      <div className="flex items-center gap-2 shrink-0 pl-5 sm:pl-0">
        <Badge variant={label.variant} className="text-xs px-2 py-0.5 whitespace-nowrap">
          {t(label.key)}
        </Badge>
        <ChevronRight size={14} className="text-muted-foreground/40 hidden sm:block group-hover:text-muted-foreground transition-colors" />
      </div>

      {/* Action buttons — full row on mobile, inline on desktop */}
      <div
        className="pl-5 sm:pl-0"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <ArrivalRowActions arrival={arrival} onOptimisticUpdate={onOptimisticUpdate} />
      </div>
    </div>
  );
}

// ─── widget ───────────────────────────────────────────────────────────────────

export function TodayArrivalsWidget() {
  const { t } = useI18n();
  const router = useRouter();
  const [arrivals, setArrivals] = useState<ArrivalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/checkin/arrivals")
      .then((r) => {
        if (!r.ok) throw new Error(`arrivals: ${r.status}`);
        return r.json();
      })
      .then((data) => setArrivals(data.arrivals ?? []))
      .catch((err) => {
        console.error("[TodayArrivalsWidget]", err);
        setError(t("arrivals.errorLoad"));
      })
      .finally(() => setLoading(false));
  }, [t]);

  const handleOptimisticUpdate = useCallback((bookingId: string, status: CheckinStatus) => {
    setArrivals((prev) =>
      prev.map((a) => a.bookingId === bookingId ? { ...a, checkinStatus: status } : a)
    );
  }, []);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground text-center py-4">
          {error}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LogIn size={16} className="text-primary" />
            <CardTitle className="text-base">
              {t("arrivals.title")}
            </CardTitle>
            {arrivals.length > 0 && (
              <Badge variant="secondary" className="text-xs px-2 py-0.5">
                {arrivals.length}
              </Badge>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground"
            onClick={() => router.push("/manager/bookings")}
          >
            {t("arrivals.viewAll")} <ChevronRight size={14} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {arrivals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-center gap-2">
            <CalendarX2 size={28} className="text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">{t("arrivals.empty")}</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {arrivals.map((arrival) => (
              <ArrivalRow
                key={arrival.bookingId}
                arrival={arrival}
                onOptimisticUpdate={handleOptimisticUpdate}
              />
            ))}
          </div>
        )}

        {/* Traffic light legend */}
        {arrivals.length > 0 && (
          <div className="flex gap-4 mt-4 pt-3 border-t border-border text-xs text-muted-foreground flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              {t("arrivals.statusReady")}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-yellow-500" />
              {t("arrivals.statusPartial")}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              {t("arrivals.statusNotStarted")}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-muted-foreground/40" />
              {t("arrivals.statusDoneNoShow")}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
