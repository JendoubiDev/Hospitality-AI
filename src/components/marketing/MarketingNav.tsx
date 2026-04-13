"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogoFull } from "@/components/Logo";
import { Globe } from "lucide-react";
import { type MarketingLocale, MARKETING_LOCALES } from "@/lib/i18n/marketing-translations";

const LOCALE_LABELS: Record<MarketingLocale, string> = {
  en: "English",
  it: "Italiano",
  de: "Deutsch",
  fr: "Français",
};

interface NavLink {
  label: string;
  href: string;
}

interface MarketingNavProps {
  links?: NavLink[];
  locale?: MarketingLocale;
  signIn?: string;
  getStarted?: string;
}

export function MarketingNav({ links, locale = "en", signIn = "Sign In", getStarted = "Get started" }: MarketingNavProps) {
  const prefix = locale === "en" ? "" : `/${locale}`;

  const defaultLinks: NavLink[] = [
    { label: links?.[0]?.label || "How it works", href: `${prefix}/bedly#how` },
    { label: links?.[1]?.label || "Pricing", href: `${prefix}/bedly#pricing` },
  ];

  const navLinks = links || defaultLinks;

  return (
    <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
      <div className="mx-auto max-w-6xl px-6 flex items-center justify-between h-16">
        <Link href={`${prefix}/bedly`} aria-label="Bedly home">
          <LogoFull />
        </Link>

        <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-foreground transition-colors">
              {link.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {/* Language switcher — DS DropdownMenu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" aria-label="Change language">
                <Globe size={16} />
                <span className="hidden sm:inline">{LOCALE_LABELS[locale]}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {MARKETING_LOCALES.map((l) => (
                <DropdownMenuItem key={l} asChild>
                  <Link
                    href={`${l === "en" ? "" : `/${l}`}/bedly`}
                    className={l === locale ? "font-medium text-primary" : ""}
                  >
                    {LOCALE_LABELS[l]}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="ghost" size="sm" asChild>
            <Link href="/manager/login">{signIn}</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/signup">{getStarted}</Link>
          </Button>
        </div>
      </div>
    </nav>
  );
}
