"use client";

import Link from "next/link";
import { LogoFull } from "@/components/Logo";
import LanguageSwitcher from "@/components/manager/LanguageSwitcher";
import { useI18n } from "@/lib/i18n/context";
import { PropertyCard, type PropertyCardData } from "./PropertyCard";

interface Props {
  handle: string;
  properties: PropertyCardData[];
}

export function HostHub({ handle, properties }: Props) {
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

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 lg:px-12 py-10 lg:py-16">
        <div className="space-y-2 mb-10">
          <p className="text-sm font-semibold text-muted-foreground tracking-wide">
            @{handle}
          </p>
          <h1 className="text-4xl lg:text-5xl font-bold tracking-tight leading-none text-foreground">
            {t("host.hub.title")}
          </h1>
          <p className="text-base text-muted-foreground max-w-md">
            {t("host.hub.subtitle")}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {properties.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      </main>

      <footer className="shrink-0 border-t border-border py-6">
        <div className="text-center text-xs text-muted-foreground">
          {t("host.hub.poweredBy")} · <Link href="/" className="hover:underline">bedly.io</Link>
        </div>
      </footer>
    </div>
  );
}
