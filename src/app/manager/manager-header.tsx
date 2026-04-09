"use client";

import { SignOutButton } from "./sign-out-button";
import NotificationBell from "@/components/manager/NotificationBell";
import GlobalSearch from "@/components/manager/GlobalSearch";
import LanguageSwitcher from "@/components/manager/LanguageSwitcher";

export function ManagerHeader() {
  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
      <div className="mx-auto flex max-w-lg lg:max-w-full items-center justify-between px-4 lg:px-8 py-3">
        {/* Left: Search (desktop) + property name (mobile) */}
        <div className="flex items-center gap-3">
          <div className="lg:hidden">
            <h1 className="text-lg font-bold text-foreground">Casa Galati</h1>
          </div>
          <div className="hidden lg:block">
            <GlobalSearch />
          </div>
        </div>

        {/* Right: actions */}
        <div className="flex items-center gap-1">
          <div className="lg:hidden">
            <GlobalSearch />
          </div>
          <NotificationBell />
          <LanguageSwitcher />
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
