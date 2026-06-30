"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/actions/auth";
import { useSession } from "@/lib/hooks/useSession";
import { useRealtimeChannel } from "@/lib/hooks/useRealtimeChannel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { usePlan } from "@/lib/plans/context";
import {
  Home, BookOpen, BedDouble, Calendar, MessageCircle, BarChart3,
  Gift, Users, Settings, LogOut, CheckSquare, Star, Sparkles,
  CreditCard, Bell, Upload, UserCircle, ChevronUp, Eye, Banknote,
  Building2,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useUserRole } from "@/lib/hooks/useUserRole";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";
import { PropertySwitcher } from "@/components/manager/PropertySwitcher";

type NavItemDef = { href: string; labelKey: TranslationKey; icon: React.ComponentType<{ size?: number }> };

const mainNav: NavItemDef[] = [
  { href: "/manager/home", labelKey: "nav.home", icon: Home },
  { href: "/manager/bookings", labelKey: "nav.bookings", icon: BookOpen },
  { href: "/manager/calendar", labelKey: "nav.calendar", icon: Calendar },
  { href: "/manager/ai", labelKey: "nav.ai", icon: Sparkles },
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
  // /manager/security is internal Bedly-team-only — leaks audit findings,
  // mitigation status, and code references that hosts must not see. Do not
  // re-add to the user-facing nav. Route-level access control tracked
  // separately (Bedly admin role / internal email allowlist).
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
      <Link href={href} prefetch aria-current={active ? "page" : undefined}>
        {active && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-primary" aria-hidden="true" />
        )}
        <Icon size={18} aria-hidden="true" />
        {label}
      </Link>
    </Button>
  );
}

function NavGroup({ label, items, pathname, unreadCount, resolveLabel }: {
  label: string;
  items: NavItemDef[];
  pathname: string;
  unreadCount: number;
  resolveLabel: (key: TranslationKey) => string;
}) {
  return (
    <div className="space-y-0.5">
      <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      {items.map((item) => (
        <div key={item.href} className="relative">
          <NavItem
            href={item.href}
            label={resolveLabel(item.labelKey)}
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

function UserMenuPopover({ t, pathname }: { t: (key: TranslationKey) => string; pathname: string }) {
  const router = useRouter();
  const { user } = useSession();
  const userEmail = user?.email ?? "";

  // /manager/settings/properties is now always visible. The page itself
  // FeatureGate-s on `multi_property`, showing the upgrade prompt to Free/Pro
  // — that's the discoverability surface for the plan boundary. Hiding the
  // link entirely produced the chicken-and-egg where Business users on fresh
  // accounts couldn't reach the page to create their second property.
  const menuItems: Array<{ href: string; label: string; icon: typeof Settings }> = [
    { href: "/manager/settings/property", label: t("settings.property"), icon: Settings },
    { href: "/manager/settings/properties", label: t("settings.properties"), icon: Building2 },
    { href: "/manager/settings/team", label: t("settings.team"), icon: Users },
    { href: "/manager/settings/payouts", label: t("settings.payouts"), icon: Banknote },
    { href: "/manager/settings/account", label: t("settings.account"), icon: UserCircle },
    { href: "/manager/settings/billing", label: t("billing.title"), icon: CreditCard },
    { href: "/manager/settings/notifications", label: t("notifications.title"), icon: Bell },
    { href: "/manager/settings/import", label: t("import.title"), icon: Upload },
    { href: "/manager/settings/visibility", label: t("visibility.tab"), icon: Eye },
  ];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors text-left">
          <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center shrink-0">
            <UserCircle size={18} className="text-muted-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              {userEmail || "Account"}
            </p>
          </div>
          <ChevronUp size={14} className="text-muted-foreground shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-56 p-1.5" sideOffset={8}>
        {/* Email header */}
        <div className="px-2.5 py-2 mb-1">
          <p className="text-xs text-muted-foreground truncate">{userEmail}</p>
        </div>

        {/* Settings links */}
        {menuItems.map((item) => (
          <button
            key={item.href}
            onClick={() => router.push(item.href)}
            className={cn(
              "w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm transition-colors text-left focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
              pathname === item.href ? "text-primary font-medium bg-primary/5" : "text-foreground hover:bg-primary/5"
            )}
          >
            <item.icon size={16} className="text-muted-foreground shrink-0" />
            {item.label}
          </button>
        ))}

        <Separator className="my-1.5" />

        {/* Sign out */}
        <button
          onClick={() => signOut()}
          className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm text-foreground hover:bg-muted/50 hover:text-destructive transition-colors text-left focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          <LogOut size={16} className="text-muted-foreground shrink-0" />
          {t("nav.signOut")}
        </button>
      </PopoverContent>
    </Popover>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { forms } = useUnitLexicon();
  const { userRole, loading: roleLoading } = useUserRole();
  const { propertyId, propertyName, propertyInitials, propertyTagline, propertyLogo } = usePlan();
  const [unreadCount, setUnreadCount] = useState(0);

  const isCollaborator = !roleLoading && userRole?.role === "collaborator";

  const resolveLabel = (key: TranslationKey) =>
    key === "nav.rooms" ? forms.pluralCap : t(key);

  const refetchUnread = useCallback(() => {
    fetch("/api/messages/unread")
      .then((r) => r.json())
      .then((d) => setUnreadCount(d.count || 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refetchUnread();
  }, [refetchUnread]);

  // Realtime subscription: refetch the canonical count on any messages
  // change. INSERT covers new guest messages; UPDATE covers
  // mark-as-read (read=true), which the previous version ignored —
  // hence the badge stuck on the old count until a hard refresh.
  useRealtimeChannel("sidebar-messages", (channel) => {
    channel
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => refetchUnread(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages" },
        () => refetchUnread(),
      );
  }, [refetchUnread]);

  return (
    <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-card">
      {/* Logo area */}
      <div className="flex h-16 items-center gap-3 px-5">
        {propertyLogo ? (
          <Image src={propertyLogo} alt="" width={36} height={36} className="rounded-lg object-cover" />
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
            <span className="text-xs text-muted-foreground truncate">
              {propertyTagline}
            </span>
          )}
        </div>
      </div>

      <Separator />

      {/* Multi-property switcher — self-hides for free/pro plans or when the
          user only owns one property, so single-property accounts see no
          extra chrome here. */}
      <div className="px-3 pt-3">
        <PropertySwitcher />
      </div>

      {/* Navigation — only page links, no settings */}
      <ScrollArea className="flex-1">
        <nav className="space-y-5 px-3 py-4" aria-label="Main navigation">
          {isCollaborator ? (
            <NavGroup label={t("nav.menu")} items={collaboratorNavItems} pathname={pathname} unreadCount={0} resolveLabel={resolveLabel} />
          ) : (
            <>
              <NavGroup label={t("nav.main")} items={mainNav} pathname={pathname} unreadCount={unreadCount} resolveLabel={resolveLabel} />
              <NavGroup label={t("nav.manage")} items={manageNav} pathname={pathname} unreadCount={unreadCount} resolveLabel={resolveLabel} />
              <NavGroup label={t("nav.insights")} items={insightsNav} pathname={pathname} unreadCount={unreadCount} resolveLabel={resolveLabel} />
            </>
          )}
        </nav>
      </ScrollArea>

      <Separator />

      {/* User menu popover — replaces Settings nav + sub-links + Sign Out */}
      <UserMenuPopover t={t} pathname={pathname} />
    </aside>
  );
}
