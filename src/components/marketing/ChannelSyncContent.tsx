"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FadeIn } from "@/components/marketing/FadeIn";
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
      subtitle: "Sincronizza il calendario Bedly con Booking.com, Airbnb e Vrbo. Niente più overbooking, niente più aggiornamenti manuali. Copia un link, incollalo — fatto.",
      cta: "Inizia gratis",
      imgAlt: "Dashboard con sincronizzazione calendario su più canali di prenotazione",
    },
    features: {
      badge: "Cosa può fare",
      title: "Mantieni ogni canale sincronizzato, senza sforzo",
      items: [
        { title: "Esportazione iCal", desc: "Genera un URL unico per camera, incollalo in qualsiasi OTA." },
        { title: "Importazione iCal", desc: "Aggiungi gli URL dei calendari OTA, Bedly sincronizza ogni 15 minuti." },
        { title: "Niente overbooking", desc: "Tutti i canali restano sincronizzati automaticamente." },
        { title: "Funziona ovunque", desc: "Booking.com, Airbnb, Vrbo e qualsiasi piattaforma compatibile con iCal." },
        { title: "Costo zero", desc: "Incluso nel piano Pro, nessun costo aggiuntivo." },
        { title: "Nessuna complessità", desc: "Niente OAuth, niente chiavi API. Basta copiare e incollare URL." },
      ],
    },
    howItWorks: {
      badge: "Inizia in pochi minuti",
      title: "Tre passaggi. Zero complessità.",
      steps: [
        { title: "Genera il tuo URL iCal", desc: "Nelle impostazioni della camera, clicca \"Genera\". Copia l'URL." },
        { title: "Collega i tuoi canali", desc: "Incolla l'URL in Booking.com, Airbnb o qualsiasi piattaforma. Incolla i loro URL in Bedly." },
        { title: "Resta sincronizzato", desc: "Bedly controlla ogni 15 minuti. La disponibilità si aggiorna automaticamente su tutti i canali." },
      ],
    },
    builtFor: {
      badge: "Pensato per gli host",
      title: "Smetti di destreggiarti tra i calendari",
      subtitle: "Che tu sia presente su una piattaforma o cinque, la sincronizzazione iCal tiene tutto allineato. Nessun addestramento, nessuna competenza tecnica richiesta.",
      items: [
        { title: "Host su più piattaforme.", desc: "Pubblica su Bedly + Booking.com + Airbnb senza rischio di overbooking." },
        { title: "Host impegnati.", desc: "Smetti di perdere 10 minuti per prenotazione ad aggiornare i calendari manualmente." },
        { title: "Piccole strutture.", desc: "Anche i B&B con 1 sola camera beneficiano dall'evitare doppie prenotazioni." },
        { title: "Migrazione graduale dagli OTA.", desc: "Mantieni le tue inserzioni OTA mentre costruisci traffico di prenotazioni dirette." },
      ],
      imgAlt: "Host che gestisce più canali di prenotazione da un'unica dashboard",
    },
    cta: { title: "Smetti di gestire 3 calendari. Gestiscine uno.", subtitle: "Collega i tuoi canali in 2 minuti. Esportazione iCal gratuita su tutti i piani.", cta: "Crea la tua pagina di prenotazione" },
    faq: [
      { q: "Come funziona la sincronizzazione iCal?", a: "Bedly genera un URL calendario per ogni camera. Gli OTA recuperano questo URL ogni 15-30 minuti per vedere quali date sono prenotate. Bedly recupera anche i calendari OTA per bloccare le date delle prenotazioni esterne." },
      { q: "La sincronizzazione è in tempo reale?", a: "Non esattamente. Gli OTA controllano ogni 15-30 minuti. Bedly importa ogni 15 minuti. In pratica, la disponibilità si aggiorna entro 30 minuti." },
      { q: "Quali piattaforme sono supportate?", a: "Qualsiasi piattaforma che supporta importazione/esportazione iCal: Booking.com, Airbnb, Vrbo, Expedia, Google Calendar e molte altre." },
      { q: "La sincronizzazione è inclusa nel piano gratuito?", a: "L'esportazione iCal è disponibile su tutti i piani. L'importazione iCal (dagli OTA a Bedly) è disponibile nei piani Pro e Business." },
      { q: "L'overbooking può ancora verificarsi?", a: "C'è una piccola finestra (fino a 30 minuti) in cui una camera potrebbe essere prenotata due volte. Per la maggior parte delle piccole strutture, questo rischio è minimo. La Fase 2 aggiungerà la sincronizzazione in tempo reale." },
    ],
  },
  de: {
    hero: {
      badge: "Kanal-Synchronisierung",
      title: "Ein Kalender. Alle Kanäle.",
      subtitle: "Synchronisieren Sie Ihren Bedly-Kalender mit Booking.com, Airbnb und Vrbo. Keine Überbuchungen mehr, keine manuellen Updates. Link kopieren, einfügen — fertig.",
      cta: "Kostenlos starten",
      imgAlt: "Dashboard mit Kalendersynchronisierung über mehrere Buchungskanäle",
    },
    features: {
      badge: "Was es kann",
      title: "Jeden Kanal mühelos synchron halten",
      items: [
        { title: "iCal-Export", desc: "Generieren Sie eine eindeutige URL pro Zimmer und fügen Sie sie in jedes OTA ein." },
        { title: "iCal-Import", desc: "Fügen Sie OTA-Kalender-URLs hinzu, Bedly synchronisiert alle 15 Minuten." },
        { title: "Keine Überbuchungen", desc: "Alle Kanäle bleiben automatisch synchron." },
        { title: "Funktioniert überall", desc: "Booking.com, Airbnb, Vrbo und jede iCal-kompatible Plattform." },
        { title: "Keine Kosten", desc: "Im Pro-Plan enthalten, keine Zusatzgebühren." },
        { title: "Keine Setup-Komplexität", desc: "Kein OAuth, keine API-Schlüssel. Einfach URLs kopieren und einfügen." },
      ],
    },
    howItWorks: {
      badge: "In Minuten starten",
      title: "Drei Schritte. Null Komplexität.",
      steps: [
        { title: "iCal-URL generieren", desc: "In den Zimmereinstellungen auf \"Generieren\" klicken. URL kopieren." },
        { title: "Kanäle verbinden", desc: "URL in Booking.com, Airbnb oder jede Plattform einfügen. Deren URLs zurück in Bedly einfügen." },
        { title: "Synchron bleiben", desc: "Bedly prüft alle 15 Minuten. Die Verfügbarkeit wird automatisch über alle Kanäle aktualisiert." },
      ],
    },
    builtFor: {
      badge: "Für Gastgeber gebaut",
      title: "Hören Sie auf, mit Kalendern zu jonglieren",
      subtitle: "Ob Sie auf einer Plattform oder fünf listen — die iCal-Synchronisierung hält alles im Einklang. Kein Training, keine technischen Kenntnisse erforderlich.",
      items: [
        { title: "Gastgeber auf mehreren Plattformen.", desc: "Listen Sie auf Bedly + Booking.com + Airbnb ohne Überbuchungsrisiko." },
        { title: "Beschäftigte Gastgeber.", desc: "Verschwenden Sie nicht mehr 10 Minuten pro Buchung mit manuellen Kalenderupdates." },
        { title: "Kleine Unterkünfte.", desc: "Selbst 1-Zimmer-Pensionen profitieren davon, Doppelbuchungen zu vermeiden." },
        { title: "Schrittweise OTA-Migration.", desc: "Behalten Sie Ihre OTA-Inserate bei, während Sie Direktbuchungen aufbauen." },
      ],
      imgAlt: "Gastgeber verwaltet mehrere Buchungskanäle von einem Dashboard aus",
    },
    cta: { title: "Hören Sie auf, 3 Kalender zu verwalten. Verwalten Sie einen.", subtitle: "Verbinden Sie Ihre Kanäle in 2 Minuten. Kostenloser iCal-Export in allen Plänen.", cta: "Buchungsseite erstellen" },
    faq: [
      { q: "Wie funktioniert die iCal-Synchronisierung?", a: "Bedly generiert eine Kalender-URL für jedes Zimmer. OTAs rufen diese URL alle 15-30 Minuten ab, um zu sehen, welche Daten gebucht sind. Bedly ruft auch OTA-Kalender ab, um Daten externer Buchungen zu blockieren." },
      { q: "Ist die Synchronisierung in Echtzeit?", a: "Nicht ganz. OTAs prüfen alle 15-30 Minuten. Bedly importiert alle 15 Minuten. In der Praxis wird die Verfügbarkeit innerhalb von 30 Minuten aktualisiert." },
      { q: "Welche Plattformen werden unterstützt?", a: "Jede Plattform, die iCal-Import/Export unterstützt: Booking.com, Airbnb, Vrbo, Expedia, Google Calendar und viele mehr." },
      { q: "Ist die Kanal-Synchronisierung im kostenlosen Plan enthalten?", a: "iCal-Export ist in allen Plänen verfügbar. iCal-Import (von OTAs zu Bedly) ist in den Pro- und Business-Plänen verfügbar." },
      { q: "Kann Überbuchung trotzdem passieren?", a: "Es gibt ein kleines Zeitfenster (bis zu 30 Minuten), in dem ein Zimmer doppelt gebucht werden könnte. Für die meisten kleinen Unterkünfte ist dieses Risiko minimal. Phase 2 wird Echtzeit-Synchronisierung hinzufügen." },
    ],
  },
  fr: {
    hero: {
      badge: "Synchronisation des canaux",
      title: "Un calendrier. Tous les canaux.",
      subtitle: "Synchronisez votre calendrier Bedly avec Booking.com, Airbnb et Vrbo. Plus de surréservations, plus de mises à jour manuelles. Copiez un lien, collez-le — terminé.",
      cta: "Commencer gratuitement",
      imgAlt: "Tableau de bord avec synchronisation du calendrier sur plusieurs canaux de réservation",
    },
    features: {
      badge: "Ce qu'il peut faire",
      title: "Gardez chaque canal synchronisé, sans effort",
      items: [
        { title: "Export iCal", desc: "Générez une URL unique par chambre, collez-la dans n'importe quel OTA." },
        { title: "Import iCal", desc: "Ajoutez les URLs des calendriers OTA, Bedly synchronise toutes les 15 minutes." },
        { title: "Pas de surréservation", desc: "Tous les canaux restent synchronisés automatiquement." },
        { title: "Fonctionne partout", desc: "Booking.com, Airbnb, Vrbo et toute plateforme compatible iCal." },
        { title: "Coût zéro", desc: "Inclus dans le plan Pro, aucun frais supplémentaire." },
        { title: "Aucune complexité", desc: "Pas d'OAuth, pas de clés API. Il suffit de copier-coller des URLs." },
      ],
    },
    howItWorks: {
      badge: "Commencez en minutes",
      title: "Trois étapes. Zéro complexité.",
      steps: [
        { title: "Générez votre URL iCal", desc: "Dans les paramètres de la chambre, cliquez sur \"Générer\". Copiez l'URL." },
        { title: "Connectez vos canaux", desc: "Collez l'URL dans Booking.com, Airbnb ou toute plateforme. Collez leurs URLs dans Bedly." },
        { title: "Restez synchronisé", desc: "Bedly vérifie toutes les 15 minutes. La disponibilité se met à jour automatiquement sur tous les canaux." },
      ],
    },
    builtFor: {
      badge: "Conçu pour les hôtes",
      title: "Arrêtez de jongler entre les calendriers",
      subtitle: "Que vous soyez sur une plateforme ou cinq, la synchronisation iCal garde tout aligné. Pas de formation, aucune compétence technique requise.",
      items: [
        { title: "Hôtes sur plusieurs plateformes.", desc: "Publiez sur Bedly + Booking.com + Airbnb sans risque de surréservation." },
        { title: "Hôtes occupés.", desc: "Arrêtez de passer 10 minutes par réservation à mettre à jour les calendriers manuellement." },
        { title: "Petites propriétés.", desc: "Même les B&B avec 1 chambre bénéficient de l'absence de doubles réservations." },
        { title: "Migration progressive des OTA.", desc: "Gardez vos annonces OTA tout en développant le trafic de réservations directes." },
      ],
      imgAlt: "Hôte gérant plusieurs canaux de réservation depuis un tableau de bord unique",
    },
    cta: { title: "Arrêtez de gérer 3 calendriers. Gérez-en un seul.", subtitle: "Connectez vos canaux en 2 minutes. Export iCal gratuit sur tous les plans.", cta: "Créer votre page de réservation" },
    faq: [
      { q: "Comment fonctionne la synchronisation iCal ?", a: "Bedly génère une URL de calendrier pour chaque chambre. Les OTA récupèrent cette URL toutes les 15-30 minutes pour voir quelles dates sont réservées. Bedly récupère aussi les calendriers OTA pour bloquer les dates des réservations externes." },
      { q: "La synchronisation est-elle en temps réel ?", a: "Pas tout à fait. Les OTA vérifient toutes les 15-30 minutes. Bedly importe toutes les 15 minutes. En pratique, la disponibilité se met à jour en 30 minutes." },
      { q: "Quelles plateformes sont supportées ?", a: "Toute plateforme supportant l'import/export iCal : Booking.com, Airbnb, Vrbo, Expedia, Google Calendar et bien d'autres." },
      { q: "La synchronisation est-elle incluse dans le plan gratuit ?", a: "L'export iCal est disponible sur tous les plans. L'import iCal (des OTA vers Bedly) est disponible sur les plans Pro et Business." },
      { q: "La surréservation peut-elle encore arriver ?", a: "Il existe une petite fenêtre (jusqu'à 30 minutes) où une chambre pourrait être réservée deux fois. Pour la plupart des petites propriétés, ce risque est minimal. La Phase 2 ajoutera la synchronisation en temps réel." },
    ],
  },
};

const featureIcons = [Link2, RefreshCw, ShieldCheck, Globe, CircleDollarSign, Zap];
const stepIcons = [Copy, ArrowLeftRight, Clock];
const builtForIcons = [BedDouble, Timer, TrendingUp, TrendingUp];

export function ChannelSyncContent({ locale = "en" }: { locale?: Locale }) {
  const t = translations[locale];

  return (
    <div className="min-h-screen bg-background">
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
      <MarketingNav locale={locale} />

      {/* Hero — 2 columns like other feature pages */}
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <FadeIn>
            <p className="text-sm font-semibold text-primary mb-3">{t.hero.badge}</p>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
              {t.hero.title}
            </h1>
            <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-lg">
              {t.hero.subtitle}
            </p>
            <div className="mt-10">
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <a href="/signup">{t.hero.cta}</a>
              </Button>
            </div>
          </FadeIn>

          <FadeIn delay={200}>
            <img
              src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=900&q=80&auto=format&fit=crop"
              alt={t.hero.imgAlt}
              className="w-full max-w-none rounded-xl shadow-xl ring-1 ring-border object-cover h-[300px] sm:h-[400px] lg:h-[500px]"
            />
          </FadeIn>
        </div>
      </section>

      {/* Features grid — muted background */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{t.features.badge}</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
            {t.features.title}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {t.features.items.map((f, i) => {
              const Icon = featureIcons[i];
              return (
                <FadeIn key={f.title} delay={i * 100} className="h-full">
                  <Card className="h-full">
                    <CardContent className="p-6 space-y-3 h-full">
                      <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Icon size={20} className="text-primary" />
                      </div>
                      <h3 className="font-bold text-foreground">{f.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                    </CardContent>
                  </Card>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works — white background */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{t.howItWorks.badge}</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
            {t.howItWorks.title}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {t.howItWorks.steps.map((s, i) => {
              const Icon = stepIcons[i];
              return (
                <FadeIn key={s.title} delay={i * 150}>
                  <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <Icon size={24} className="text-primary" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{s.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* Built for hosts — muted background */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <FadeIn>
              <p className="text-sm font-semibold text-primary mb-3">{t.builtFor.badge}</p>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
                {t.builtFor.title}
              </h2>
              <p className="mt-6 text-base text-muted-foreground leading-relaxed">
                {t.builtFor.subtitle}
              </p>

              <div className="mt-10 space-y-6">
                {t.builtFor.items.map((f, i) => {
                  const Icon = builtForIcons[i];
                  return (
                    <div key={f.title} className="relative pl-9">
                      <Icon size={18} className="absolute top-1 left-0 text-primary" aria-hidden="true" />
                      <span className="font-semibold text-foreground">{f.title}</span>{" "}
                      <span className="text-muted-foreground">{f.desc}</span>
                    </div>
                  );
                })}
              </div>
            </FadeIn>

            <FadeIn delay={200}>
              <img
                src="https://images.unsplash.com/photo-1553877522-43269d4ea984?w=900&q=80&auto=format&fit=crop"
                alt={t.builtFor.imgAlt}
                className="w-full max-w-none rounded-xl shadow-xl ring-1 ring-border object-cover h-[300px] sm:h-[400px] lg:h-[500px]"
              />
            </FadeIn>
          </div>
        </div>
      </section>

      {/* CTA — dark */}
      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.cta, href: "/signup" }}
      />

      {/* FAQ — dark */}
      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </div>
  );
}
