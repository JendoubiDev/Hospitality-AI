"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { LogoFull } from "@/components/Logo";
import { Globe } from "lucide-react";
import { mt, type MarketingLocale, MARKETING_LOCALES } from "@/lib/i18n/marketing-translations";

const LOCALE_LABELS: Record<MarketingLocale, string> = {
  en: "English",
  it: "Italiano",
  de: "Deutsch",
  fr: "Français",
};

export function MarketingFooter({ locale = "en" as MarketingLocale }) {
  const [langOpen, setLangOpen] = useState(false);
  const pathname = usePathname();
  const home = locale === "en" ? "/" : `/${locale}`;
  const prefix = locale === "en" ? "" : `/${locale}`;
  const t = mt[locale].footer;

  // Strip locale prefix and /bedly from current path to get the base path
  const basePath = pathname.replace(/^\/(it|de|fr)/, "").replace(/^\/bedly$/, "/") || "/";

  function localizedHref(l: MarketingLocale) {
    const p = l === "en" ? "" : `/${l}`;
    return `${p}${basePath}`;
  }

  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Logo + tagline */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href={home} className="mb-4 inline-block" aria-label="Bedly home">
              <LogoFull />
            </Link>
            <p className="text-sm text-muted-foreground">
              {t.tagline}
            </p>
          </div>

          {/* Bedly */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">Bedly</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link href={`${prefix}/pricing`} className="block hover:text-foreground">{mt[locale].nav.pricing}</Link>
              <Link href={`${prefix}/how-it-works`} className="block hover:text-foreground">{mt[locale].nav.howItWorks}</Link>
              <Link href="/signup" className="block hover:text-foreground">{t.getStarted}</Link>
            </div>
          </div>

          {/* Features */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">{t.features}</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link href={`${prefix}/features/booking-widget`} className="block hover:text-foreground">{t.bookingWidget}</Link>
              <Link href={`${prefix}/features/smart-dashboard`} className="block hover:text-foreground">{t.smartDashboard}</Link>
              <Link href={`${prefix}/features/ai-concierge`} className="block hover:text-foreground">{t.aiConcierge}</Link>
              <Link href={`${prefix}/features/guest-crm`} className="block hover:text-foreground">{t.guestCrm}</Link>
              <Link href={`${prefix}/features/channel-sync`} className="block hover:text-foreground">{t.channelSync}</Link>
              <Link href={`${prefix}/features/team`} className="block hover:text-foreground">Team</Link>
              <Link href={`${prefix}/features/ai-assistant`} className="block hover:text-foreground">AI Assistant</Link>
              <Link href={`${prefix}/features/reviews`} className="block hover:text-foreground">Reviews</Link>
              <Link href={`${prefix}/features/migration`} className="block hover:text-foreground">Migration</Link>
              <span className="block text-muted-foreground">{t.smartLock} <span className="text-xs">({t.comingSoon})</span></span>
              <span className="block text-muted-foreground">{t.mobileApp} <span className="text-xs">({t.comingSoon})</span></span>
            </div>
          </div>

          {/* Resources */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">{t.resources}</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <Link href={`${prefix}/get-listed`} className="block hover:text-foreground">{mt[locale].nav.getListed}</Link>
              <Link href={`${prefix}/partners`} className="block hover:text-foreground">{t.partnerProgram}</Link>
              <Link href={`${prefix}/services`} className="block hover:text-foreground">{t.websiteService}</Link>
              <Link href="/book/00000000-0000-0000-0000-000000000001" className="block hover:text-foreground">{t.liveDemo}</Link>
            </div>
          </div>

          {/* Support */}
          <div>
            <h4 className="font-semibold text-foreground text-sm mb-3">{t.support}</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <a href="mailto:hello@bedly.io" className="block hover:text-foreground">{t.contactUs}</a>
              <Link href={`${prefix}/help`} className="block hover:text-foreground">{t.helpCenter}</Link>
            </div>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} Bedly. {t.allRightsReserved}
          </p>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            {/* Language switcher dropdown */}
            <div
              className="relative"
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
                <div className="absolute bottom-full mb-2 right-0">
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
                        {LOCALE_LABELS[l]}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <Link href={`${prefix}/privacy`} className="hover:text-foreground">{t.privacy}</Link>
            <Link href={`${prefix}/terms`} className="hover:text-foreground">{t.terms}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
