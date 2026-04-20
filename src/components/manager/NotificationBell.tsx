"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Bell, BookOpen, MessageCircle, LogIn, ClipboardList } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

type Notification = {
  id: string;
  type: "booking" | "message" | "checkin" | "task";
  title: string;
  description: string;
  time: string;
  read: boolean;
};

const typeIcons = {
  booking: BookOpen,
  message: MessageCircle,
  checkin: LogIn,
  task: ClipboardList,
};

const typeColors = {
  booking: "text-primary",
  message: "text-primary",
  checkin: "text-primary",
  task: "text-muted-foreground",
};

const typeRoutes: Record<string, string> = {
  booking: "/manager/bookings",
  message: "/manager/inbox",
  checkin: "/manager/bookings",
  task: "/manager/home",
};

export default function NotificationBell() {
  const { t } = useI18n();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Initial fetch
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((data) => setNotifications(Array.isArray(data) ? data : []))
      .catch(() => {});

    // Realtime subscription: add a notification on new booking INSERT.
    // Unique channel name per mount prevents the "cannot add postgres_changes
    // callbacks after subscribe()" error when React StrictMode remounts the
    // effect faster than Supabase can tear down the previous channel.
    const supabase = createClient();
    const channelId = `notification-bell-bookings-${Math.random().toString(36).slice(2, 10)}`;
    const channel = supabase.channel(channelId);
    channel
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "bookings" },
        (payload) => {
          const newNotification: Notification = {
            id: payload.new?.id ?? String(Date.now()),
            type: "booking",
            title: "New booking received",
            description: payload.new?.booking_ref
              ? `Ref #${payload.new.booking_ref}`
              : "A new booking was just made",
            time: "just now",
            read: false,
          };
          setNotifications((prev) => [newNotification, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9"
          aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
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
