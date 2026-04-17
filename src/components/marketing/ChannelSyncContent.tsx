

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
      subtitle: "Sync your Bedly calendar with Booking.com, Airbnb, and Vrbo. No more overbookings, no more manual updates. Copy a link, paste it — done.",
      cta: "Start free",
      imgAlt: "Dashboard showing calendar sync across multiple booking channels",
    },
    features: {
      badge: "What it can do",
      title: "Keep every channel in sync, effortlessly",
      items: [
        { title: "iCal export", desc: "Generate a unique URL per room, paste into any OTA." },
        { title: "iCal import", desc: "Add OTA calendar URLs, Bedly syncs every 15 minutes." },
        { title: "No overbookings", desc: "All channels stay in sync automatically." },
        { title: "Works everywhere", desc: "Booking.com, Airbnb, Vrbo, and any iCal-compatible platform." },
        { title: "Zero cost", desc: "Included in Pro plan, no extra fees." },
        { title: "No setup complexity", desc: "No OAuth, no API keys. Just copy-paste URLs." },
      ],
    },
    howItWorks: {
      badge: "Get started in minutes",
      title: "Three steps. Zero complexity.",
      steps: [
        { title: "Generate your iCal URL", desc: "In room settings, click \"Generate\". Copy the URL." },
        { title: "Connect your channels", desc: "Paste the URL into Booking.com, Airbnb, or any platform. Paste their URLs back into Bedly." },
        { title: "Stay in sync", desc: "Bedly checks every 15 minutes. Availability updates automatically across all channels." },
      ],
    },
    builtFor: {
      badge: "Built for hosts",
      title: "Stop juggling calendars",
      subtitle: "Whether you list on one platform or five, iCal sync keeps everything aligned. No training, no technical skills required.",
      items: [
        { title: "Hosts on multiple platforms.", desc: "List on Bedly + Booking.com + Airbnb without overbooking risk." },
        { title: "Busy hosts.", desc: "Stop spending 10 minutes per booking updating calendars manually." },
        { title: "Small properties.", desc: "Even 1-room B&Bs benefit from avoiding double bookings." },
        { title: "Gradual OTA migration.", desc: "Keep your OTA listings while building direct booking traffic." },
      ],
      imgAlt: "Host managing multiple booking channels from a single dashboard",
    },
    cta: { title: "Stop managing 3 calendars. Manage one.", subtitle: "Connect your channels in 2 minutes. Free iCal export on all plans.", cta: "Create your booking page" },
    faq: [
      { q: "How does iCal sync work?", a: "Bedly generates a calendar URL for each room. OTAs fetch this URL every 15-30 minutes to see which dates are booked. Bedly also fetches OTA calendars to block dates from external bookings." },
      { q: "Is the sync real-time?", a: "Not quite. OTAs poll every 15-30 minutes. Bedly imports every 15 minutes. In practice, availability updates within 30 minutes." },
      { q: "Which platforms are supported?", a: "Any platform that supports iCal import/export: Booking.com, Airbnb, Vrbo, Expedia, Google Calendar, and many more." },
      { q: "Is channel sync included in the free plan?", a: "iCal export is available on all plans. iCal import (from OTAs to Bedly) is available on Pro and Business plans." },
      { q: "Can overbooking still happen?", a: "There is a small window (up to 30 minutes) where a room could be double-booked. For most small properties, this risk is minimal. Phase 2 will add real-time sync." },
    ],
  },
  it: {
    hero: {
      badge: "Sincronizzazione Canali",
      title: "Un calendario. Tutti i canali.",
      subtitle: "Sincronizza il calendario Bedly con Booking.com, Airbnb e Vrbo. Niente pi\u00f9 overbooking, niente pi\u00f9 aggiornamenti manuali. Copia un link, incollalo — fatto.",
      cta: "Inizia gratis",
      imgAlt: "Dashboard con sincronizzazione calendario su pi\u00f9 canali di prenotazione",
    },
    features: {
      badge: "Cosa pu\u00f2 fare",
      title: "Mantieni ogni canale sincronizzato, senza sforzo",
      items: [
        { title: "Esportazione iCal", desc: "Genera un URL unico per camera, incollalo in qualsiasi OTA." },
        { title: "Importazione iCal", desc: "Aggiungi gli URL dei calendari OTA, Bedly sincronizza ogni 15 minuti." },
        { title: "Niente overbooking", desc: "Tutti i canali restano sincronizzati automaticamente." },
        { title: "Funziona ovunque", desc: "Booking.com, Airbnb, Vrbo e qualsiasi piattaforma compatibile con iCal." },
        { title: "Costo zero", desc: "Incluso nel piano Pro, nessun costo aggiuntivo." },
        { title: "Nessuna complessit\u00e0", desc: "Niente OAuth, niente chiavi API. Basta copiare e incollare URL." },
      ],
    },
    howItWorks: {
      badge: "Inizia in pochi minuti",
      title: "Tre passaggi. Zero complessit\u00e0.",
      steps: [
        { title: "Genera il tuo URL iCal", desc: "Nelle impostazioni della camera, clicca \"Genera\". Copia l'URL." },
        { title: "Collega i tuoi canali", desc: "Incolla l'URL in Booking.com, Airbnb o qualsiasi piattaforma. Incolla i loro URL in Bedly." },
        { title: "Resta sincronizzato", desc: "Bedly controlla ogni 15 minuti. La disponibilit\u00e0 si aggiorna automaticamente su tutti i canali." },
      ],
    },
    builtFor: {
      badge: "Pensato per gli host",
      title: "Smetti di destreggiarti tra i calendari",
      subtitle: "Che tu sia presente su una piattaforma o cinque, la sincronizzazione iCal tiene tutto allineato. Nessun addestramento, nessuna competenza tecnica richiesta.",
      items: [
        { title: "Host su pi\u00f9 piattaforme.", desc: "Pubblica su Bedly + Booking.com + Airbnb senza rischio di overbooking." },
        { title: "Host impegnati.", desc: "Smetti di perdere 10 minuti per prenotazione ad aggiornare i calendari manualmente." },
        { title: "Piccole strutture.", desc: "Anche i B&B con 1 sola camera beneficiano dall'evitare doppie prenotazioni." },
        { title: "Migrazione graduale dagli OTA.", desc: "Mantieni le tue inserzioni OTA mentre costruisci traffico di prenotazioni dirette." },
      ],
      imgAlt: "Host che gestisce pi\u00f9 canali di prenotazione da un'unica dashboard",
    },
    cta: { title: "Smetti di gestire 3 calendari. Gestiscine uno.", subtitle: "Collega i tuoi canali in 2 minuti. Esportazione iCal gratuita su tutti i piani.", cta: "Crea la tua pagina di prenotazione" },
    faq: [
      { q: "Come funziona la sincronizzazione iCal?", a: "Bedly genera un URL calendario per ogni camera. Gli OTA recuperano questo URL ogni 15-30 minuti per vedere quali date sono prenotate. Bedly recupera anche i calendari OTA per bloccare le date delle prenotazioni esterne." },
      { q: "La sincronizzazione \u00e8 in tempo reale?", a: "Non esattamente. Gli OTA controllano ogni 15-30 minuti. Bedly importa ogni 15 minuti. In pratica, la disponibilit\u00e0 si aggiorna entro 30 minuti." },
      { q: "Quali piattaforme sono supportate?", a: "Qualsiasi piattaforma che supporta importazione/esportazione iCal: Booking.com, Airbnb, Vrbo, Expedia, Google Calendar e molte altre." },
      { q: "La sincronizzazione \u00e8 inclusa nel piano gratuito?", a: "L'esportazione iCal \u00e8 disponibile su tutti i piani. L'importazione iCal (dagli OTA a Bedly) \u00e8 disponibile nei piani Pro e Business." },
      { q: "L'overbooking pu\u00f2 ancora verificarsi?", a: "C'\u00e8 una piccola finestra (fino a 30 minuti) in cui una camera potrebbe essere prenotata due volte. Per la maggior parte delle piccole strutture, questo rischio \u00e8 minimo. La Fase 2 aggiunger\u00e0 la sincronizzazione in tempo reale." },
    ],
  },
  de: {
    hero: {
      badge: "Kanal-Synchronisierung",
      title: "Ein Kalender. Alle Kan\u00e4le.",
      subtitle: "Synchronisieren Sie Ihren Bedly-Kalender mit Booking.com, Airbnb und Vrbo. Keine \u00dcberbuchungen mehr, keine manuellen Updates. Link kopieren, einf\u00fcgen — fertig.",
      cta: "Kostenlos starten",
      imgAlt: "Dashboard mit Kalendersynchronisierung \u00fcber mehrere Buchungskan\u00e4le",
    },
    features: {
      badge: "Was es kann",
      title: "Jeden Kanal m\u00fchelos synchron halten",
      items: [
        { title: "iCal-Export", desc: "Generieren Sie eine eindeutige URL pro Zimmer und f\u00fcgen Sie sie in jedes OTA ein." },
        { title: "iCal-Import", desc: "F\u00fcgen Sie OTA-Kalender-URLs hinzu, Bedly synchronisiert alle 15 Minuten." },
        { title: "Keine \u00dcberbuchungen", desc: "Alle Kan\u00e4le bleiben automatisch synchron." },
        { title: "Funktioniert \u00fcberall", desc: "Booking.com, Airbnb, Vrbo und jede iCal-kompatible Plattform." },
        { title: "Keine Kosten", desc: "Im Pro-Plan enthalten, keine Zusatzgeb\u00fchren." },
        { title: "Keine Setup-Komplexit\u00e4t", desc: "Kein OAuth, keine API-Schl\u00fcssel. Einfach URLs kopieren und einf\u00fcgen." },
      ],
    },
    howItWorks: {
      badge: "In Minuten starten",
      title: "Drei Schritte. Null Komplexit\u00e4t.",
      steps: [
        { title: "iCal-URL generieren", desc: "In den Zimmereinstellungen auf \"Generieren\" klicken. URL kopieren." },
        { title: "Kan\u00e4le verbinden", desc: "URL in Booking.com, Airbnb oder jede Plattform einf\u00fcgen. Deren URLs zur\u00fcck in Bedly einf\u00fcgen." },
        { title: "Synchron bleiben", desc: "Bedly pr\u00fcft alle 15 Minuten. Die Verf\u00fcgbarkeit wird automatisch \u00fcber alle Kan\u00e4le aktualisiert." },
      ],
    },
    builtFor: {
      badge: "F\u00fcr Gastgeber gebaut",
      title: "H\u00f6ren Sie auf, mit Kalendern zu jonglieren",
      subtitle: "Ob Sie auf einer Plattform oder f\u00fcnf listen — die iCal-Synchronisierung h\u00e4lt alles im Einklang. Kein Training, keine technischen Kenntnisse erforderlich.",
      items: [
        { title: "Gastgeber auf mehreren Plattformen.", desc: "Listen Sie auf Bedly + Booking.com + Airbnb ohne \u00dcberbuchungsrisiko." },
        { title: "Besch\u00e4ftigte Gastgeber.", desc: "Verschwenden Sie nicht mehr 10 Minuten pro Buchung mit manuellen Kalenderupdates." },
        { title: "Kleine Unterk\u00fcnfte.", desc: "Selbst 1-Zimmer-Pensionen profitieren davon, Doppelbuchungen zu vermeiden." },
        { title: "Schrittweise OTA-Migration.", desc: "Behalten Sie Ihre OTA-Inserate bei, w\u00e4hrend Sie Direktbuchungen aufbauen." },
      ],
      imgAlt: "Gastgeber verwaltet mehrere Buchungskan\u00e4le von einem Dashboard aus",
    },
    cta: { title: "H\u00f6ren Sie auf, 3 Kalender zu verwalten. Verwalten Sie einen.", subtitle: "Verbinden Sie Ihre Kan\u00e4le in 2 Minuten. Kostenloser iCal-Export in allen Pl\u00e4nen.", cta: "Buchungsseite erstellen" },
    faq: [
      { q: "Wie funktioniert die iCal-Synchronisierung?", a: "Bedly generiert eine Kalender-URL f\u00fcr jedes Zimmer. OTAs rufen diese URL alle 15-30 Minuten ab, um zu sehen, welche Daten gebucht sind. Bedly ruft auch OTA-Kalender ab, um Daten externer Buchungen zu blockieren." },
      { q: "Ist die Synchronisierung in Echtzeit?", a: "Nicht ganz. OTAs pr\u00fcfen alle 15-30 Minuten. Bedly importiert alle 15 Minuten. In der Praxis wird die Verf\u00fcgbarkeit innerhalb von 30 Minuten aktualisiert." },
      { q: "Welche Plattformen werden unterst\u00fctzt?", a: "Jede Plattform, die iCal-Import/Export unterst\u00fctzt: Booking.com, Airbnb, Vrbo, Expedia, Google Calendar und viele mehr." },
      { q: "Ist die Kanal-Synchronisierung im kostenlosen Plan enthalten?", a: "iCal-Export ist in allen Pl\u00e4nen verf\u00fcgbar. iCal-Import (von OTAs zu Bedly) ist in den Pro- und Business-Pl\u00e4nen verf\u00fcgbar." },
      { q: "Kann \u00dcberbuchung trotzdem passieren?", a: "Es gibt ein kleines Zeitfenster (bis zu 30 Minuten), in dem ein Zimmer doppelt gebucht werden k\u00f6nnte. F\u00fcr die meisten kleinen Unterk\u00fcnfte ist dieses Risiko minimal. Phase 2 wird Echtzeit-Synchronisierung hinzuf\u00fcgen." },
    ],
  },
  fr: {
    hero: {
      badge: "Synchronisation des canaux",
      title: "Un calendrier. Tous les canaux.",
      subtitle: "Synchronisez votre calendrier Bedly avec Booking.com, Airbnb et Vrbo. Plus de surr\u00e9servations, plus de mises \u00e0 jour manuelles. Copiez un lien, collez-le — termin\u00e9.",
      cta: "Commencer gratuitement",
      imgAlt: "Tableau de bord avec synchronisation du calendrier sur plusieurs canaux de r\u00e9servation",
    },
    features: {
      badge: "Ce qu'il peut faire",
      title: "Gardez chaque canal synchronis\u00e9, sans effort",
      items: [
        { title: "Export iCal", desc: "G\u00e9n\u00e9rez une URL unique par chambre, collez-la dans n'importe quel OTA." },
        { title: "Import iCal", desc: "Ajoutez les URLs des calendriers OTA, Bedly synchronise toutes les 15 minutes." },
        { title: "Pas de surr\u00e9servation", desc: "Tous les canaux restent synchronis\u00e9s automatiquement." },
        { title: "Fonctionne partout", desc: "Booking.com, Airbnb, Vrbo et toute plateforme compatible iCal." },
        { title: "Co\u00fbt z\u00e9ro", desc: "Inclus dans le plan Pro, aucun frais suppl\u00e9mentaire." },
        { title: "Aucune complexit\u00e9", desc: "Pas d'OAuth, pas de cl\u00e9s API. Il suffit de copier-coller des URLs." },
      ],
    },
    howItWorks: {
      badge: "Commencez en minutes",
      title: "Trois \u00e9tapes. Z\u00e9ro complexit\u00e9.",
      steps: [
        { title: "G\u00e9n\u00e9rez votre URL iCal", desc: "Dans les param\u00e8tres de la chambre, cliquez sur \"G\u00e9n\u00e9rer\". Copiez l'URL." },
        { title: "Connectez vos canaux", desc: "Collez l'URL dans Booking.com, Airbnb ou toute plateforme. Collez leurs URLs dans Bedly." },
        { title: "Restez synchronis\u00e9", desc: "Bedly v\u00e9rifie toutes les 15 minutes. La disponibilit\u00e9 se met \u00e0 jour automatiquement sur tous les canaux." },
      ],
    },
    builtFor: {
      badge: "Con\u00e7u pour les h\u00f4tes",
      title: "Arr\u00eatez de jongler entre les calendriers",
      subtitle: "Que vous soyez sur une plateforme ou cinq, la synchronisation iCal garde tout align\u00e9. Pas de formation, aucune comp\u00e9tence technique requise.",
      items: [
        { title: "H\u00f4tes sur plusieurs plateformes.", desc: "Publiez sur Bedly + Booking.com + Airbnb sans risque de surr\u00e9servation." },
        { title: "H\u00f4tes occup\u00e9s.", desc: "Arr\u00eatez de passer 10 minutes par r\u00e9servation \u00e0 mettre \u00e0 jour les calendriers manuellement." },
        { title: "Petites propri\u00e9t\u00e9s.", desc: "M\u00eame les B&B avec 1 chambre b\u00e9n\u00e9ficient de l'absence de doubles r\u00e9servations." },
        { title: "Migration progressive des OTA.", desc: "Gardez vos annonces OTA tout en d\u00e9veloppant le trafic de r\u00e9servations directes." },
      ],
      imgAlt: "H\u00f4te g\u00e9rant plusieurs canaux de r\u00e9servation depuis un tableau de bord unique",
    },
    cta: { title: "Arr\u00eatez de g\u00e9rer 3 calendriers. G\u00e9rez-en un seul.", subtitle: "Connectez vos canaux en 2 minutes. Export iCal gratuit sur tous les plans.", cta: "Cr\u00e9er votre page de r\u00e9servation" },
    faq: [
      { q: "Comment fonctionne la synchronisation iCal ?", a: "Bedly g\u00e9n\u00e8re une URL de calendrier pour chaque chambre. Les OTA r\u00e9cup\u00e8rent cette URL toutes les 15-30 minutes pour voir quelles dates sont r\u00e9serv\u00e9es. Bedly r\u00e9cup\u00e8re aussi les calendriers OTA pour bloquer les dates des r\u00e9servations externes." },
      { q: "La synchronisation est-elle en temps r\u00e9el ?", a: "Pas tout \u00e0 fait. Les OTA v\u00e9rifient toutes les 15-30 minutes. Bedly importe toutes les 15 minutes. En pratique, la disponibilit\u00e9 se met \u00e0 jour en 30 minutes." },
      { q: "Quelles plateformes sont support\u00e9es ?", a: "Toute plateforme supportant l'import/export iCal : Booking.com, Airbnb, Vrbo, Expedia, Google Calendar et bien d'autres." },
      { q: "La synchronisation est-elle incluse dans le plan gratuit ?", a: "L'export iCal est disponible sur tous les plans. L'import iCal (des OTA vers Bedly) est disponible sur les plans Pro et Business." },
      { q: "La surr\u00e9servation peut-elle encore arriver ?", a: "Il existe une petite fen\u00eatre (jusqu'\u00e0 30 minutes) o\u00f9 une chambre pourrait \u00eatre r\u00e9serv\u00e9e deux fois. Pour la plupart des petites propri\u00e9t\u00e9s, ce risque est minimal. La Phase 2 ajoutera la synchronisation en temps r\u00e9el." },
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
