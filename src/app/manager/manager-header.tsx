"use client";

import { SignOutButton } from "./sign-out-button";
import NotificationBell from "@/components/manager/NotificationBell";
import GlobalSearch from "@/components/manager/GlobalSearch";
import LanguageSwitcher from "@/components/manager/LanguageSwitcher";
import { usePlan } from "@/lib/plans/context";

export function ManagerHeader() {
  const { propertyName } = usePlan();
  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
      <div className="mx-auto max-w-lg lg:max-w-6xl px-4 lg:px-8">
        {/* Desktop row */}
        <div className="hidden lg:flex items-center justify-between py-3">
          <GlobalSearch />
          <div className="flex items-center gap-1">
            <NotificationBell />
            <LanguageSwitcher />
            <SignOutButton />
          </div>
        </div>

        {/* Mobile: top row (name + icons) */}
        <div className="lg:hidden flex items-center justify-between py-3">
          <h1 className="text-lg font-bold text-foreground">{propertyName || "Bedly"}</h1>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <LanguageSwitcher />
          </div>
        </div>

        {/* Mobile: search pill */}
        <div className="lg:hidden pb-3">
          <GlobalSearch />
        </div>
      </div>
    </header>
  );
}
