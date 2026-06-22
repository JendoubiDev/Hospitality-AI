"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeChannel } from "@/lib/hooks/useRealtimeChannel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Bell, BookOpen, MessageCircle, LogIn, LogOut, XCircle, ClipboardList, Wallet, Undo2, ShieldCheck, Banknote } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { formatMoney } from "@/lib/currency";

type Notification = {
  id: string;
  type:
    | "booking"
    | "cancellation"
    | "message"
    | "checkin"
    | "checkout"
    | "task"
    | "payment"
    | "refund"
    | "verification_submitted"
    | "bank_transfer_pending";
  title: string;
  description: string;
  time: string;
  read: boolean;
};

// Read state lives in localStorage — the API does not persist it yet (a
// per-user notifications table is post-pilot scope). Storing the seen IDs
// keeps the badge accurate across reloads and tab switches.
const SEEN_KEY = "bedly.notifications.seen";

function loadSeenIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.filter((x): x is string => typeof x === "string"));
  } catch {
    // Corrupted entry — wipe and start fresh.
  }
  return new Set();
}

function persistSeenIds(ids: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Storage quota or privacy mode — degrade silently to in-memory only.
  }
}

const typeIcons = {
  booking: BookOpen,
  cancellation: XCircle,
  message: MessageCircle,
  checkin: LogIn,
  checkout: LogOut,
  task: ClipboardList,
  payment: Wallet,
  refund: Undo2,
  verification_submitted: ShieldCheck,
  bank_transfer_pending: Banknote,
};

const typeColors = {
  booking: "text-primary",
  cancellation: "text-destructive",
  message: "text-primary",
  checkin: "text-primary",
  checkout: "text-primary",
  task: "text-muted-foreground",
  payment: "text-emerald-600",
  refund: "text-destructive",
  verification_submitted: "text-primary",
  bank_transfer_pending: "text-amber-600",
};

const typeRoutes: Record<string, string> = {
  booking: "/manager/bookings",
  cancellation: "/manager/bookings?status=cancelled",
  message: "/manager/inbox",
  checkin: "/manager/bookings",
  checkout: "/manager/bookings",
  task: "/manager/home",
  payment: "/manager/settings/billing",
  refund: "/manager/settings/billing",
  verification_submitted: "/manager/bookings",
  bank_transfer_pending: "/manager/bookings?status=pending",
};

export default function NotificationBell() {
  const { t } = useI18n();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  // Timer ref for the 2-second delayed mark-all-seen so items stay visually
  // unread long enough for the host to notice them on a quick glance.
  const markSeenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Room IDs scoped to this property — used to filter Realtime bookings events
  // so each host only receives broadcasts for their own rooms (C5 audit fix).
  const [roomIds, setRoomIds] = useState<string[]>([]);
  // Mirror of `notifications` for use inside Realtime callbacks. The payments
  // handler needs to check whether the inbound row's booking is already in
  // the list (cross-tenant noise guard), but the useRealtimeChannel effect
  // is keyed on [roomIds] — without a ref, the callback closes over the
  // initial empty array forever and the guard silently no-ops.
  const notificationsRef = useRef<Notification[]>([]);

  // Clean up mark-seen timer on unmount to avoid setState-on-unmounted-component.
  useEffect(() => {
    return () => {
      if (markSeenTimerRef.current) clearTimeout(markSeenTimerRef.current);
    };
  }, []);

  // Keep the ref in sync with state for cross-render closure reads.
  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  useEffect(() => {
    // Initial fetch — mark items as read if they're already in the seen set
    // from a prior session, so the badge respects history across reloads.
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((data: Notification[]) => {
        if (!Array.isArray(data)) return setNotifications([]);
        const seen = loadSeenIds();
        setNotifications(data.map((n) => ({ ...n, read: n.read || seen.has(n.id) })));
      })
      .catch(() => {});

    // Fetch property rooms once so Realtime subscriptions can be scoped to
    // this property's room IDs. Without this filter, every host receives
    // broadcast events for all tenants (Supabase redacts row data via RLS,
    // but the event itself is still fanned out, wasting Realtime quota).
    // ?all=true is mandatory: the route now rejects requests without either
    // ?all=true (dashboard branch) or ?propertyId= (booking widget branch)
    // with 400 — was previously flooding the console with Bad Request.
    fetch("/api/rooms?all=true")
      .then((r) => r.json())
      .then((data: { id: string }[]) => {
        if (Array.isArray(data)) setRoomIds(data.map((r) => r.id).filter(Boolean));
      })
      .catch(() => {});
  }, []);

  // Open ↔ mark-all-seen: delay 2 seconds so the host has time to notice
  // unread items before the badge clears. Closing before 2s cancels the timer
  // so a quick open-and-close doesn't accidentally mark everything read.
  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (next) {
      markSeenTimerRef.current = setTimeout(() => {
        setNotifications((prev) => {
          if (prev.length === 0) return prev;
          const seen = loadSeenIds();
          let mutated = false;
          for (const n of prev) {
            if (!seen.has(n.id)) {
              seen.add(n.id);
              mutated = true;
            }
          }
          if (mutated) {
            // Prune to last 500 IDs to avoid unbounded localStorage growth.
            const pruned = new Set(Array.from(seen).slice(-500));
            persistSeenIds(pruned);
          }
          return prev.every((n) => n.read) ? prev : prev.map((n) => ({ ...n, read: true }));
        });
      }, 2000);
    } else {
      // Closing before 2s cancels the pending mark-all-seen.
      if (markSeenTimerRef.current) {
        clearTimeout(markSeenTimerRef.current);
        markSeenTimerRef.current = null;
      }
    }
  }, []);

  // Realtime: a new INSERT on bookings = a fresh booking just hit the
  // dashboard. We add it to the bell live; the next /api/notifications
  // refetch fills in the canonical fields.
  // filter: scopes the subscription to this property's rooms (C5 audit fix).
  // When roomIds is empty (still loading) we skip subscription to avoid an
  // unfiltered broadcast that would fan out to all tenants.
  useRealtimeChannel("notification-bell-bookings", (channel) => {
    if (roomIds.length === 0) return;
    const roomFilter = `room_id=in.(${roomIds.join(",")})`;
    channel.on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "bookings", filter: roomFilter },
      (payload) => {
        const row = payload.new as { id?: string; booking_ref?: string } | null;
        const newNotification: Notification = {
          id: `booking-${row?.id ?? Date.now()}`,
          type: "booking",
          title: t("notifications.newBookingReceived"),
          description: row?.booking_ref
            ? `${t("notifications.refPrefix")} #${row.booking_ref}`
            : t("notifications.newBookingDesc"),
          time: t("notifications.justNow"),
          read: false,
        };
        setNotifications((prev) =>
          prev.some((p) => p.id === newNotification.id) ? prev : [newNotification, ...prev]
        );
      }
    );

    // UPDATE events catch status changes — most importantly cancellations.
    channel.on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "bookings", filter: roomFilter },
      (payload) => {
        const next = payload.new as { id?: string; booking_ref?: string; status?: string } | null;
        const prevRow = payload.old as { status?: string } | null;
        if (!next?.id || next.status === prevRow?.status) return;

        if (next.status === "cancelled") {
          const id = `cancellation-${next.id}`;
          const note: Notification = {
            id,
            type: "cancellation",
            title: t("notifications.bookingCancelled"),
            description: next.booking_ref
              ? `${t("notifications.refPrefix")} #${next.booking_ref}`
              : t("notifications.bookingCancelled"),
            time: t("notifications.justNow"),
            read: false,
          };
          setNotifications((prev) =>
            prev.some((p) => p.id === id) ? prev : [note, ...prev]
          );
        }
      }
    );

    // Money-in / money-out: live notifications when a payment row lands.
    // Client-side ownership check: only add if booking_id is in our local
    // notifications set (confirmed it's our booking). This guards against
    // receiving other tenants' payment broadcasts (no property_id on payments
    // table yet — post-pilot schema work tracked separately).
    channel.on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "payments" },
      (payload) => {
        const row = payload.new as {
          id?: string;
          amount?: number | string;
          kind?: string;
          status?: string;
          booking_id?: string;
        } | null;
        if (!row?.id) return;
        // Guard: skip payment events that don't belong to a booking we already
        // know about (i.e. not in our property). Prevents cross-tenant noise.
        // Read through notificationsRef (not the captured `notifications` state)
        // so the guard sees the live list — the channel effect deps are
        // [roomIds] only, so a closure read of `notifications` would forever
        // see the initial empty array and silently let everything through.
        if (row.booking_id) {
          const live = notificationsRef.current;
          const isOurs = live.some((n) => n.id === `booking-${row.booking_id}` || n.id.includes(row.booking_id as string));
          if (!isOurs && live.length > 0) return;
        }
        const amountNum = Number(row.amount ?? 0);
        const isRefund = row.kind === "refund" || amountNum < 0;
        // Only fire for completed payments (or refunds, which arrive completed).
        if (!isRefund && row.status !== "completed") return;
        const id = isRefund ? `refund-${row.id}` : `payment-${row.id}`;
        const note: Notification = {
          id,
          type: isRefund ? "refund" : "payment",
          // Realtime payment payloads carry no property_id; server-built
          // notification titles (Task 11) are the authoritative user-visible
          // source. EUR fallback is acceptable here for the transient bell pop.
          title: isRefund
            ? `${t("notifications.refundIssued")} ${formatMoney(Math.abs(amountNum), "EUR")}`
            : `${t("notifications.paymentReceived")} ${formatMoney(Math.abs(amountNum), "EUR")}`,
          description: t("notifications.justNow"),
          time: t("notifications.justNow"),
          read: false,
        };
        setNotifications((prev) =>
          prev.some((p) => p.id === id) ? prev : [note, ...prev]
        );
      }
    );

    // Verification submitted: triggers when the guest completes the /verify flow.
    // TODO(post-pilot): add property_id column to guest_documents table for
    // row-level Realtime filtering (currently scoped only via RLS).
    channel.on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "guest_documents" },
      (payload) => {
        const next = payload.new as { id?: string; front_photo?: string | null; verified_at?: string | null } | null;
        const prevRow = payload.old as { front_photo?: string | null } | null;
        if (!next?.id) return;
        const justSubmitted = next.front_photo && !prevRow?.front_photo;
        if (!justSubmitted || next.verified_at) return;
        const id = `verification-${next.id}`;
        const note: Notification = {
          id,
          type: "verification_submitted",
          title: t("notifications.verificationSubmitted"),
          description: t("notifications.verificationSubmittedDesc"),
          time: t("notifications.justNow"),
          read: false,
        };
        setNotifications((prev) =>
          prev.some((p) => p.id === id) ? prev : [note, ...prev]
        );
      }
    );
  }, [roomIds]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9"
          aria-label={unreadCount > 0 ? `${t("notifications.aria")} (${t("notifications.ariaUnread").replace("{count}", String(unreadCount))})` : t("notifications.aria")}
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-0.5 -right-0.5 h-4 min-w-4 flex items-center justify-center text-xs px-1 leading-none"
            >
              {unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="px-4 py-3">
          <h3 className="font-semibold text-foreground text-sm">{t("notifications.title")}</h3>
        </div>
        <Separator />
        <div className="max-h-80 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("notifications.empty")}
            </div>
          ) : (
            notifications.map((n) => {
              const Icon = typeIcons[n.type];
              return (
                <button
                  key={n.id}
                  onClick={() => {
                    // Mark this single notification read locally and persist
                    // its ID so the badge stays in sync across reloads.
                    setNotifications((prev) =>
                      prev.map((item) =>
                        item.id === n.id ? { ...item, read: true } : item
                      )
                    );
                    const seen = loadSeenIds();
                    seen.add(n.id);
                    persistSeenIds(seen);
                    setOpen(false);
                    router.push(typeRoutes[n.type]);
                  }}
                  className={cn(
                    "w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 border-b border-border/50 last:border-0",
                    !n.read && "bg-primary/5"
                  )}
                >
                  <div className={cn("mt-0.5 shrink-0", typeColors[n.type])}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground">{n.title}</div>
                    <div className="text-xs text-muted-foreground truncate">{n.description}</div>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">{n.time}</span>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
