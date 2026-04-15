"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { usePlan } from "@/lib/plans/context";
import {
  Home,
  BookOpen,
  BedDouble,
  Calendar,
  MessageCircle,
  BarChart3,
  Gift,
  Users,
  Settings,
  LogOut,
  CheckSquare,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useUserRole } from "@/lib/hooks/useUserRole";

const allNavItems = [
  { href: "/manager/home", labelKey: "nav.home" as TranslationKey, icon: Home },
  { href: "/manager/bookings", labelKey: "nav.bookings" as TranslationKey, icon: BookOpen },
  { href: "/manager/guests", labelKey: "nav.guests" as TranslationKey, icon: Users },
  { href: "/manager/rooms", labelKey: "nav.rooms" as TranslationKey, icon: BedDouble },
  { href: "/manager/extras", labelKey: "nav.extras" as TranslationKey, icon: Gift },
  { href: "/manager/calendar", labelKey: "nav.calendar" as TranslationKey, icon: Calendar },
  { href: "/manager/inbox", labelKey: "nav.inbox" as TranslationKey, icon: MessageCircle },
  { href: "/manager/stats", labelKey: "nav.stats" as TranslationKey, icon: BarChart3 },
  { href: "/manager/tasks", labelKey: "nav.tasks" as TranslationKey, icon: CheckSquare },
];

const collaboratorNavItems = [
  { href: "/manager/tasks", labelKey: "nav.tasks" as TranslationKey, icon: CheckSquare },
];

function NavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  active: boolean;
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
      <Link href={href}>
        {active && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-primary" />
        )}
        <Icon size={18} />
        {label}
      </Link>
    </Button>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { userRole, loading: roleLoading } = useUserRole();
  const { propertyName, propertyInitials, propertyTagline } = usePlan();
  const [unreadCount, setUnreadCount] = useState(0);

  // While loading, show all items to avoid flash. Once resolved, filter by role.
  const navItems =
    !roleLoading && userRole?.role === "collaborator"
      ? collaboratorNavItems
      : allNavItems;

  useEffect(() => {
    // Initial fetch
    fetch("/api/messages/unread")
      .then((r) => r.json())
      .then((d) => setUnreadCount(d.count || 0))
      .catch(() => {});

    // Realtime subscription: increment count on new incoming messages
    const supabase = createClient();
    const channel = supabase
      .channel("sidebar-messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          // Only count incoming messages (direction: 'in')
          if (payload.new?.direction === "in") {
            setUnreadCount((prev) => prev + 1);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-card">
      {/* Logo area */}
      <div className="flex h-20 items-center gap-3 px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
          {propertyInitials || "B"}
        </div>
        <div className="flex flex-col">
          <span className="text-lg font-bold leading-tight text-foreground tracking-tight">
            {propertyName || "Bedly"}
          </span>
          {propertyTagline && (
          <span className="text-xs text-muted-foreground">
            {propertyTagline}
          </span>
          )}
        </div>
      </div>

      <Separator />

      {/* Navigation */}
      <ScrollArea className="flex-1">
        <nav className="space-y-1 px-3 py-4">
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Menu
          </p>
          {navItems.map((item) => (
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
        </nav>
      </ScrollArea>

      <Separator />

      {/* Settings & Sign Out */}
      <div className="p-3 space-y-1">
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
              { href: "/manager/settings/property", label: "Property" },
              { href: "/manager/settings/team", label: "Team" },
              { href: "/manager/settings/account", label: "Account" },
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
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 px-3 text-muted-foreground h-10"
          onClick={() => signOut()}
        >
          <LogOut size={18} />
          {t("nav.signOut")}
        </Button>
      </div>
    </aside>
  );
}
