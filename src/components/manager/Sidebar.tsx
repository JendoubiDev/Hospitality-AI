"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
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
} from "lucide-react";

const navItems = [
  { href: "/manager/home", label: "Home", icon: Home },
  { href: "/manager/bookings", label: "Bookings", icon: BookOpen },
  { href: "/manager/guests", label: "Guests", icon: Users },
  { href: "/manager/rooms", label: "Rooms", icon: BedDouble },
  { href: "/manager/extras", label: "Extras", icon: Gift },
  { href: "/manager/calendar", label: "Calendar", icon: Calendar },
  { href: "/manager/inbox", label: "Inbox", icon: MessageCircle },
  { href: "/manager/stats", label: "Stats", icon: BarChart3 },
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

  return (
    <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-card">
      {/* Logo area */}
      <div className="flex h-20 items-center gap-3 px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
          CG
        </div>
        <div className="flex flex-col">
          <span className="text-lg font-bold leading-tight text-foreground tracking-tight">
            Casa Galati
          </span>
          <span className="text-xs text-muted-foreground">
            Boutique Rooms &middot; Toscana
          </span>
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
            <NavItem
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={pathname.startsWith(item.href)}
            />
          ))}
        </nav>
      </ScrollArea>

      <Separator />

      {/* Settings & Sign Out */}
      <div className="p-3 space-y-1">
        <NavItem
          href="/manager/settings"
          label="Settings"
          icon={Settings}
          active={pathname.startsWith("/manager/settings")}
        />
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 px-3 text-muted-foreground h-10"
          onClick={() => signOut()}
        >
          <LogOut size={18} />
          Sign Out
        </Button>
      </div>
    </aside>
  );
}
