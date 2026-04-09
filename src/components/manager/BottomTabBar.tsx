"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Home, BookOpen, Users, BedDouble, Gift, Calendar, MessageCircle, BarChart3, CheckSquare, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useUserRole } from "@/lib/hooks/useUserRole";

const allTabs: { href: string; labelKey: TranslationKey; icon: ReactNode }[] = [
  { href: "/manager/home", labelKey: "nav.home", icon: <Home size={20} /> },
  { href: "/manager/bookings", labelKey: "nav.bookings", icon: <BookOpen size={20} /> },
  { href: "/manager/guests", labelKey: "nav.guests", icon: <Users size={20} /> },
  { href: "/manager/rooms", labelKey: "nav.rooms", icon: <BedDouble size={20} /> },
  { href: "/manager/extras", labelKey: "nav.extras", icon: <Gift size={20} /> },
  { href: "/manager/calendar", labelKey: "nav.calendar", icon: <Calendar size={20} /> },
  { href: "/manager/inbox", labelKey: "nav.inbox", icon: <MessageCircle size={20} /> },
  { href: "/manager/stats", labelKey: "nav.stats", icon: <BarChart3 size={20} /> },
  { href: "/manager/tasks", labelKey: "nav.tasks", icon: <CheckSquare size={20} /> },
];

const collaboratorTabs: { href: string; labelKey: TranslationKey; icon: ReactNode }[] = [
  { href: "/manager/tasks", labelKey: "nav.tasks", icon: <CheckSquare size={20} /> },
  { href: "/manager/settings", labelKey: "nav.settings", icon: <Settings size={20} /> },
];

export default function BottomTabBar() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { userRole, loading: roleLoading } = useUserRole();
  const [unreadCount, setUnreadCount] = useState(0);

  // While loading show all tabs to avoid flash. Once resolved, filter by role.
  const tabs =
    !roleLoading && userRole?.role === "collaborator" ? collaboratorTabs : allTabs;

  useEffect(() => {
    const fetchUnread = () =>
      fetch("/api/messages/unread")
        .then((r) => r.json())
        .then((d) => setUnreadCount(d.count || 0))
        .catch(() => {});
    fetchUnread();
    const interval = setInterval(fetchUnread, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background lg:hidden">
      <div className="mx-auto flex max-w-lg">
        {tabs.map((tab) => {
          const active = pathname.startsWith(tab.href);
          return (
            <Button
              key={tab.href}
              variant="ghost"
              asChild
              className={cn(
                "flex-1 flex-col h-auto gap-1 rounded-none py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-sm",
                active ? "text-primary font-semibold" : "text-muted-foreground"
              )}
            >
              <Link href={tab.href}>
                <span className="relative">
                  {tab.icon}
                  {tab.href === "/manager/inbox" && unreadCount > 0 && (
                    <Badge variant="destructive" className="absolute -top-1.5 -right-2.5 h-4 min-w-4 flex items-center justify-center text-[10px] px-1 leading-none">
                      {unreadCount}
                    </Badge>
                  )}
                </span>
                <span>{t(tab.labelKey)}</span>
              </Link>
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
