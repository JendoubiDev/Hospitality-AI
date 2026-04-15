"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { LogoFull } from "@/components/Logo";
import { Menu, ChevronDown, Globe } from "lucide-react";
import { mt, type MarketingLocale, MARKETING_LOCALES } from "@/lib/i18n/marketing-translations";

const LOCALE_LABELS: Record<MarketingLocale, string> = {
  en: "EN",
  it: "IT",
  de: "DE",
  fr: "FR",
};

const LOCALE_LABELS_FULL: Record<MarketingLocale, string> = {
  en: "English",
  it: "Italiano",
  de: "Deutsch",
  fr: "Français",
};

interface MarketingNavProps {
  locale?: MarketingLocale;
}

export function MarketingNav({ locale = "en" }: MarketingNavProps) {
  const [open, setOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const pathname = usePathname();
  const t = mt[locale].nav;
  const ft = mt[locale].footer;
  const home = locale === "en" ? "/" : `/${locale}`;
  const prefix = locale === "en" ? "" : `/${locale}`;

  // Strip locale prefix to get base path for language switcher
  const basePath = pathname.replace(/^\/(it|de|fr)/, "") || "/";

  function localizedHref(l: MarketingLocale) {
    const p = l === "en" ? "" : `/${l}`;
    return `${p}${basePath}`;
  }

  const featureLinks = [
    { label: ft.bookingWidget, href: `${prefix}/features/booking-widget` },
    { label: ft.smartDashboard, href: `${prefix}/features/smart-dashboard` },
    { label: ft.aiConcierge, href: `${prefix}/features/ai-concierge` },
    { label: ft.guestCrm, href: `${prefix}/features/guest-crm` },
    { label: ft.channelSync, href: `${prefix}/features/channel-sync` },
    { label: "Team", href: `${prefix}/features/team` },
    { label: "AI Assistant", href: `${prefix}/features/ai-assistant` },
    { label: "Reviews", href: `${prefix}/features/reviews` },
  ];

  const navLinks = [
    { label: t.howItWorks, href: `${home}#how` },
    { label: t.pricing, href: `${prefix}/pricing` },
    { label: t.partners, href: `${prefix}/partners` },
    { label: t.services, href: `${prefix}/services` },
    { label: "Blog", href: "/blog" },
  ];

  return (
    <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
      <div className="mx-auto max-w-6xl px-6 flex items-center justify-between h-16">
        {/* Logo */}
        <Link href={home} aria-label="Bedly home">
          <LogoFull />
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          {/* Features dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setFeaturesOpen(true)}
            onMouseLeave={() => setFeaturesOpen(false)}
          >
            <button
              type="button"
              className="flex items-center gap-1 hover:text-foreground transition-colors"
              onClick={() => setFeaturesOpen(!featuresOpen)}
            >
              {ft.features} <ChevronDown size={14} className={`transition-transform ${featuresOpen ? "rotate-180" : ""}`} />
            </button>
            {featuresOpen && (
              <div className="absolute top-full left-0 pt-2">
                <div className="bg-card border border-border rounded-xl shadow-lg py-2 min-w-[200px]">
                  {featureLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="block px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                      onClick={() => setFeaturesOpen(false)}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-foreground transition-colors">
              {link.label}
            </Link>
          ))}
        </div>

        {/* Desktop right: language + auth */}
        <div className="hidden md:flex items-center gap-2">
          {/* Language switcher dropdown */}
          <div
            className="relative mr-2"
            onMouseEnter={() => setLangOpen(true)}
            onMouseLeave={() => setLangOpen(false)}
          >
            <button
              type="button"
              className="flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => setLangOpen(!langOpen)}
              aria-label="Change language"
            >
              <Globe size={16} />
            </button>
            {langOpen && (
              <div className="absolute top-full right-0 pt-2">
                <div className="bg-card border border-border rounded-xl shadow-lg py-2 min-w-[140px]">
                  {MARKETING_LOCALES.map((l) => (
                    <Link
                      key={l}
                      href={localizedHref(l)}
                      onClick={() => setLangOpen(false)}
                      className={`block px-4 py-2 text-sm transition-colors ${
                        l === locale
                          ? "font-bold text-foreground bg-muted/50"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                      }`}
                    >
                      {LOCALE_LABELS_FULL[l]}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <Button variant="ghost" size="sm" asChild>
            <Link href="/login">{t.signIn}</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/signup">{t.getStarted}</Link>
          </Button>
        </div>

        {/* Mobile: CTA + hamburger */}
        <div className="flex md:hidden items-center gap-2">
          <Button size="sm" asChild>
            <Link href="/signup">{t.getStarted}</Link>
          </Button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu">
                <Menu size={22} />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[280px] p-0">
              <SheetTitle className="sr-only">Navigation menu</SheetTitle>
              <div className="flex flex-col h-full">
                {/* Header */}
                <div className="px-6 py-5">
                  <LogoFull />
                </div>
                <Separator />

                {/* Links */}
                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-1">
                  {/* Features group */}
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider pt-2 pb-1">
                    {ft.features}
                  </p>
                  {featureLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="block py-2.5 text-sm text-foreground hover:text-primary transition-colors"
                    >
                      {link.label}
                    </Link>
                  ))}

                  <Separator className="my-3" />

                  {/* Main links */}
                  {navLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="block py-2.5 text-sm text-foreground hover:text-primary transition-colors"
                    >
                      {link.label}
                    </Link>
                  ))}

                  <Separator className="my-3" />

                  {/* Language switcher */}
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider pt-2 pb-1">
                    {ft.language}
                  </p>
                  <div className="flex items-center gap-1 py-2">
                    <Globe size={14} className="text-muted-foreground" />
                    {MARKETING_LOCALES.map((l) => (
                      <Link
                        key={l}
                        href={localizedHref(l)}
                        onClick={() => setOpen(false)}
                        className={`px-2 py-1 rounded text-sm transition-colors ${
                          l === locale
                            ? "font-bold text-foreground bg-muted"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {LOCALE_LABELS[l]}
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Footer buttons */}
                <div className="px-6 py-4 space-y-2 border-t border-border">
                  <Button variant="outline" className="w-full" asChild>
                    <Link href="/login" onClick={() => setOpen(false)}>{t.signIn}</Link>
                  </Button>
                  <Button className="w-full" asChild>
                    <Link href="/signup" onClick={() => setOpen(false)}>{t.getStarted}</Link>
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </nav>
  );
}
