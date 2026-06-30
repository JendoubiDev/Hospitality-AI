"use client";

import Image from "next/image";
import NotificationBell from "@/components/manager/NotificationBell";
import GlobalSearch from "@/components/manager/GlobalSearch";
import { usePlan } from "@/lib/plans/context";

export function ManagerHeader() {
  const { propertyName, propertyLogo, propertyInitials } = usePlan();
  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
      <div className="mx-auto max-w-lg lg:max-w-6xl px-4 lg:px-8">
        {/* Desktop row */}
        <div className="hidden lg:flex items-center justify-between py-3">
          <GlobalSearch />
          <div className="flex items-center gap-1">
            <NotificationBell />
          </div>
        </div>

        {/* Mobile: single row — logo + search + bell */}
        <div className="lg:hidden flex items-center gap-3 py-2.5">
          {propertyLogo ? (
            <Image src={propertyLogo} alt="" width={32} height={32} className="rounded-lg object-cover shrink-0" />
          ) : (
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground shrink-0">
              {propertyInitials || "B"}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <GlobalSearch />
          </div>
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
