"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/manager/home", label: "Home", icon: "🏠" },
  { href: "/manager/bookings", label: "Bookings", icon: "📋" },
  { href: "/manager/rooms", label: "Rooms", icon: "🛏️" },
  { href: "/manager/calendar", label: "Calendar", icon: "📅" },
  { href: "/manager/stats", label: "Stats", icon: "📊" },
];

export default function BottomTabBar() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background">
      <div className="mx-auto flex max-w-lg">
        {tabs.map((tab) => {
          const active = pathname.startsWith(tab.href);
          return (
            <Button
              key={tab.href}
              variant="ghost"
              asChild
              className={cn(
                "flex-1 flex-col h-auto gap-0.5 rounded-none py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-xs",
                active ? "text-primary font-semibold" : "text-muted-foreground"
              )}
            >
              <Link href={tab.href}>
                <span className="text-xl">{tab.icon}</span>
                <span>{tab.label}</span>
              </Link>
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
