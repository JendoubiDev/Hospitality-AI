"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { Home, BookOpen, BedDouble, Calendar, MessageCircle, BarChart3, LogOut } from "lucide-react";

const navItems = [
  { href: "/manager/home", label: "Home", icon: Home },
  { href: "/manager/bookings", label: "Bookings", icon: BookOpen },
  { href: "/manager/rooms", label: "Rooms", icon: BedDouble },
  { href: "/manager/calendar", label: "Calendar", icon: Calendar },
  { href: "/manager/inbox", label: "Inbox", icon: MessageCircle },
  { href: "/manager/stats", label: "Stats", icon: BarChart3 },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-card">
      {/* Property branding */}
      <div className="flex h-20 flex-col justify-center px-6">
        <span className="text-lg font-bold text-foreground tracking-tight">Casa Galati</span>
        <span className="text-sm text-muted-foreground">Boutique Rooms · Toscana</span>
      </div>

      <Separator />

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        <p className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Menu
        </p>
        {navItems.map((item) => {
          const active = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Button
              key={item.href}
              variant="ghost"
              asChild
              className={cn(
                "w-full justify-start gap-3 px-3 h-10 relative",
                active
                  ? "text-primary font-semibold"
                  : "text-muted-foreground"
              )}
            >
              <Link href={item.href}>
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-primary" />
                )}
                <Icon size={18} />
                {item.label}
              </Link>
            </Button>
          );
        })}
      </nav>

      <Separator />

      {/* Footer */}
      <div className="p-3">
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
