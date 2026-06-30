"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { signOut } from "@/lib/actions/auth";
import {
  Home, BookOpen, Calendar, MessageCircle, MoreHorizontal, Users, BedDouble,
  Gift, BarChart3, CheckSquare, Star, Settings, LogOut, Sparkles,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useUserRole } from "@/lib/hooks/useUserRole";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { cn } from "@/lib/utils";

type Tab = {
  href: string;
  labelKey: TranslationKey;
  Icon: React.ComponentType<{ size?: number; fill?: string; strokeWidth?: number }>;
};

// 2 tabs left of FAB
const leftTabs: Tab[] = [
  { href: "/manager/home", labelKey: "nav.home", Icon: Home },
  { href: "/manager/bookings", labelKey: "nav.bookings", Icon: BookOpen },
];

// 2 tabs right of FAB
const rightTabs: Tab[] = [
  { href: "/manager/calendar", labelKey: "nav.calendar", Icon: Calendar },
];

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

function TabItem({ href, label, Icon, active, badge }: {
  href: string; label: string;
  Icon: React.ComponentType<{ size?: number; fill?: string; strokeWidth?: number }>;
  active: boolean; badge?: number;
}) {
  return (
    <Link
      href={href}
      prefetch
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex-1 flex flex-col items-center gap-1 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] min-w-0",
        "transition-colors duration-150",
        active ? "text-primary" : "text-muted-foreground"
      )}
    >
      <span className={cn(
        "flex items-center justify-center rounded-full transition-all duration-200",
        active ? "py-1" : "py-1"
      )}>
        <span className="relative">
          <Icon size={22} fill={active ? "currentColor" : "none"} strokeWidth={active ? 1.5 : 1.8} />
          {badge && badge > 0 && (
            <span className="absolute -top-1 -right-1.5 h-2 w-2 rounded-full bg-destructive" />
          )}
        </span>
      </span>
      <span className={cn(
        "text-[11px] leading-none truncate",
        active ? "font-semibold" : "font-medium"
      )}>
        {label}
      </span>
    </Link>
  );
}

export default function BottomTabBar() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { forms } = useUnitLexicon();
  const resolveLabel = (key: TranslationKey) =>
    key === "nav.rooms" ? forms.pluralCap : t(key);
  const { userRole, loading: roleLoading } = useUserRole();
  const [unreadCount, setUnreadCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);

  const isCollaborator = !roleLoading && userRole?.role === "collaborator";
  const isMoreActive = moreTabs.some((tab) => pathname.startsWith(tab.href));
  const isAiActive = pathname.startsWith("/manager/ai");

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

  if (isCollaborator) {
    return (
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background lg:hidden" aria-label="Mobile navigation">
        <div className="mx-auto flex max-w-lg">
          {collaboratorPrimaryTabs.map((tab) => (
            <TabItem
              key={tab.href}
              href={tab.href}
              label={resolveLabel(tab.labelKey)}
              Icon={tab.Icon}
              active={pathname.startsWith(tab.href)}
            />
          ))}
        </div>
      </nav>
    );
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 lg:hidden" aria-label="Mobile navigation">
      {/* Bar background with notch cutout */}
      <div className="relative">
        {/* The actual bar */}
        <div className="flex items-end border-t border-border bg-background">
          {/* Left tabs */}
          {leftTabs.map((tab) => (
            <TabItem
              key={tab.href}
              href={tab.href}
              label={resolveLabel(tab.labelKey)}
              Icon={tab.Icon}
              active={pathname.startsWith(tab.href)}
            />
          ))}

          {/* FAB spacer — reserves space for the floating button */}
          <div className="flex-1 flex flex-col items-center pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <div className="h-6" />
            <span className={cn(
              "text-[11px] leading-none mt-1",
              isAiActive ? "text-primary font-semibold" : "text-muted-foreground font-medium"
            )}>
              {t("nav.ai")}
            </span>
          </div>

          {/* Right tabs */}
          {rightTabs.map((tab) => (
            <TabItem
              key={tab.href}
              href={tab.href}
              label={resolveLabel(tab.labelKey)}
              Icon={tab.Icon}
              active={pathname.startsWith(tab.href)}
            />
          ))}

          {/* More button */}
          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className={cn(
                  "flex-1 flex flex-col items-center gap-1 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] min-w-0",
                  "transition-colors duration-150",
                  isMoreActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                <span className={cn(
                  "flex items-center justify-center rounded-full transition-all duration-200",
                  isMoreActive ? "py-1" : "py-1"
                )}>
                  <span className="relative">
                    <MoreHorizontal size={22} strokeWidth={1.8} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1.5 h-2 w-2 rounded-full bg-destructive" />
                    )}
                  </span>
                </span>
                <span className={cn(
                  "text-[11px] leading-none",
                  isMoreActive ? "font-semibold" : "font-medium"
                )}>
                  {t("nav.more")}
                </span>
              </button>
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
                    <Link
                      key={tab.href}
                      href={tab.href}
                      prefetch
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex flex-col items-center gap-2 py-4 rounded-xl transition-colors",
                        active ? "text-primary font-semibold bg-primary/5" : "text-muted-foreground hover:bg-muted/50"
                      )}
                    >
                      <span className="relative">
                        <tab.Icon size={22} fill={active ? "currentColor" : "none"} strokeWidth={active ? 1.5 : 1.8} />
                        {isInbox && unreadCount > 0 && (
                          <Badge variant="destructive" className="absolute -top-1.5 -right-2.5 h-4 min-w-4 flex items-center justify-center text-xs px-1 leading-none">
                            {unreadCount}
                          </Badge>
                        )}
                      </span>
                      <span className="text-xs">{resolveLabel(tab.labelKey)}</span>
                    </Link>
                  );
                })}
              </div>
              <Separator className="my-3" />
              <button
                onClick={() => { setMoreOpen(false); signOut(); }}
                className="w-full flex items-center gap-3 text-muted-foreground hover:text-destructive h-10 transition-colors"
              >
                <LogOut size={18} />
                {t("nav.signOut")}
              </button>
            </SheetContent>
          </Sheet>
        </div>

        {/* FAB — floating above the bar */}
        <Link
          href="/manager/ai"
          prefetch
          aria-label={t("nav.ai")}
          className={cn(
            "absolute left-1/2 -translate-x-1/2 -top-5",
            "h-14 w-14 rounded-full flex items-center justify-center",
            "shadow-lg transition-transform duration-200 active:scale-95",
            isAiActive
              ? "bg-primary text-primary-foreground shadow-primary/30"
              : "bg-primary text-primary-foreground shadow-primary/20"
          )}
        >
          <Sparkles size={24} fill={isAiActive ? "currentColor" : "none"} strokeWidth={1.8} />
        </Link>
      </div>
    </nav>
  );
}
