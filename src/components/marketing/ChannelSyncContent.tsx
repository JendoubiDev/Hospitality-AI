

import { Button } from "@/components/ui/button";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { BreadcrumbSchema, FeatureSchema } from "@/components/marketing/StructuredData";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureGrid } from "@/components/ui/feature-grid";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { FeatureBuiltFor } from "@/components/ui/feature-built-for";
import { FeatureStats } from "@/components/ui/feature-stats";
import {
  Link2,
  RefreshCw,
  ShieldCheck,
  Globe,
  CircleDollarSign,
  Zap,
  Copy,
  ArrowLeftRight,
  Clock,
  BedDouble,
  Timer,
  TrendingUp,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; imgAlt: string };
  features: { badge: string; title: string; items: { title: string; desc: string }[] };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  builtFor: { badge: string; title: string; subtitle: string; items: { title: string; desc: string }[]; imgAlt: string };
  cta: { title: string; subtitle: string; cta: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "Channel Sync",
      title: "One calendar. Every channel.",
      subtitle: "Sync with Booking.com, Airbnb, Vrbo via iCal. No overbookings, no manual updates.",
      cta: "Start free",
      imgAlt: "Calendar sync across multiple booking channels",
    },
    features: {
      badge: "What it can do",
      title: "Keep every channel in sync, effortlessly",
      items: [
        { title: "iCal export", desc: "Unique URL per room, paste into any OTA." },
        { title: "iCal import", desc: "OTA calendars synced every 15 minutes." },
        { title: "No overbookings", desc: "All channels stay in sync automatically." },
        { title: "Works everywhere", desc: "Booking.com, Airbnb, Vrbo, any iCal platform." },
        { title: "Zero cost", desc: "Included in Pro, no extra fees." },
        { title: "No setup complexity", desc: "Just copy-paste URLs. No API keys." },
      ],
    },
    howItWorks: {
      badge: "Get started in minutes",
      title: "Three steps. Zero complexity.",
      steps: [
        { title: "Generate your iCal URL", desc: "Click \"Generate\" in room settings. Copy." },
        { title: "Connect your channels", desc: "Paste into OTAs. Paste their URLs into Bedly." },
        { title: "Stay in sync", desc: "Auto-sync every 15 minutes across all channels." },
      ],
    },
    builtFor: {
      badge: "Built for hosts",
      title: "Stop juggling calendars",
      subtitle: "One platform or five, iCal sync keeps everything aligned. No technical skills needed.",
      items: [
        { title: "Hosts on multiple platforms.", desc: "Bedly + Booking.com + Airbnb, no overbooking." },
        { title: "Busy hosts.", desc: "No more manual calendar updates." },
        { title: "Small properties.", desc: "Even 1-room B&Bs avoid double bookings." },
        { title: "Gradual OTA migration.", desc: "Keep OTA listings, build direct traffic." },
      ],
      imgAlt: "Host managing multiple channels from one dashboard",
    },
    cta: { title: "Stop managing 3 calendars. Manage one.", subtitle: "Free iCal export on all plans.", cta: "Create your booking page" },
    faq: [
      { q: "How does iCal sync work?", a: "Bedly generates a URL per room. OTAs fetch it every 15-30 min. Bedly also fetches OTA calendars to block dates." },
      { q: "Is the sync real-time?", a: "Near real-time. Availability updates within 30 minutes via 15-min polling." },
      { q: "Which platforms are supported?", a: "Any iCal-compatible platform: Booking.com, Airbnb, Vrbo, Expedia, Google Calendar." },
      { q: "Included in the free plan?", a: "iCal export on all plans. Import from OTAs on Pro and Business." },
      { q: "Can overbooking still happen?", a: "Small window (up to 30 min). Minimal risk for small properties. Real-time sync coming in Phase 2." },
    ],
  },
  it: {
    hero: {
      badge: "Sincronizzazione Canali",
      title: "Un calendario. Tutti i canali.",
      subtitle: "Sincronizza con Booking.com, Airbnb, Vrbo via iCal. Zero overbooking, zero aggiornamenti manuali.",
      cta: "Inizia gratis",
      imgAlt: "Sincronizzazione calendario su pi\u00f9 canali",
    },
    features: {
      badge: "Cosa pu\u00f2 fare",
      title: "Ogni canale sincronizzato, senza sforzo",
      items: [
        { title: "Esportazione iCal", desc: "URL unico per camera, incollalo in qualsiasi OTA." },
        { title: "Importazione iCal", desc: "Calendari OTA sincronizzati ogni 15 minuti." },
        { title: "Niente overbooking", desc: "Tutti i canali sincronizzati automaticamente." },
        { title: "Funziona ovunque", desc: "Booking.com, Airbnb, Vrbo, qualsiasi piattaforma iCal." },
        { title: "Costo zero", desc: "Incluso nel piano Pro, nessun extra." },
        { title: "Nessuna complessit\u00e0", desc: "Copia e incolla URL. Nessuna chiave API." },
      ],
    },
    howItWorks: {
      badge: "Inizia in pochi minuti",
      title: "Tre passaggi. Zero complessit\u00e0.",
      steps: [
        { title: "Genera il tuo URL iCal", desc: "Clicca \"Genera\" nelle impostazioni camera. Copia." },
        { title: "Collega i tuoi canali", desc: "Incolla negli OTA. Incolla i loro URL in Bedly." },
        { title: "Resta sincronizzato", desc: "Auto-sync ogni 15 minuti su tutti i canali." },
      ],
    },
    builtFor: {
      badge: "Pensato per gli host",
      title: "Smetti di destreggiarti tra i calendari",
      subtitle: "Una piattaforma o cinque, iCal tiene tutto allineato. Nessuna competenza tecnica.",
      items: [
        { title: "Host su pi\u00f9 piattaforme.", desc: "Bedly + Booking.com + Airbnb, niente overbooking." },
        { title: "Host impegnati.", desc: "Basta aggiornamenti manuali dei calendari." },
        { title: "Piccole strutture.", desc: "Anche 1 camera evita doppie prenotazioni." },
        { title: "Migrazione graduale.", desc: "Mantieni gli OTA, costruisci traffico diretto." },
      ],
      imgAlt: "Host che gestisce pi\u00f9 canali da un'unica dashboard",
    },
    cta: { title: "Smetti di gestire 3 calendari. Gestiscine uno.", subtitle: "Esportazione iCal gratuita su tutti i piani.", cta: "Crea la tua pagina di prenotazione" },
    faq: [
      { q: "Come funziona la sincronizzazione iCal?", a: "Bedly genera un URL per camera. Gli OTA lo recuperano ogni 15-30 min. Bedly blocca anche le date esterne." },
      { q: "La sincronizzazione \u00e8 in tempo reale?", a: "Quasi. La disponibilit\u00e0 si aggiorna entro 30 minuti con polling ogni 15 min." },
      { q: "Quali piattaforme sono supportate?", a: "Qualsiasi piattaforma iCal: Booking.com, Airbnb, Vrbo, Expedia, Google Calendar." },
      { q: "Inclusa nel piano gratuito?", a: "Esportazione iCal su tutti i piani. Importazione dagli OTA su Pro e Business." },
      { q: "L'overbooking pu\u00f2 ancora verificarsi?", a: "Finestra minima (fino a 30 min). Rischio minimale. Sync in tempo reale in Fase 2." },
    ],
  },
  de: {
    hero: {
      badge: "Kanal-Synchronisierung",
      title: "Ein Kalender. Alle Kan\u00e4le.",
      subtitle: "Sync mit Booking.com, Airbnb, Vrbo via iCal. Keine \u00dcberbuchungen, keine manuellen Updates.",
      cta: "Kostenlos starten",
      imgAlt: "Kalendersynchronisierung \u00fcber mehrere Buchungskan\u00e4le",
    },
    features: {
      badge: "Was es kann",
      title: "Jeden Kanal m\u00fchelos synchron halten",
      items: [
        { title: "iCal-Export", desc: "Eindeutige URL pro Zimmer, in jedes OTA einf\u00fcgen." },
        { title: "iCal-Import", desc: "OTA-Kalender alle 15 Minuten synchronisiert." },
        { title: "Keine \u00dcberbuchungen", desc: "Alle Kan\u00e4le automatisch synchron." },
        { title: "Funktioniert \u00fcberall", desc: "Booking.com, Airbnb, Vrbo, jede iCal-Plattform." },
        { title: "Keine Kosten", desc: "Im Pro-Plan enthalten, keine Extras." },
        { title: "Keine Komplexit\u00e4t", desc: "URLs kopieren und einf\u00fcgen. Keine API-Schl\u00fcssel." },
      ],
    },
    howItWorks: {
      badge: "In Minuten starten",
      title: "Drei Schritte. Null Komplexit\u00e4t.",
      steps: [
        { title: "iCal-URL generieren", desc: "\"Generieren\" in Zimmereinstellungen klicken. Kopieren." },
        { title: "Kan\u00e4le verbinden", desc: "In OTAs einf\u00fcgen. Deren URLs in Bedly einf\u00fcgen." },
        { title: "Synchron bleiben", desc: "Auto-Sync alle 15 Minuten \u00fcber alle Kan\u00e4le." },
      ],
    },
    builtFor: {
      badge: "F\u00fcr Gastgeber gebaut",
      title: "Schluss mit dem Kalender-Jonglieren",
      subtitle: "Eine Plattform oder f\u00fcnf — iCal h\u00e4lt alles im Einklang. Keine technischen Kenntnisse n\u00f6tig.",
      items: [
        { title: "Gastgeber auf mehreren Plattformen.", desc: "Bedly + Booking.com + Airbnb, keine \u00dcberbuchung." },
        { title: "Besch\u00e4ftigte Gastgeber.", desc: "Keine manuellen Kalenderupdates mehr." },
        { title: "Kleine Unterk\u00fcnfte.", desc: "Auch 1 Zimmer vermeidet Doppelbuchungen." },
        { title: "Schrittweise OTA-Migration.", desc: "OTA-Inserate behalten, Direktbuchungen aufbauen." },
      ],
      imgAlt: "Gastgeber verwaltet mehrere Kan\u00e4le von einem Dashboard",
    },
    cta: { title: "3 Kalender verwalten? Nur noch einen.", subtitle: "Kostenloser iCal-Export in allen Pl\u00e4nen.", cta: "Buchungsseite erstellen" },
    faq: [
      { q: "Wie funktioniert iCal-Sync?", a: "Bedly generiert eine URL pro Zimmer. OTAs rufen sie alle 15-30 Min ab. Bedly blockiert auch externe Daten." },
      { q: "Ist die Sync in Echtzeit?", a: "Fast. Verf\u00fcgbarkeit aktualisiert sich innerhalb von 30 Minuten mit 15-Min-Polling." },
      { q: "Welche Plattformen?", a: "Jede iCal-kompatible Plattform: Booking.com, Airbnb, Vrbo, Expedia, Google Calendar." },
      { q: "Im kostenlosen Plan enthalten?", a: "iCal-Export in allen Pl\u00e4nen. Import von OTAs in Pro und Business." },
      { q: "Kann \u00dcberbuchung passieren?", a: "Kleines Zeitfenster (bis 30 Min). Minimales Risiko. Echtzeit-Sync in Phase 2." },
    ],
  },
  fr: {
    hero: {
      badge: "Synchronisation des canaux",
      title: "Un calendrier. Tous les canaux.",
      subtitle: "Sync avec Booking.com, Airbnb, Vrbo via iCal. Z\u00e9ro surr\u00e9servation, z\u00e9ro mise \u00e0 jour manuelle.",
      cta: "Commencer gratuitement",
      imgAlt: "Synchronisation calendrier sur plusieurs canaux",
    },
    features: {
      badge: "Ce qu'il peut faire",
      title: "Chaque canal synchronis\u00e9, sans effort",
      items: [
        { title: "Export iCal", desc: "URL unique par chambre, collez dans n'importe quel OTA." },
        { title: "Import iCal", desc: "Calendriers OTA synchronis\u00e9s toutes les 15 min." },
        { title: "Pas de surr\u00e9servation", desc: "Tous les canaux synchronis\u00e9s automatiquement." },
        { title: "Fonctionne partout", desc: "Booking.com, Airbnb, Vrbo, toute plateforme iCal." },
        { title: "Co\u00fbt z\u00e9ro", desc: "Inclus dans le plan Pro, aucun extra." },
        { title: "Aucune complexit\u00e9", desc: "Copier-coller des URLs. Pas de cl\u00e9s API." },
      ],
    },
    howItWorks: {
      badge: "Commencez en minutes",
      title: "Trois \u00e9tapes. Z\u00e9ro complexit\u00e9.",
      steps: [
        { title: "G\u00e9n\u00e9rez votre URL iCal", desc: "Cliquez \"G\u00e9n\u00e9rer\" dans les param\u00e8tres. Copiez." },
        { title: "Connectez vos canaux", desc: "Collez dans les OTA. Collez leurs URLs dans Bedly." },
        { title: "Restez synchronis\u00e9", desc: "Auto-sync toutes les 15 min sur tous les canaux." },
      ],
    },
    builtFor: {
      badge: "Con\u00e7u pour les h\u00f4tes",
      title: "Arr\u00eatez de jongler entre les calendriers",
      subtitle: "Une plateforme ou cinq, iCal garde tout align\u00e9. Aucune comp\u00e9tence technique requise.",
      items: [
        { title: "H\u00f4tes multi-plateformes.", desc: "Bedly + Booking.com + Airbnb, pas de surr\u00e9servation." },
        { title: "H\u00f4tes occup\u00e9s.", desc: "Plus de mises \u00e0 jour manuelles." },
        { title: "Petites propri\u00e9t\u00e9s.", desc: "M\u00eame 1 chambre \u00e9vite les doubles r\u00e9servations." },
        { title: "Migration progressive.", desc: "Gardez les OTA, d\u00e9veloppez le trafic direct." },
      ],
      imgAlt: "H\u00f4te g\u00e9rant plusieurs canaux depuis un tableau de bord",
    },
    cta: { title: "3 calendriers ? G\u00e9rez-en un seul.", subtitle: "Export iCal gratuit sur tous les plans.", cta: "Cr\u00e9er votre page de r\u00e9servation" },
    faq: [
      { q: "Comment fonctionne iCal sync ?", a: "Bedly g\u00e9n\u00e8re une URL par chambre. Les OTA la r\u00e9cup\u00e8rent toutes les 15-30 min. Bedly bloque aussi les dates externes." },
      { q: "Sync en temps r\u00e9el ?", a: "Presque. Disponibilit\u00e9 mise \u00e0 jour en 30 min avec polling toutes les 15 min." },
      { q: "Quelles plateformes ?", a: "Toute plateforme iCal : Booking.com, Airbnb, Vrbo, Expedia, Google Calendar." },
      { q: "Inclus dans le plan gratuit ?", a: "Export iCal sur tous les plans. Import OTA sur Pro et Business." },
      { q: "Surr\u00e9servation possible ?", a: "Petite fen\u00eatre (max 30 min). Risque minimal. Sync temps r\u00e9el en Phase 2." },
    ],
  },
};

const featureIcons = [
  <Link2 key="link" size={20} className="text-primary" />,
  <RefreshCw key="refresh" size={20} className="text-primary" />,
  <ShieldCheck key="shield" size={20} className="text-primary" />,
  <Globe key="globe" size={20} className="text-primary" />,
  <CircleDollarSign key="dollar" size={20} className="text-primary" />,
  <Zap key="zap" size={20} className="text-primary" />,
];

const stepIcons = [
  <Copy key="copy" size={24} className="text-primary" />,
  <ArrowLeftRight key="arrows" size={24} className="text-primary" />,
  <Clock key="clock" size={24} className="text-primary" />,
];

const builtForIcons = [
  <BedDouble key="bed" size={18} />,
  <Timer key="timer" size={18} />,
  <TrendingUp key="trend1" size={18} />,
  <TrendingUp key="trend2" size={18} />,
];

export function ChannelSyncContent({ locale = "en" }: { locale?: Locale }) {
  const t = translations[locale];

  return (
    <main className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: t.faq.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          }),
        }}
      />
      <BreadcrumbSchema items={[{ name: "Home", href: "/" }, { name: "Features", href: "/features" }, { name: "Channel Sync", href: "/features/channel-sync" }]} />
      <FeatureSchema name="Channel Sync" description="iCal calendar sync across all platforms." featureList="iCal sync, Booking.com, Airbnb, Google Calendar, No double bookings" />
      <MarketingNav locale={locale} />

      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        visual={
          <div className="w-full max-w-sm space-y-3">
            {/* Calendar sync visual */}
            {[
              { name: "Airbnb", color: "bg-red-100 text-red-600", status: locale === "it" ? "Sincronizzato" : locale === "de" ? "Synchronisiert" : locale === "fr" ? "Synchronis\u00e9" : "Synced", icon: "🏠" },
              { name: "Booking.com", color: "bg-blue-100 text-blue-600", status: locale === "it" ? "Sincronizzato" : locale === "de" ? "Synchronisiert" : locale === "fr" ? "Synchronis\u00e9" : "Synced", icon: "🅱️" },
              { name: "Bedly", color: "bg-primary/10 text-primary", status: locale === "it" ? "Principale" : locale === "de" ? "Prim\u00e4r" : locale === "fr" ? "Principal" : "Primary", icon: "✦" },
            ].map((channel) => (
              <div key={channel.name} className="rounded-xl border border-border bg-background p-4 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-3">
                  <div className={`h-10 w-10 rounded-lg ${channel.color} flex items-center justify-center text-lg`}>
                    {channel.icon}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-foreground">{channel.name}</div>
                    <div className="text-[11px] text-muted-foreground">iCal feed</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <RefreshCw size={12} className="text-green-500" />
                  <span className="text-[11px] font-medium text-green-600">{channel.status}</span>
                </div>
              </div>
            ))}
            <div className="text-center text-[11px] text-muted-foreground pt-1">
              {locale === "it" ? "↻ Sincronizzazione automatica ogni 15 min" : locale === "de" ? "↻ Automatische Synchronisierung alle 15 Min" : locale === "fr" ? "↻ Synchronisation auto toutes les 15 min" : "↻ Auto-sync every 15 minutes"}
            </div>
          </div>
        }
      >
        <Button size="lg" asChild>
          <a href="/signup">{t.hero.cta}</a>
        </Button>
      </FeatureHero>

      <FeatureGrid
        badge={t.features.badge}
        title={t.features.title}
        items={t.features.items.map((item, i) => ({
          icon: featureIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
      />

      <FeatureSteps
        badge={t.howItWorks.badge}
        title={t.howItWorks.title}
        steps={t.howItWorks.steps.map((step, i) => ({
          icon: stepIcons[i],
          title: step.title,
          desc: step.desc,
        }))}
      />

      {/* Stats — bg-muted/50 */}
      <FeatureStats
        items={[
          { value: "15min", label: locale === "it" ? "Intervallo di sync" : locale === "de" ? "Sync-Intervall" : locale === "fr" ? "Intervalle de sync" : "Sync interval" },
          { value: "0%", label: locale === "it" ? "Rischio overbooking" : locale === "de" ? "Overbooking-Risiko" : locale === "fr" ? "Risque de surbooking" : "Overbooking risk" },
          { value: "∞", label: locale === "it" ? "Canali supportati" : locale === "de" ? "Unterst\u00fctzte Kan\u00e4le" : locale === "fr" ? "Canaux support\u00e9s" : "Channels supported" },
        ]}
        bg="muted"
      />

      {/* BuiltFor — transparent */}
      <FeatureBuiltFor
        badge={t.builtFor.badge}
        title={t.builtFor.title}
        subtitle={t.builtFor.subtitle}
        image="/images/builtfor-host.jpg"
        imageAlt={t.builtFor.imgAlt}
        className="bg-transparent"
        items={t.builtFor.items.map((item, i) => ({
          icon: builtForIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
      />

      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.cta, href: "/signup" }}
      />

      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
