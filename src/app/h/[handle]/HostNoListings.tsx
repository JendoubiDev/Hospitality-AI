"use client";

import Link from "next/link";
import { LogoFull } from "@/components/Logo";
import LanguageSwitcher from "@/components/manager/LanguageSwitcher";
import { useI18n } from "@/lib/i18n/context";
import { Building2 } from "lucide-react";

export function HostNoListings({ handle }: { handle: string }) {
  const { t } = useI18n();
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="shrink-0">
        <div className="flex items-center justify-between px-6 lg:px-12 h-16">
          <Link href="/" aria-label="Bedly home" className="flex items-center">
            <LogoFull />
          </Link>
          <LanguageSwitcher />
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="text-center space-y-4 max-w-md">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
            <Building2 size={26} className="text-muted-foreground" />
          </div>
          <p className="text-sm font-semibold text-muted-foreground tracking-wide">
            @{handle}
          </p>
          <h1 className="text-3xl font-bold text-foreground">
            {t("host.hub.empty.title")}
          </h1>
          <p className="text-base text-muted-foreground">
            {t("host.hub.empty.subtitle")}
          </p>
        </div>
      </main>
    </div>
  );
}
