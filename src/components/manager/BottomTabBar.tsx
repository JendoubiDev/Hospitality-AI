"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  Home, BookOpen, Calendar, MessageCircle, MoreHorizontal, Users, BedDouble,
  Gift, BarChart3, CheckSquare, Star, Settings, LogOut, Sparkles,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { signOut } from "@/lib/actions/auth";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useUserRole } from "@/lib/hooks/useUserRole";

type Tab = {
  href: string;
  labelKey: TranslationKey;
  Icon: React.ComponentType<{ size?: number; className?: string; fill?: string; strokeWidth?: number }>;
};

// Primary tabs shown in bottom bar (max 5)
const primaryTabs: Tab[] = [
  { href: "/manager/home", labelKey: "nav.home", Icon: Home },
  { href: "/manager/bookings", labelKey: "nav.bookings", Icon: BookOpen },
  { href: "/manager/ai", labelKey: "nav.ai", Icon: Sparkles },
  { href: "/manager/calendar", labelKey: "nav.calendar", Icon: Calendar },
];

// Secondary tabs shown in "More" sheet
const moreTabs: Tab[] = [
  { href: "/manager/stats", labelKey: "nav.stats", Icon: BarChart3 },
  { href: "/manager/inbox", labelKey: "nav.inbox", Icon: MessageCircle },
  { href: "/manager/guests", labelKey: "nav.guests", Icon: Users },
  { href: "/manager/rooms", labelKey: "nav.rooms", Icon: BedDouble },
  { href: "/manager/extras", labelKey: "nav.extras", Icon: Gift },
  { href: "/manager/tasks", labelKey: "nav.tasks", Icon: CheckSquare },
  { href: "/manager/reviews", labelKey: "nav.reviews", Icon: Star },
  { href: "/manager/settings", labelKey: "nav.settings", Icon: Settings },
];

const collaboratorPrimaryTabs: Tab[] = [
  { href: "/manager/tasks", labelKey: "nav.tasks", Icon: CheckSquare },
  { href: "/manager/settings", labelKey: "nav.settings", Icon: Settings },
];

export default function BottomTabBar() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { userRole, loading: roleLoading } = useUserRole();
  const [unreadCount, setUnreadCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);

  const isCollaborator = !roleLoading && userRole?.role === "collaborator";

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

  // Collaborators don't need "More" — they only see 2 tabs
  if (isCollaborator) {
    return (
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background lg:hidden" aria-label="Mobile navigation">
        <div className="mx-auto flex max-w-lg">
          {collaboratorPrimaryTabs.map((tab) => {
            const active = pathname.startsWith(tab.href);
            return (
              <Button key={tab.href} variant="ghost" asChild className={cn(
                "flex-1 flex-col h-auto gap-1 rounded-none py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-sm",
                active ? "text-primary font-semibold" : "text-muted-foreground"
              )}>
                <Link href={tab.href} aria-current={active ? "page" : undefined}>
                  <span className={cn("transition-transform duration-150", active && "scale-110")} aria-hidden="true">
                    <tab.Icon size={20} fill={active ? "currentColor" : "none"} strokeWidth={active ? 1.5 : 2} />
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

  const isMoreActive = moreTabs.some((tab) => pathname.startsWith(tab.href));

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background lg:hidden" aria-label="Mobile navigation">
      <div className="flex">
        {primaryTabs.map((tab) => {
          const active = pathname.startsWith(tab.href);
          const TabIcon = tab.Icon;
          return (
            <Button key={tab.href} variant="ghost" asChild className={cn(
              "flex-1 flex-col h-auto gap-0.5 rounded-none py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-xs min-w-0 px-1",
              active ? "text-primary font-semibold" : "text-muted-foreground"
            )}>
              <Link href={tab.href} aria-current={active ? "page" : undefined}>
                <span className={cn(
                  "relative flex items-center justify-center transition-all duration-200",
                  active ? "bg-primary/10 rounded-full px-4 py-1.5" : "py-1.5"
                )} aria-hidden="true">
                  <TabIcon size={20} fill={active ? "currentColor" : "none"} strokeWidth={active ? 1.5 : 2} />
                  {tab.href === "/manager/inbox" && unreadCount > 0 && (
                    <Badge variant="destructive" className="absolute -top-1.5 -right-2.5 h-4 min-w-4 flex items-center justify-center text-xs px-1 leading-none">
                      {unreadCount}
                    </Badge>
                  )}
                </span>
                <span className="truncate">{t(tab.labelKey)}</span>
              </Link>
            </Button>
          );
        })}

        {/* More button */}
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" className={cn(
              "flex-1 flex-col h-auto gap-0.5 rounded-none py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-xs min-w-0 px-1",
              isMoreActive ? "text-primary font-semibold" : "text-muted-foreground"
            )}>
              <span className="relative">
                <MoreHorizontal size={20} />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-destructive" />
                )}
              </span>
              <span>{t("nav.more")}</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]">
            <SheetHeader>
              <SheetTitle className="text-left">{t("nav.menu")}</SheetTitle>
            </SheetHeader>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-4">
              {moreTabs.map((tab) => {
                const active = pathname.startsWith(tab.href);
                const isInbox = tab.href === "/manager/inbox";
                return (
                  <Button
                    key={tab.href}
                    variant="ghost"
                    asChild
                    className={cn(
                      "flex-col h-auto gap-2 py-4 rounded-xl relative",
                      active ? "text-primary font-semibold bg-primary/5" : "text-muted-foreground"
                    )}
                    onClick={() => setMoreOpen(false)}
                  >
                    <Link href={tab.href}>
                      <span className="relative">
                        <tab.Icon size={20} fill={active ? "currentColor" : "none"} strokeWidth={active ? 1.5 : 2} />
                        {isInbox && unreadCount > 0 && (
                          <Badge variant="destructive" className="absolute -top-1.5 -right-2.5 h-4 min-w-4 flex items-center justify-center text-xs px-1 leading-none">
                            {unreadCount}
                          </Badge>
                        )}
                      </span>
                      <span className="text-xs">{t(tab.labelKey)}</span>
                    </Link>
                  </Button>
                );
              })}
            </div>
            <Separator className="my-3" />
            <Button
              variant="ghost"
              className="w-full justify-start gap-3 text-muted-foreground hover:text-destructive h-10"
              onClick={() => { setMoreOpen(false); signOut(); }}
            >
              <LogOut size={18} />
              {t("nav.signOut")}
            </Button>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}
