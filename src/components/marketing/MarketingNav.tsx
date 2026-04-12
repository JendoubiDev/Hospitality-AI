"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LogoFull } from "@/components/Logo";
import { type MarketingLocale, MARKETING_LOCALES } from "@/lib/i18n/marketing-translations";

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
    { label: links?.[2]?.label || "Partners", href: `${prefix}/partners` },
    { label: links?.[3]?.label || "Services", href: `${prefix}/services` },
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
          {/* Language switcher */}
          <div className="flex items-center gap-1 border-l border-border pl-4">
            {MARKETING_LOCALES.map((l) => (
              <Link
                key={l}
                href={`${l === "en" ? "" : `/${l}`}/bedly`}
                className={`text-xs px-1.5 py-0.5 rounded ${l === locale ? "font-bold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {l.toUpperCase()}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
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
