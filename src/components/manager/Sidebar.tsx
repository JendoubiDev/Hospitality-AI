"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { Home, BookOpen, BedDouble, Calendar, BarChart3, LogOut } from "lucide-react";

const navItems = [
  { href: "/manager/home", label: "Home", icon: Home },
  { href: "/manager/bookings", label: "Bookings", icon: BookOpen },
  { href: "/manager/rooms", label: "Rooms", icon: BedDouble },
  { href: "/manager/calendar", label: "Calendar", icon: Calendar },
  { href: "/manager/stats", label: "Stats", icon: BarChart3 },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-background">
      <div className="flex h-16 items-center gap-2 px-6">
        <span className="text-xl font-bold text-foreground">Dashboard</span>
      </div>
      <div className="px-4 pb-2">
        <p className="text-xs text-muted-foreground px-2">Casa Serena</p>
      </div>

      <Separator />

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const active = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Button
              key={item.href}
              variant="ghost"
              asChild
              className={cn(
                "w-full justify-start gap-3 px-3",
                active && "bg-primary/10 text-primary font-semibold"
              )}
            >
              <Link href={item.href}>
                <Icon size={18} />
                {item.label}
              </Link>
            </Button>
          );
        })}
      </nav>

      <Separator />

      <div className="p-3">
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 px-3 text-muted-foreground"
          onClick={() => signOut()}
        >
          <LogOut size={18} />
          Sign Out
        </Button>
      </div>
    </aside>
  );
}
