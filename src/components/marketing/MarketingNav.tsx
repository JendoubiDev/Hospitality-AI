"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogoFull } from "@/components/Logo";
import { createClient } from "@/lib/supabase/client";
import {
  Menu,
  ChevronDown,
  Globe,
  CalendarCheck,
  LayoutDashboard,
  Bot,
  Users,
  Link2,
  UserPlus,
  Sparkles,
  Star,
  Upload,
  LogOut,
} from "lucide-react";
import { MegaMenu } from "@/components/ui/mega-menu";
import { mt, type MarketingLocale, MARKETING_LOCALES } from "@/lib/i18n/marketing-translations";

function initialsFrom(name?: string | null, email?: string | null) {
  const base = (name || email || "").trim();
  if (!base) return "?";
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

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

// Mega-menu feature descriptions per locale
const featureDescriptions: Record<MarketingLocale, Record<string, string>> = {
  en: {
    "booking-widget": "Beautiful booking page your guests will love",
    "smart-dashboard": "Everything you need in one screen",
    "ai-concierge": "24/7 AI chat for your guests",
    "guest-crm": "Know your guests, grow loyalty",
    "channel-sync": "Sync calendars across all platforms",
    "team": "Invite your team, assign roles",
    "ai-assistant": "Manage your B&B by asking",
    "reviews": "More 5-star reviews, automatically",
    "migration": "Switch from any system in minutes",
  },
  it: {
    "booking-widget": "Pagina di prenotazione che i tuoi ospiti ameranno",
    "smart-dashboard": "Tutto quello che ti serve in una schermata",
    "ai-concierge": "Chat AI 24/7 per i tuoi ospiti",
    "guest-crm": "Conosci i tuoi ospiti, fidelizzali",
    "channel-sync": "Sincronizza i calendari su tutte le piattaforme",
    "team": "Invita il team, assegna i ruoli",
    "ai-assistant": "Gestisci il B&B chiedendo",
    "reviews": "Più recensioni a 5 stelle, automaticamente",
    "migration": "Passa da qualsiasi sistema in minuti",
  },
  de: {
    "booking-widget": "Buchungsseite, die Ihre Gäste lieben werden",
    "smart-dashboard": "Alles was Sie brauchen auf einem Bildschirm",
    "ai-concierge": "24/7 KI-Chat für Ihre Gäste",
    "guest-crm": "Kennen Sie Ihre Gäste, stärken Sie die Bindung",
    "channel-sync": "Kalender über alle Plattformen synchronisieren",
    "team": "Team einladen, Rollen zuweisen",
    "ai-assistant": "Verwalten Sie Ihr B&B durch Fragen",
    "reviews": "Mehr 5-Sterne-Bewertungen, automatisch",
    "migration": "Von jedem System in Minuten wechseln",
  },
  fr: {
    "booking-widget": "Page de réservation que vos clients adoreront",
    "smart-dashboard": "Tout ce dont vous avez besoin en un écran",
    "ai-concierge": "Chat IA 24/7 pour vos clients",
    "guest-crm": "Connaissez vos clients, fidélisez-les",
    "channel-sync": "Synchronisez les calendriers sur toutes les plateformes",
    "team": "Invitez votre équipe, assignez les rôles",
    "ai-assistant": "Gérez votre B&B en demandant",
    "reviews": "Plus d'avis 5 étoiles, automatiquement",
    "migration": "Changez de système en quelques minutes",
  },
};

const featureIcons: Record<string, React.ReactNode> = {
  "booking-widget": <CalendarCheck size={20} />,
  "smart-dashboard": <LayoutDashboard size={20} />,
  "ai-concierge": <Bot size={20} />,
  "guest-crm": <Users size={20} />,
  "channel-sync": <Link2 size={20} />,
  "team": <UserPlus size={20} />,
  "ai-assistant": <Sparkles size={20} />,
  "reviews": <Star size={20} />,
  "migration": <Upload size={20} />,
};

interface MarketingNavProps {
  locale?: MarketingLocale;
}

export function MarketingNav({ locale = "en" }: MarketingNavProps) {
  const [open, setOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [accountName, setAccountName] = useState<string | null>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const t = mt[locale].nav;
  const ft = mt[locale].footer;
  const home = locale === "en" ? "/" : `/${locale}`;
  const prefix = locale === "en" ? "" : `/${locale}`;

  // Dashboard label (localized once, reused by desktop + mobile dropdowns)
  const dashboardLabel =
    locale === "it" ? "Dashboard"
      : locale === "de" ? "Dashboard"
      : locale === "fr" ? "Tableau de bord"
      : "Dashboard";
  const signOutLabel =
    locale === "it" ? "Esci"
      : locale === "de" ? "Abmelden"
      : locale === "fr" ? "Déconnexion"
      : "Sign out";

  // Swap the Sign In / Get Started CTAs for a Dashboard link when the user
  // has an active session. Fetches once on mount, falls back to logged-out
  // state on error (API returns 401 for unauthenticated).
  useEffect(() => {
    fetch("/api/auth/role")
      .then(async (r) => {
        if (!r.ok) return null;
        return r.json();
      })
      .then((data) => {
        requestAnimationFrame(() => {
          if (data) {
            setIsLoggedIn(true);
            setAccountName(data.name || null);
            setAccountEmail(data.email || null);
          } else {
            setIsLoggedIn(false);
          }
        });
      })
      .catch(() => requestAnimationFrame(() => setIsLoggedIn(false)));
  }, []);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    // Soft refresh so the server re-reads cookies and the nav updates in place.
    router.refresh();
    setIsLoggedIn(false);
    setAccountName(null);
    setAccountEmail(null);
  }

  const basePath = pathname.replace(/^\/(it|de|fr)/, "") || "/";

  function localizedHref(l: MarketingLocale) {
    const p = l === "en" ? "" : `/${l}`;
    return `${p}${basePath}`;
  }

  const featureKeys = [
    "booking-widget",
    "smart-dashboard",
    "ai-concierge",
    "guest-crm",
    "channel-sync",
    "team",
    "ai-assistant",
    "reviews",
    "migration",
  ];

  const featureLabels: Record<string, string> = {
    "booking-widget": ft.bookingWidget,
    "smart-dashboard": ft.smartDashboard,
    "ai-concierge": ft.aiConcierge,
    "guest-crm": ft.guestCrm,
    "channel-sync": ft.channelSync,
    "team": "Team",
    "ai-assistant": "AI Assistant",
    "reviews": "Reviews",
    "migration": "Migration",
  };

  const navLinks = [
    { label: t.howItWorks, href: `${prefix}/how-it-works` },
    { label: t.pricing, href: `${prefix}/pricing` },
    { label: t.partners, href: `${prefix}/partners` },
    { label: t.services, href: `${prefix}/services` },
  ];

  const descriptions = featureDescriptions[locale] || featureDescriptions.en;

  return (
    <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
      <div className="mx-auto max-w-6xl px-6 flex items-center justify-between h-16">
        {/* Logo */}
        <Link href={home} aria-label="Bedly home">
          <LogoFull />
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          {/* Features mega-menu */}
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
              <div className="absolute top-full -left-[280px] pt-3">
                <MegaMenu
                  items={featureKeys.map((key) => ({
                    icon: featureIcons[key],
                    title: featureLabels[key],
                    desc: descriptions[key],
                    href: `${prefix}/features/${key}`,
                  }))}
                  columns={2}
                  onItemClick={() => setFeaturesOpen(false)}
                  renderLink={({ href, className: cls, onClick, children }) => (
                    <Link key={href} href={href} className={cls} onClick={onClick}>
                      {children}
                    </Link>
                  )}
                />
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

          {isLoggedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="h-9 w-9 rounded-full bg-primary text-primary-foreground text-sm font-semibold flex items-center justify-center hover:opacity-90 transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {initialsFrom(accountName, accountEmail)}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {(accountName || accountEmail) && (
                  <>
                    <DropdownMenuLabel>
                      <div className="font-medium text-foreground truncate">{accountName || accountEmail}</div>
                      {accountName && accountEmail && (
                        <div className="text-xs font-normal text-muted-foreground truncate">{accountEmail}</div>
                      )}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem asChild>
                  <Link href="/manager/home">
                    <LayoutDashboard size={16} /> {dashboardLabel}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleSignOut} className="text-destructive focus:text-destructive">
                  <LogOut size={16} /> {signOutLabel}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/login">{t.signIn}</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/signup">{t.getStarted}</Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile: CTA + hamburger */}
        <div className="flex md:hidden items-center gap-2">
          {isLoggedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="h-9 w-9 rounded-full bg-primary text-primary-foreground text-sm font-semibold flex items-center justify-center hover:opacity-90 transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {initialsFrom(accountName, accountEmail)}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {(accountName || accountEmail) && (
                  <>
                    <DropdownMenuLabel>
                      <div className="font-medium text-foreground truncate">{accountName || accountEmail}</div>
                      {accountName && accountEmail && (
                        <div className="text-xs font-normal text-muted-foreground truncate">{accountEmail}</div>
                      )}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem asChild>
                  <Link href="/manager/home">
                    <LayoutDashboard size={16} /> {dashboardLabel}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleSignOut} className="text-destructive focus:text-destructive">
                  <LogOut size={16} /> {signOutLabel}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button size="sm" asChild>
              <Link href="/signup">{t.getStarted}</Link>
            </Button>
          )}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu">
                <Menu size={22} />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] p-0">
              <SheetTitle className="sr-only">Navigation menu</SheetTitle>
              <div className="flex flex-col h-full">
                {/* Header */}
                <div className="px-6 py-5">
                  <LogoFull />
                </div>
                <Separator />

                {/* Links */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
                  {/* Features group */}
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 pt-2 pb-1">
                    {ft.features}
                  </p>
                  {featureKeys.map((key) => (
                    <Link
                      key={key}
                      href={`${prefix}/features/${key}`}
                      onClick={() => setOpen(false)}
                      className="flex items-start gap-3 rounded-xl p-2.5 hover:bg-muted/50 transition-colors"
                    >
                      <div className="h-8 w-8 rounded-lg bg-muted/50 flex items-center justify-center shrink-0 text-muted-foreground">
                        {featureIcons[key]}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-foreground">{featureLabels[key]}</div>
                        <div className="text-[11px] text-muted-foreground leading-snug">{descriptions[key]}</div>
                      </div>
                    </Link>
                  ))}

                  <Separator className="my-3" />

                  {/* Main links */}
                  {navLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="block px-2 py-2.5 text-sm text-foreground hover:text-foreground transition-colors"
                    >
                      {link.label}
                    </Link>
                  ))}

                  <Separator className="my-3" />

                  {/* Language switcher */}
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 pt-2 pb-1">
                    {ft.language}
                  </p>
                  <div className="flex items-center gap-1 px-2 py-2">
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
                  {isLoggedIn ? (
                    <>
                      <Button className="w-full" asChild>
                        <Link href="/manager/home" onClick={() => setOpen(false)}>{dashboardLabel}</Link>
                      </Button>
                      <Button
                        variant="ghost"
                        className="w-full text-destructive hover:text-destructive"
                        onClick={() => { setOpen(false); handleSignOut(); }}
                      >
                        <LogOut size={16} /> {signOutLabel}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="outline" className="w-full" asChild>
                        <Link href="/login" onClick={() => setOpen(false)}>{t.signIn}</Link>
                      </Button>
                      <Button className="w-full" asChild>
                        <Link href="/signup" onClick={() => setOpen(false)}>{t.getStarted}</Link>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </nav>
  );
}
