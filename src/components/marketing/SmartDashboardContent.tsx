

import Image from "next/image";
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
import { PhoneMockup } from "@/components/ui/device-mockup";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  ClipboardList,
  MessageCircle,
  BarChart3,
  BedDouble,
  Bell,
  Search,
  Sparkles,
  Globe,
  Smartphone,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; demo: string; imgAlt: string };
  features: {
    badge: string;
    title: string;
    items: { title: string; desc: string }[];
  };
  mobile: {
    badge: string;
    title: string;
    subtitle: string;
    items: { title: string; desc: string }[];
    imgAlt: string;
  };
  howItWorks: {
    badge: string;
    title: string;
    steps: { title: string; desc: string }[];
  };
  cta: { title: string; subtitle: string; cta: string; secondary: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "Smart dashboard",
      title: "Your B&B, always in your pocket",
      subtitle: "Bookings, guests, calendar, tasks, inbox, and analytics — one mobile-first dashboard.",
      cta: "Start free",
      demo: "Try the demo",
      imgAlt: "Bedly smart dashboard showing bookings, check-ins, and occupancy",
    },
    features: {
      badge: "Everything you need",
      title: "One dashboard, zero complexity",
      items: [
        { title: "Visual calendar", desc: "Week and month views with color-coded bookings." },
        { title: "Room management", desc: "Photos, pricing, amenities. AI writes descriptions." },
        { title: "Guest CRM", desc: "Visit history, preferences, auto-fill for returning guests." },
        { title: "Task management", desc: "Assign cleaning, maintenance, supplies to your team." },
        { title: "Unified inbox", desc: "AI-suggested replies, templates, real-time chat." },
        { title: "Revenue analytics", desc: "Occupancy, ADR, channels, top rooms. Real data." },
      ],
    },
    mobile: {
      badge: "Mobile-first",
      title: "Designed for your phone, not just adapted",
      subtitle: "Built for mobile from day one, then scaled up for desktop.",
      items: [
        { title: "Bottom tab bar.", desc: "Navigate with your thumb." },
        { title: "Global search.", desc: "Find any booking, guest, or room instantly." },
        { title: "Real-time notifications.", desc: "Bookings, messages, check-ins, tasks." },
        { title: "4 languages built-in.", desc: "English, Italian, German, French." },
      ],
      imgAlt: "Host managing their B&B from their phone",
    },
    howItWorks: {
      badge: "Get started in minutes",
      title: "From signup to managing bookings",
      steps: [
        { title: "Sign up free", desc: "Account in 30 seconds. No credit card." },
        { title: "Add your rooms", desc: "Photos, price, amenities. AI writes descriptions." },
        { title: "Start managing", desc: "Share your link. Manage everything from one place." },
      ],
    },
    cta: {
      title: "Ready to simplify your B&B management?",
      subtitle: "Free forever for 1 room. No credit card required.",
      cta: "Create your dashboard",
      secondary: "See pricing",
    },
    faq: [
      { q: "Can I manage everything from my phone?", a: "Yes. Mobile-first with bottom tab bar and full-screen search. Every action in 2 taps." },
      { q: "How do I get notified about new bookings?", a: "Instant notifications via email, in-app bell, and optional Slack." },
      { q: "Can my team access the dashboard?", a: "Yes. Pro and Business plans support role-based team access." },
      { q: "Is the calendar synced in real-time?", a: "Yes. Updates instantly on every booking change. Week and month views available." },
      { q: "What analytics are available?", a: "Revenue trends, occupancy, ADR, stay length, cancellation rate, channels, and top rooms." },
      { q: "Can I export my data?", a: "Yes. Bookings and guests exportable as CSV." },
    ],
  },
  it: {
    hero: {
      badge: "Dashboard intelligente",
      title: "Il tuo B&B, sempre in tasca",
      subtitle: "Prenotazioni, ospiti, calendario, attivit\u00e0, messaggi e statistiche — un'unica dashboard mobile-first.",
      cta: "Inizia gratis",
      demo: "Prova la demo",
      imgAlt: "Dashboard Bedly con prenotazioni, check-in e occupazione",
    },
    features: {
      badge: "Tutto ci\u00f2 che ti serve",
      title: "Una dashboard, zero complessit\u00e0",
      items: [
        { title: "Calendario visuale", desc: "Vista settimanale e mensile con prenotazioni colorate." },
        { title: "Gestione camere", desc: "Foto, prezzi, servizi. L'IA scrive le descrizioni." },
        { title: "CRM ospiti", desc: "Storico visite, preferenze, auto-compilazione per abituali." },
        { title: "Gestione attivit\u00e0", desc: "Assegna pulizie, manutenzione, forniture al team." },
        { title: "Posta unificata", desc: "Risposte IA, template rapidi, chat in tempo reale." },
        { title: "Analisi dei ricavi", desc: "Occupazione, tariffa media, canali, camere migliori." },
      ],
    },
    mobile: {
      badge: "Mobile-first",
      title: "Pensata per il telefono, non solo adattata",
      subtitle: "Progettata prima per il mobile, poi adattata al desktop.",
      items: [
        { title: "Barra di navigazione in basso.", desc: "Naviga col pollice." },
        { title: "Ricerca globale.", desc: "Trova prenotazioni, ospiti o camere all'istante." },
        { title: "Notifiche in tempo reale.", desc: "Prenotazioni, messaggi, check-in, attivit\u00e0." },
        { title: "4 lingue integrate.", desc: "Inglese, italiano, tedesco, francese." },
      ],
      imgAlt: "Host che gestisce il B&B dal telefono",
    },
    howItWorks: {
      badge: "Inizia in pochi minuti",
      title: "Dalla registrazione alla gestione",
      steps: [
        { title: "Registrati gratis", desc: "Account in 30 secondi. Nessuna carta di credito." },
        { title: "Aggiungi le camere", desc: "Foto, prezzo, servizi. L'IA scrive le descrizioni." },
        { title: "Inizia a gestire", desc: "Condividi il link. Gestisci tutto da un unico posto." },
      ],
    },
    cta: {
      title: "Pronto a semplificare la gestione del tuo B&B?",
      subtitle: "Gratis per sempre per 1 camera. Nessuna carta di credito.",
      cta: "Crea la tua dashboard",
      secondary: "Vedi i prezzi",
    },
    faq: [
      { q: "Posso gestire tutto dal telefono?", a: "S\u00ec. Mobile-first con barra in basso e ricerca a schermo intero. Ogni azione in 2 tap." },
      { q: "Come vengo avvisato delle nuove prenotazioni?", a: "Notifiche istantanee via email, campanella in-app e Slack opzionale." },
      { q: "Il mio team pu\u00f2 accedere alla dashboard?", a: "S\u00ec. I piani Pro e Business supportano accesso basato sui ruoli." },
      { q: "Il calendario \u00e8 sincronizzato in tempo reale?", a: "S\u00ec. Si aggiorna istantaneamente ad ogni modifica. Viste settimanali e mensili." },
      { q: "Quali statistiche sono disponibili?", a: "Ricavi, occupazione, tariffa media, durata soggiorno, cancellazioni, canali, camere migliori." },
      { q: "Posso esportare i miei dati?", a: "S\u00ec. Prenotazioni e ospiti esportabili in CSV." },
    ],
  },
  de: {
    hero: {
      badge: "Smartes Dashboard",
      title: "Deine Unterkunft, immer griffbereit",
      subtitle: "Buchungen, G\u00e4ste, Kalender, Aufgaben, Posteingang und Analysen — ein mobile-first Dashboard.",
      cta: "Kostenlos starten",
      demo: "Demo testen",
      imgAlt: "Bedly Dashboard mit Buchungen, Check-ins und Auslastung",
    },
    features: {
      badge: "Alles, was du brauchst",
      title: "Ein Dashboard, null Komplexit\u00e4t",
      items: [
        { title: "Visueller Kalender", desc: "Wochen- und Monatsansicht mit farbcodierten Buchungen." },
        { title: "Zimmerverwaltung", desc: "Fotos, Preise, Ausstattung. KI schreibt Beschreibungen." },
        { title: "G\u00e4ste-CRM", desc: "Besuchshistorie, Pr\u00e4ferenzen, Auto-Fill f\u00fcr Stammg\u00e4ste." },
        { title: "Aufgabenverwaltung", desc: "Reinigung, Wartung, Eink\u00e4ufe an dein Team zuweisen." },
        { title: "Einheitlicher Posteingang", desc: "KI-Antwortvorschl\u00e4ge, Vorlagen, Echtzeit-Chat." },
        { title: "Umsatzanalysen", desc: "Auslastung, Durchschnittspreis, Kan\u00e4le, Top-Zimmer." },
      ],
    },
    mobile: {
      badge: "Mobile-first",
      title: "F\u00fcr dein Handy gemacht, nicht nur angepasst",
      subtitle: "Zuerst f\u00fcr Mobilger\u00e4te gebaut, dann f\u00fcr Desktop erweitert.",
      items: [
        { title: "Navigationsleiste unten.", desc: "Navigiere mit dem Daumen." },
        { title: "Globale Suche.", desc: "Buchung, Gast oder Zimmer sofort finden." },
        { title: "Echtzeit-Benachrichtigungen.", desc: "Buchungen, Nachrichten, Check-ins, Aufgaben." },
        { title: "4 Sprachen integriert.", desc: "Englisch, Italienisch, Deutsch, Franz\u00f6sisch." },
      ],
      imgAlt: "Gastgeber verwaltet Unterkunft vom Handy",
    },
    howItWorks: {
      badge: "In Minuten startklar",
      title: "Von der Anmeldung zur Verwaltung",
      steps: [
        { title: "Kostenlos registrieren", desc: "Konto in 30 Sekunden. Keine Kreditkarte." },
        { title: "Zimmer hinzuf\u00fcgen", desc: "Fotos, Preis, Ausstattung. KI schreibt Beschreibungen." },
        { title: "Loslegen", desc: "Link teilen. Alles von einem Ort verwalten." },
      ],
    },
    cta: {
      title: "Bereit, deine Unterkunft einfacher zu verwalten?",
      subtitle: "F\u00fcr immer kostenlos f\u00fcr 1 Zimmer. Keine Kreditkarte.",
      cta: "Dashboard erstellen",
      secondary: "Preise ansehen",
    },
    faq: [
      { q: "Kann ich alles vom Handy verwalten?", a: "Ja. Mobile-first mit unterer Navigationsleiste und Vollbildsuche. Jede Aktion in 2 Taps." },
      { q: "Wie werde ich benachrichtigt?", a: "Sofort per E-Mail, In-App-Glocke und optionalem Slack." },
      { q: "Kann mein Team zugreifen?", a: "Ja. Pro und Business unterst\u00fctzen rollenbasierten Teamzugriff." },
      { q: "Kalender in Echtzeit synchronisiert?", a: "Ja. Sofortige Aktualisierung bei jeder Buchungs\u00e4nderung. Wochen- und Monatsansicht." },
      { q: "Welche Analysen sind verf\u00fcgbar?", a: "Umsatz, Auslastung, Tagespreis, Aufenthaltsdauer, Stornierungen, Kan\u00e4le, Top-Zimmer." },
      { q: "Kann ich Daten exportieren?", a: "Ja. Buchungen und G\u00e4ste als CSV exportierbar." },
    ],
  },
  fr: {
    hero: {
      badge: "Tableau de bord intelligent",
      title: "Votre h\u00e9bergement, toujours dans votre poche",
      subtitle: "R\u00e9servations, voyageurs, calendrier, t\u00e2ches, messagerie et stats — un seul tableau de bord mobile-first.",
      cta: "Commencer gratuitement",
      demo: "Essayer la d\u00e9mo",
      imgAlt: "Tableau de bord Bedly avec r\u00e9servations, arriv\u00e9es et occupation",
    },
    features: {
      badge: "Tout ce dont vous avez besoin",
      title: "Un tableau de bord, z\u00e9ro complexit\u00e9",
      items: [
        { title: "Calendrier visuel", desc: "Vues hebdomadaire et mensuelle avec r\u00e9servations color\u00e9es." },
        { title: "Gestion des chambres", desc: "Photos, tarifs, \u00e9quipements. L'IA r\u00e9dige les descriptions." },
        { title: "CRM voyageurs", desc: "Historique, pr\u00e9f\u00e9rences, remplissage auto pour les habitu\u00e9s." },
        { title: "Gestion des t\u00e2ches", desc: "Assignez m\u00e9nage, maintenance, fournitures \u00e0 l'\u00e9quipe." },
        { title: "Messagerie unifi\u00e9e", desc: "R\u00e9ponses IA, mod\u00e8les rapides, chat en temps r\u00e9el." },
        { title: "Analyse des revenus", desc: "Occupation, prix moyen, canaux, meilleures chambres." },
      ],
    },
    mobile: {
      badge: "Mobile-first",
      title: "Con\u00e7u pour votre t\u00e9l\u00e9phone, pas simplement adapt\u00e9",
      subtitle: "Con\u00e7u d'abord pour le mobile, puis \u00e9tendu au desktop.",
      items: [
        { title: "Barre de navigation en bas.", desc: "Naviguez avec le pouce." },
        { title: "Recherche globale.", desc: "Trouvez r\u00e9servation, voyageur ou chambre instantan\u00e9ment." },
        { title: "Notifications en temps r\u00e9el.", desc: "R\u00e9servations, messages, arriv\u00e9es, t\u00e2ches." },
        { title: "4 langues int\u00e9gr\u00e9es.", desc: "Anglais, italien, allemand, fran\u00e7ais." },
      ],
      imgAlt: "H\u00f4te g\u00e9rant son h\u00e9bergement depuis son t\u00e9l\u00e9phone",
    },
    howItWorks: {
      badge: "Pr\u00eat en quelques minutes",
      title: "De l'inscription \u00e0 la gestion",
      steps: [
        { title: "Inscrivez-vous gratuitement", desc: "Compte en 30 secondes. Sans carte bancaire." },
        { title: "Ajoutez vos chambres", desc: "Photos, tarif, \u00e9quipements. L'IA r\u00e9dige les descriptions." },
        { title: "Commencez \u00e0 g\u00e9rer", desc: "Partagez le lien. G\u00e9rez tout depuis un seul endroit." },
      ],
    },
    cta: {
      title: "Pr\u00eat \u00e0 simplifier la gestion ?",
      subtitle: "Gratuit \u00e0 vie pour 1 chambre. Aucune carte bancaire.",
      cta: "Cr\u00e9er votre tableau de bord",
      secondary: "Voir les tarifs",
    },
    faq: [
      { q: "Puis-je tout g\u00e9rer depuis mon t\u00e9l\u00e9phone ?", a: "Oui. Mobile-first avec barre en bas et recherche plein \u00e9cran. Chaque action en 2 taps." },
      { q: "Comment suis-je notifi\u00e9 ?", a: "Notifications instantan\u00e9es par email, cloche in-app et Slack optionnel." },
      { q: "Mon \u00e9quipe peut-elle acc\u00e9der ?", a: "Oui. Pro et Business supportent l'acc\u00e8s par r\u00f4les." },
      { q: "Calendrier synchronis\u00e9 en temps r\u00e9el ?", a: "Oui. Mise \u00e0 jour instantan\u00e9e \u00e0 chaque modification. Vues semaine et mois." },
      { q: "Quelles statistiques ?", a: "Revenus, occupation, prix moyen, dur\u00e9e de s\u00e9jour, annulations, canaux, meilleures chambres." },
      { q: "Puis-je exporter mes donn\u00e9es ?", a: "Oui. R\u00e9servations et voyageurs exportables en CSV." },
    ],
  },
};

const featureIcons = [
  <CalendarDays key="cal" size={20} className="text-primary" />,
  <BedDouble key="bed" size={20} className="text-primary" />,
  <Users key="users" size={20} className="text-primary" />,
  <ClipboardList key="clip" size={20} className="text-primary" />,
  <MessageCircle key="msg" size={20} className="text-primary" />,
  <BarChart3 key="chart" size={20} className="text-primary" />,
];

const mobileIcons = [
  <Smartphone key="phone" size={18} />,
  <Search key="search" size={18} />,
  <Bell key="bell" size={18} />,
  <Globe key="globe" size={18} />,
];

const stepIcons = [
  <LayoutDashboard key="layout" size={24} className="text-primary" />,
  <BedDouble key="bed" size={24} className="text-primary" />,
  <Sparkles key="sparkles" size={24} className="text-primary" />,
];

export function SmartDashboardContent({ locale = "en" }: { locale?: Locale }) {
  const t = translations[locale];

  return (
    <main className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: t.faq.map((item: { q: string; a: string }) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          }),
        }}
      />
      <BreadcrumbSchema items={[{ name: "Home", href: "/" }, { name: "Features", href: "/features" }, { name: "Smart Dashboard", href: "/features/smart-dashboard" }]} />
      <FeatureSchema name="Smart Dashboard" description="All-in-one management dashboard for small hotels." featureList="Bookings, Calendar, Guest CRM, Tasks, Analytics, Inbox" />
      <MarketingNav locale={locale} />

      {/* 1. Hero with PhoneMockup — transparent */}
      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        visual={
          <PhoneMockup>
            <div className="bg-background h-full">
              <Image
                src="/app-screenshot-mobile.png"
                alt={t.hero.imgAlt}
                width={320}
                height={600}
                className="w-full object-cover object-top"
                priority
              />
            </div>
          </PhoneMockup>
        }
      >
        <Button size="lg" asChild>
          <a href="/signup">{t.hero.cta}</a>
        </Button>
      </FeatureHero>

      {/* 2. FeatureGrid — bg-muted/50 (built-in) */}
      <FeatureGrid
        badge={t.features.badge}
        title={t.features.title}
        items={t.features.items.map((item, i) => ({
          icon: featureIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
      />

      {/* 3. FeatureSteps — transparent */}
      <FeatureSteps
        badge={t.howItWorks.badge}
        title={t.howItWorks.title}
        steps={t.howItWorks.steps.map((step, i) => ({
          icon: stepIcons[i],
          title: step.title,
          desc: step.desc,
        }))}
      />

      {/* 4. Stats — bg-muted/50 */}
      <FeatureStats
        items={[
          { value: "6", label: locale === "it" ? "Moduli integrati" : locale === "de" ? "Integrierte Module" : locale === "fr" ? "Modules int\u00e9gr\u00e9s" : "Built-in modules" },
          { value: "1", label: locale === "it" ? "Unica dashboard" : locale === "de" ? "Ein Dashboard" : locale === "fr" ? "Un seul tableau de bord" : "Single dashboard" },
          { value: "< 1s", label: locale === "it" ? "Caricamento pagina" : locale === "de" ? "Seitenladezeit" : locale === "fr" ? "Chargement page" : "Page load time" },
        ]}
        bg="muted"
      />

      {/* 5. BuiltFor (mobile) — transparent */}
      <FeatureBuiltFor
        badge={t.mobile.badge}
        title={t.mobile.title}
        subtitle={t.mobile.subtitle}
        image="/images/builtfor-mobile.jpg"
        imageAlt={t.mobile.imgAlt}
        items={t.mobile.items.map((item, i) => ({
          icon: mobileIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
        className="bg-transparent"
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
