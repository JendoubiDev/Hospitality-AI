"use client";

import { SignOutButton } from "./sign-out-button";
import NotificationBell from "@/components/manager/NotificationBell";
import GlobalSearch from "@/components/manager/GlobalSearch";
import LanguageSwitcher from "@/components/manager/LanguageSwitcher";
import { useI18n } from "@/lib/i18n/context";

export function ManagerHeader() {
  const { t } = useI18n();

  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
      <div className="mx-auto flex max-w-lg lg:max-w-full items-center justify-between px-4 lg:px-8 py-4">
        {/* Mobile: property name */}
        <div className="lg:hidden">
          <h1 className="text-lg font-bold text-foreground">Casa Galati</h1>
          <p className="text-sm text-muted-foreground">Boutique Rooms</p>
        </div>
        {/* Desktop: greeting + search */}
        <div className="hidden lg:flex lg:items-center lg:gap-4">
          <div>
            <h1 className="text-xl font-bold text-foreground">
              {t("home.welcome")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("home.subtitle")}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1">
          <GlobalSearch />
          <NotificationBell />
          <LanguageSwitcher />
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
