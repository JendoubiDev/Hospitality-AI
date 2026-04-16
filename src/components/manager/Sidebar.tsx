"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { usePlan } from "@/lib/plans/context";
import {
  Home, BookOpen, BedDouble, Calendar, MessageCircle, BarChart3,
  Gift, Users, Settings, LogOut, CheckSquare, Star,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useUserRole } from "@/lib/hooks/useUserRole";

type NavItemDef = { href: string; labelKey: TranslationKey; icon: React.ComponentType<{ size?: number }> };

const mainNav: NavItemDef[] = [
  { href: "/manager/home", labelKey: "nav.home", icon: Home },
  { href: "/manager/bookings", labelKey: "nav.bookings", icon: BookOpen },
  { href: "/manager/calendar", labelKey: "nav.calendar", icon: Calendar },
];

const manageNav: NavItemDef[] = [
  { href: "/manager/rooms", labelKey: "nav.rooms", icon: BedDouble },
  { href: "/manager/guests", labelKey: "nav.guests", icon: Users },
  { href: "/manager/extras", labelKey: "nav.extras", icon: Gift },
  { href: "/manager/tasks", labelKey: "nav.tasks", icon: CheckSquare },
];

const insightsNav: NavItemDef[] = [
  { href: "/manager/stats", labelKey: "nav.stats", icon: BarChart3 },
  { href: "/manager/inbox", labelKey: "nav.inbox", icon: MessageCircle },
  { href: "/manager/reviews", labelKey: "nav.reviews", icon: Star },
];

const collaboratorNavItems: NavItemDef[] = [
  { href: "/manager/tasks", labelKey: "nav.tasks", icon: CheckSquare },
];

function NavItem({
  href, label, icon: Icon, active,
}: {
  href: string; label: string; icon: React.ComponentType<{ size?: number }>; active: boolean;
}) {
  return (
    <Button
      variant="ghost"
      asChild
      className={cn(
        "w-full justify-start gap-3 px-3 h-10 relative",
        active ? "text-primary font-semibold" : "text-muted-foreground"
      )}
    >
      <Link href={href} aria-current={active ? "page" : undefined}>
        {active && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-primary" aria-hidden="true" />
        )}
        <Icon size={18} aria-hidden="true" />
        {label}
      </Link>
    </Button>
  );
}

function NavGroup({ label, items, pathname, unreadCount, t }: {
  label: string;
  items: NavItemDef[];
  pathname: string;
  unreadCount: number;
  t: (key: TranslationKey) => string;
}) {
  return (
    <div className="space-y-0.5">
      <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
        {label}
      </p>
      {items.map((item) => (
        <div key={item.href} className="relative">
          <NavItem
            href={item.href}
            label={t(item.labelKey)}
            icon={item.icon}
            active={pathname.startsWith(item.href)}
          />
          {item.href === "/manager/inbox" && unreadCount > 0 && (
            <Badge variant="destructive" className="absolute right-2 top-1/2 -translate-y-1/2 h-5 min-w-5 flex items-center justify-center text-xs px-1.5">
              {unreadCount}
            </Badge>
          )}
        </div>
      ))}
    </div>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { userRole, loading: roleLoading } = useUserRole();
  const { propertyName, propertyInitials, propertyTagline, propertyLogo } = usePlan();
  const [unreadCount, setUnreadCount] = useState(0);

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

  return (
    <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-card">
      {/* Logo area */}
      <div className="flex h-16 items-center gap-3 px-5">
        {propertyLogo ? (
          <img src={propertyLogo} alt="" className="h-9 w-9 rounded-lg object-cover" />
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            {propertyInitials || "B"}
          </div>
        )}
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-bold leading-tight text-foreground truncate">
            {propertyName || "Bedly"}
          </span>
          {propertyTagline && (
            <span className="text-[11px] text-muted-foreground truncate">
              {propertyTagline}
            </span>
          )}
        </div>
      </div>

      <Separator />

      {/* Navigation */}
      <ScrollArea className="flex-1">
        <nav className="space-y-5 px-3 py-4" aria-label="Main navigation">
          {isCollaborator ? (
            <NavGroup label={t("nav.menu")} items={collaboratorNavItems} pathname={pathname} unreadCount={0} t={t} />
          ) : (
            <>
              <NavGroup label={t("nav.main")} items={mainNav} pathname={pathname} unreadCount={unreadCount} t={t} />
              <NavGroup label={t("nav.manage")} items={manageNav} pathname={pathname} unreadCount={unreadCount} t={t} />
              <NavGroup label={t("nav.insights")} items={insightsNav} pathname={pathname} unreadCount={unreadCount} t={t} />
            </>
          )}
        </nav>
      </ScrollArea>

      <Separator />

      {/* Settings & Sign Out */}
      <div className="p-3 space-y-0.5">
        <NavItem
          href="/manager/settings"
          label={t("nav.settings")}
          icon={Settings}
          active={pathname.startsWith("/manager/settings")}
        />
        {/* Settings sub-links */}
        {pathname.startsWith("/manager/settings") && (
          <div className="pl-9 space-y-0.5">
            {[
              { href: "/manager/settings/property", label: t("settings.property") },
              { href: "/manager/settings/team", label: t("settings.team") },
              { href: "/manager/settings/account", label: t("settings.account") },
              { href: "/manager/settings/billing", label: t("billing.title") },
              { href: "/manager/settings/notifications", label: t("notifications.title") },
              { href: "/manager/settings/import", label: t("import.title") },
            ].map((sub) => (
              <Button
                key={sub.href}
                variant="ghost"
                asChild
                className={cn(
                  "w-full justify-start h-8 text-sm px-3",
                  pathname === sub.href ? "text-primary font-medium" : "text-muted-foreground"
                )}
              >
                <Link href={sub.href}>{sub.label}</Link>
              </Button>
            ))}
          </div>
        )}

        <Separator className="my-2" />

        <Button
          variant="ghost"
          className="w-full justify-start gap-3 px-3 text-muted-foreground h-10 hover:text-destructive"
          onClick={() => signOut()}
        >
          <LogOut size={18} />
          {t("nav.signOut")}
        </Button>
      </div>
    </aside>
  );
}
