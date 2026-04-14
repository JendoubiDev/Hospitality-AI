"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FadeIn } from "@/components/marketing/FadeIn";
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
      subtitle: "Bookings, guests, calendar, tasks, inbox, and analytics \u2014 all in one mobile-first dashboard. Designed for hosts who manage on the go.",
      cta: "Start free",
      demo: "Try the demo",
      imgAlt: "Bedly smart dashboard showing bookings, check-ins, and occupancy",
    },
    features: {
      badge: "Everything you need",
      title: "One dashboard, zero complexity",
      items: [
        { title: "Visual calendar", desc: "Week and month views with color-coded bookings. Click any cell to see details or create a new booking." },
        { title: "Room management", desc: "Add rooms with photos, pricing, and amenities. Toggle availability. AI writes descriptions for you." },
        { title: "Guest CRM", desc: "Every guest in one place. Visit history, language preferences, contact info. Auto-filled for returning guests." },
        { title: "Task management", desc: "Cleaning, maintenance, supplies \u2014 assign to your team, set priorities, track completion." },
        { title: "Unified inbox", desc: "All guest messages in one place. AI-suggested replies, quick templates, real-time chat." },
        { title: "Revenue analytics", desc: "Revenue trends, occupancy rate, ADR, channel breakdown, and top rooms. From real data, not guesswork." },
      ],
    },
    mobile: {
      badge: "Mobile-first",
      title: "Designed for your phone, not just adapted",
      subtitle: "Most PMS dashboards are desktop tools squeezed into a phone screen. Bedly is the opposite \u2014 built for mobile from day one, then scaled up for desktop.",
      items: [
        { title: "Bottom tab bar.", desc: "Navigate with your thumb. Home, Bookings, Calendar, Inbox, More." },
        { title: "Global search.", desc: "Find any booking, guest, or room instantly. Cmd+K on desktop, search bar on mobile." },
        { title: "Real-time notifications.", desc: "New bookings, messages, check-ins, overdue tasks \u2014 all in your notification bell." },
        { title: "4 languages built-in.", desc: "English, Italian, German, French. The dashboard adapts to your language preference." },
      ],
      imgAlt: "Host managing their B&B from their phone",
    },
    howItWorks: {
      badge: "Get started in minutes",
      title: "From signup to managing bookings",
      steps: [
        { title: "Sign up free", desc: "Create your account in 30 seconds. No credit card. Your dashboard is ready immediately." },
        { title: "Add your rooms", desc: "Name, photos, price, amenities. AI writes descriptions. Done in 5 minutes." },
        { title: "Start managing", desc: "Share your booking link. Receive bookings. Manage everything from one place." },
      ],
    },
    cta: {
      title: "Ready to simplify your B&B management?",
      subtitle: "Everything you need in one dashboard. Free forever for 1 room. No credit card required.",
      cta: "Create your dashboard",
      secondary: "See pricing",
    },
    faq: [
      { q: "Can I manage everything from my phone?", a: "Yes. The dashboard is mobile-first with a bottom tab bar, touch-optimized interactions, and a full-screen search. Every action is achievable in 2 taps or fewer." },
      { q: "How do I get notified about new bookings?", a: "Instant notifications via email and in-app bell icon. You can also connect Slack for team notifications. Never miss a booking again." },
      { q: "Can my team access the dashboard?", a: "Yes. On Pro and Business plans, you can invite team members with role-based access. Collaborators see only tasks and settings, while managers see everything." },
      { q: "Is the calendar synced in real-time?", a: "Yes. The calendar updates instantly when a booking is made, modified, or cancelled. You can view by week or month, and click any cell to see details or create a booking." },
      { q: "What analytics are available?", a: "Revenue trends, occupancy rates, ADR (average daily rate), average stay length, cancellation rate, channel breakdown, and top-performing rooms. All from real booking data." },
      { q: "Can I export my data?", a: "Yes. Bookings and guest data can be exported as CSV files. Perfect for accounting, tax reporting, or migrating to another system." },
    ],
  },
  it: {
    hero: {
      badge: "Dashboard intelligente",
      title: "Il tuo B&B, sempre in tasca",
      subtitle: "Prenotazioni, ospiti, calendario, attivit\u00e0, messaggi e statistiche \u2014 tutto in un'unica dashboard pensata per il mobile. Per chi gestisce in movimento.",
      cta: "Inizia gratis",
      demo: "Prova la demo",
      imgAlt: "Dashboard Bedly con prenotazioni, check-in e occupazione",
    },
    features: {
      badge: "Tutto ci\u00f2 che ti serve",
      title: "Una dashboard, zero complessit\u00e0",
      items: [
        { title: "Calendario visuale", desc: "Vista settimanale e mensile con prenotazioni colorate. Clicca su qualsiasi cella per vedere i dettagli o creare una nuova prenotazione." },
        { title: "Gestione camere", desc: "Aggiungi camere con foto, prezzi e servizi. Attiva o disattiva la disponibilit\u00e0. L'IA scrive le descrizioni per te." },
        { title: "CRM ospiti", desc: "Tutti gli ospiti in un unico posto. Storico visite, preferenze linguistiche, contatti. Compilazione automatica per gli ospiti abituali." },
        { title: "Gestione attivit\u00e0", desc: "Pulizie, manutenzione, forniture \u2014 assegna al team, imposta le priorit\u00e0, monitora il completamento." },
        { title: "Posta unificata", desc: "Tutti i messaggi degli ospiti in un unico posto. Risposte suggerite dall'IA, template rapidi, chat in tempo reale." },
        { title: "Analisi dei ricavi", desc: "Andamento ricavi, tasso di occupazione, tariffa media, canali di vendita e camere migliori. Dati reali, non supposizioni." },
      ],
    },
    mobile: {
      badge: "Mobile-first",
      title: "Pensata per il telefono, non solo adattata",
      subtitle: "La maggior parte dei PMS sono strumenti desktop compressi in uno schermo piccolo. Bedly \u00e8 il contrario \u2014 progettato prima per il mobile, poi adattato al desktop.",
      items: [
        { title: "Barra di navigazione in basso.", desc: "Naviga col pollice. Home, Prenotazioni, Calendario, Messaggi, Altro." },
        { title: "Ricerca globale.", desc: "Trova qualsiasi prenotazione, ospite o camera all'istante. Cmd+K su desktop, barra di ricerca su mobile." },
        { title: "Notifiche in tempo reale.", desc: "Nuove prenotazioni, messaggi, check-in, attivit\u00e0 in ritardo \u2014 tutto nella campanella delle notifiche." },
        { title: "4 lingue integrate.", desc: "Inglese, italiano, tedesco, francese. La dashboard si adatta alla tua lingua preferita." },
      ],
      imgAlt: "Host che gestisce il proprio B&B dal telefono",
    },
    howItWorks: {
      badge: "Inizia in pochi minuti",
      title: "Dalla registrazione alla gestione delle prenotazioni",
      steps: [
        { title: "Registrati gratis", desc: "Crea il tuo account in 30 secondi. Nessuna carta di credito. La tua dashboard \u00e8 subito pronta." },
        { title: "Aggiungi le camere", desc: "Nome, foto, prezzo, servizi. L'IA scrive le descrizioni. Fatto in 5 minuti." },
        { title: "Inizia a gestire", desc: "Condividi il link di prenotazione. Ricevi prenotazioni. Gestisci tutto da un unico posto." },
      ],
    },
    cta: {
      title: "Pronto a semplificare la gestione del tuo B&B?",
      subtitle: "Tutto ci\u00f2 che ti serve in un'unica dashboard. Gratis per sempre per 1 camera. Nessuna carta di credito richiesta.",
      cta: "Crea la tua dashboard",
      secondary: "Vedi i prezzi",
    },
    faq: [
      { q: "Posso gestire tutto dal telefono?", a: "S\u00ec. La dashboard \u00e8 mobile-first con barra di navigazione in basso, interazioni ottimizzate per il touch e ricerca a schermo intero. Ogni azione \u00e8 raggiungibile in massimo 2 tap." },
      { q: "Come vengo avvisato delle nuove prenotazioni?", a: "Notifiche istantanee via email e campanella in-app. Puoi anche collegare Slack per le notifiche del team. Non perderai mai pi\u00f9 una prenotazione." },
      { q: "Il mio team pu\u00f2 accedere alla dashboard?", a: "S\u00ec. Con i piani Pro e Business puoi invitare membri del team con accesso basato sui ruoli. I collaboratori vedono solo attivit\u00e0 e impostazioni, i manager vedono tutto." },
      { q: "Il calendario \u00e8 sincronizzato in tempo reale?", a: "S\u00ec. Il calendario si aggiorna istantaneamente quando una prenotazione viene creata, modificata o cancellata. Puoi visualizzare per settimana o mese e cliccare su qualsiasi cella per i dettagli." },
      { q: "Quali statistiche sono disponibili?", a: "Andamento ricavi, tasso di occupazione, tariffa media giornaliera, durata media del soggiorno, tasso di cancellazione, ripartizione per canale e camere pi\u00f9 performanti. Tutto da dati reali." },
      { q: "Posso esportare i miei dati?", a: "S\u00ec. Prenotazioni e dati degli ospiti possono essere esportati in file CSV. Perfetto per la contabilit\u00e0, le dichiarazioni fiscali o la migrazione a un altro sistema." },
    ],
  },
  de: {
    hero: {
      badge: "Smartes Dashboard",
      title: "Deine Unterkunft, immer griffbereit",
      subtitle: "Buchungen, G\u00e4ste, Kalender, Aufgaben, Posteingang und Analysen \u2014 alles in einem mobilen Dashboard. F\u00fcr Gastgeber, die unterwegs verwalten.",
      cta: "Kostenlos starten",
      demo: "Demo testen",
      imgAlt: "Bedly Dashboard mit Buchungen, Check-ins und Auslastung",
    },
    features: {
      badge: "Alles, was du brauchst",
      title: "Ein Dashboard, null Komplexit\u00e4t",
      items: [
        { title: "Visueller Kalender", desc: "Wochen- und Monatsansicht mit farbcodierten Buchungen. Klicke auf eine Zelle, um Details zu sehen oder eine neue Buchung zu erstellen." },
        { title: "Zimmerverwaltung", desc: "F\u00fcge Zimmer mit Fotos, Preisen und Ausstattung hinzu. Verf\u00fcgbarkeit ein-/ausschalten. Die KI schreibt Beschreibungen f\u00fcr dich." },
        { title: "G\u00e4ste-CRM", desc: "Alle G\u00e4ste an einem Ort. Besuchshistorie, Sprachpr\u00e4ferenzen, Kontaktdaten. Automatisch ausgef\u00fcllt f\u00fcr wiederkehrende G\u00e4ste." },
        { title: "Aufgabenverwaltung", desc: "Reinigung, Wartung, Eink\u00e4ufe \u2014 weise deinem Team zu, setze Priorit\u00e4ten, verfolge den Fortschritt." },
        { title: "Einheitlicher Posteingang", desc: "Alle G\u00e4stenachrichten an einem Ort. KI-Antwortvorschl\u00e4ge, Schnellvorlagen, Echtzeit-Chat." },
        { title: "Umsatzanalysen", desc: "Umsatztrends, Auslastungsrate, Durchschnittspreis, Kanalverteilung und Top-Zimmer. Echte Daten statt Vermutungen." },
      ],
    },
    mobile: {
      badge: "Mobile-first",
      title: "F\u00fcr dein Handy gemacht, nicht nur angepasst",
      subtitle: "Die meisten PMS-Dashboards sind Desktop-Tools, die auf einen Handybildschirm gequetscht werden. Bei Bedly ist es umgekehrt \u2014 zuerst f\u00fcr Mobilger\u00e4te gebaut, dann f\u00fcr Desktop erweitert.",
      items: [
        { title: "Navigationsleiste unten.", desc: "Navigiere mit dem Daumen. Home, Buchungen, Kalender, Posteingang, Mehr." },
        { title: "Globale Suche.", desc: "Finde jede Buchung, jeden Gast oder jedes Zimmer sofort. Cmd+K am Desktop, Suchleiste am Handy." },
        { title: "Echtzeit-Benachrichtigungen.", desc: "Neue Buchungen, Nachrichten, Check-ins, \u00fcberf\u00e4llige Aufgaben \u2014 alles in deiner Benachrichtigungsglocke." },
        { title: "4 Sprachen integriert.", desc: "Englisch, Italienisch, Deutsch, Franz\u00f6sisch. Das Dashboard passt sich deiner Sprachpr\u00e4ferenz an." },
      ],
      imgAlt: "Gastgeber verwaltet seine Unterkunft vom Handy aus",
    },
    howItWorks: {
      badge: "In Minuten startklar",
      title: "Von der Anmeldung zur Buchungsverwaltung",
      steps: [
        { title: "Kostenlos registrieren", desc: "Erstelle dein Konto in 30 Sekunden. Keine Kreditkarte. Dein Dashboard ist sofort bereit." },
        { title: "Zimmer hinzuf\u00fcgen", desc: "Name, Fotos, Preis, Ausstattung. Die KI schreibt Beschreibungen. In 5 Minuten erledigt." },
        { title: "Loslegen", desc: "Teile deinen Buchungslink. Empfange Buchungen. Verwalte alles von einem Ort aus." },
      ],
    },
    cta: {
      title: "Bereit, die Verwaltung deiner Unterkunft zu vereinfachen?",
      subtitle: "Alles, was du brauchst, in einem Dashboard. F\u00fcr immer kostenlos f\u00fcr 1 Zimmer. Keine Kreditkarte erforderlich.",
      cta: "Dashboard erstellen",
      secondary: "Preise ansehen",
    },
    faq: [
      { q: "Kann ich alles vom Handy aus verwalten?", a: "Ja. Das Dashboard ist mobile-first mit unterer Navigationsleiste, touch-optimierten Interaktionen und Vollbildsuche. Jede Aktion ist in maximal 2 Taps erreichbar." },
      { q: "Wie werde ich \u00fcber neue Buchungen benachrichtigt?", a: "Sofortige Benachrichtigungen per E-Mail und In-App-Glocke. Du kannst auch Slack f\u00fcr Team-Benachrichtigungen verbinden. Verpasse nie wieder eine Buchung." },
      { q: "Kann mein Team auf das Dashboard zugreifen?", a: "Ja. Mit Pro- und Business-Pl\u00e4nen kannst du Teammitglieder mit rollenbasiertem Zugriff einladen. Mitarbeiter sehen nur Aufgaben und Einstellungen, Manager sehen alles." },
      { q: "Wird der Kalender in Echtzeit synchronisiert?", a: "Ja. Der Kalender aktualisiert sich sofort, wenn eine Buchung erstellt, ge\u00e4ndert oder storniert wird. Du kannst nach Woche oder Monat filtern und auf jede Zelle klicken." },
      { q: "Welche Analysen sind verf\u00fcgbar?", a: "Umsatztrends, Auslastungsraten, durchschnittlicher Tagespreis, durchschnittliche Aufenthaltsdauer, Stornierungsrate, Kanalverteilung und Top-Zimmer. Alles aus echten Buchungsdaten." },
      { q: "Kann ich meine Daten exportieren?", a: "Ja. Buchungen und G\u00e4stedaten k\u00f6nnen als CSV-Dateien exportiert werden. Perfekt f\u00fcr die Buchhaltung, Steuererkl\u00e4rung oder den Wechsel zu einem anderen System." },
    ],
  },
  fr: {
    hero: {
      badge: "Tableau de bord intelligent",
      title: "Votre h\u00e9bergement, toujours dans votre poche",
      subtitle: "R\u00e9servations, voyageurs, calendrier, t\u00e2ches, messagerie et statistiques \u2014 tout dans un seul tableau de bord mobile. Con\u00e7u pour les h\u00f4tes qui g\u00e8rent en d\u00e9placement.",
      cta: "Commencer gratuitement",
      demo: "Essayer la d\u00e9mo",
      imgAlt: "Tableau de bord Bedly affichant les r\u00e9servations, les arriv\u00e9es et le taux d'occupation",
    },
    features: {
      badge: "Tout ce dont vous avez besoin",
      title: "Un tableau de bord, z\u00e9ro complexit\u00e9",
      items: [
        { title: "Calendrier visuel", desc: "Vues hebdomadaire et mensuelle avec r\u00e9servations color\u00e9es. Cliquez sur une cellule pour voir les d\u00e9tails ou cr\u00e9er une nouvelle r\u00e9servation." },
        { title: "Gestion des chambres", desc: "Ajoutez des chambres avec photos, tarifs et \u00e9quipements. Activez ou d\u00e9sactivez la disponibilit\u00e9. L'IA r\u00e9dige les descriptions pour vous." },
        { title: "CRM voyageurs", desc: "Tous vos voyageurs au m\u00eame endroit. Historique des s\u00e9jours, pr\u00e9f\u00e9rences linguistiques, coordonn\u00e9es. Remplissage automatique pour les habitu\u00e9s." },
        { title: "Gestion des t\u00e2ches", desc: "M\u00e9nage, maintenance, fournitures \u2014 assignez \u00e0 votre \u00e9quipe, d\u00e9finissez les priorit\u00e9s, suivez l'avancement." },
        { title: "Messagerie unifi\u00e9e", desc: "Tous les messages de vos voyageurs au m\u00eame endroit. R\u00e9ponses sugg\u00e9r\u00e9es par l'IA, mod\u00e8les rapides, chat en temps r\u00e9el." },
        { title: "Analyse des revenus", desc: "Tendances de revenus, taux d'occupation, prix moyen, r\u00e9partition par canal et meilleures chambres. Des donn\u00e9es r\u00e9elles, pas des suppositions." },
      ],
    },
    mobile: {
      badge: "Mobile-first",
      title: "Con\u00e7u pour votre t\u00e9l\u00e9phone, pas simplement adapt\u00e9",
      subtitle: "La plupart des PMS sont des outils desktop compress\u00e9s sur un \u00e9cran de t\u00e9l\u00e9phone. Bedly fait l'inverse \u2014 con\u00e7u d'abord pour le mobile, puis \u00e9tendu au desktop.",
      items: [
        { title: "Barre de navigation en bas.", desc: "Naviguez avec le pouce. Accueil, R\u00e9servations, Calendrier, Messages, Plus." },
        { title: "Recherche globale.", desc: "Trouvez n'importe quelle r\u00e9servation, voyageur ou chambre instantan\u00e9ment. Cmd+K sur desktop, barre de recherche sur mobile." },
        { title: "Notifications en temps r\u00e9el.", desc: "Nouvelles r\u00e9servations, messages, arriv\u00e9es, t\u00e2ches en retard \u2014 tout dans votre cloche de notifications." },
        { title: "4 langues int\u00e9gr\u00e9es.", desc: "Anglais, italien, allemand, fran\u00e7ais. Le tableau de bord s'adapte \u00e0 votre pr\u00e9f\u00e9rence linguistique." },
      ],
      imgAlt: "H\u00f4te g\u00e9rant son h\u00e9bergement depuis son t\u00e9l\u00e9phone",
    },
    howItWorks: {
      badge: "Pr\u00eat en quelques minutes",
      title: "De l'inscription \u00e0 la gestion des r\u00e9servations",
      steps: [
        { title: "Inscrivez-vous gratuitement", desc: "Cr\u00e9ez votre compte en 30 secondes. Sans carte bancaire. Votre tableau de bord est imm\u00e9diatement pr\u00eat." },
        { title: "Ajoutez vos chambres", desc: "Nom, photos, tarif, \u00e9quipements. L'IA r\u00e9dige les descriptions. Termin\u00e9 en 5 minutes." },
        { title: "Commencez \u00e0 g\u00e9rer", desc: "Partagez votre lien de r\u00e9servation. Recevez des r\u00e9servations. G\u00e9rez tout depuis un seul endroit." },
      ],
    },
    cta: {
      title: "Pr\u00eat \u00e0 simplifier la gestion de votre h\u00e9bergement ?",
      subtitle: "Tout ce dont vous avez besoin dans un seul tableau de bord. Gratuit \u00e0 vie pour 1 chambre. Aucune carte bancaire requise.",
      cta: "Cr\u00e9er votre tableau de bord",
      secondary: "Voir les tarifs",
    },
    faq: [
      { q: "Puis-je tout g\u00e9rer depuis mon t\u00e9l\u00e9phone ?", a: "Oui. Le tableau de bord est mobile-first avec une barre de navigation en bas, des interactions tactiles optimis\u00e9es et une recherche en plein \u00e9cran. Chaque action est r\u00e9alisable en 2 taps maximum." },
      { q: "Comment suis-je notifi\u00e9 des nouvelles r\u00e9servations ?", a: "Notifications instantan\u00e9es par e-mail et cloche dans l'application. Vous pouvez aussi connecter Slack pour les notifications d'\u00e9quipe. Ne manquez plus jamais une r\u00e9servation." },
      { q: "Mon \u00e9quipe peut-elle acc\u00e9der au tableau de bord ?", a: "Oui. Avec les forfaits Pro et Business, vous pouvez inviter des membres avec un acc\u00e8s bas\u00e9 sur les r\u00f4les. Les collaborateurs voient uniquement les t\u00e2ches et les param\u00e8tres, les managers voient tout." },
      { q: "Le calendrier est-il synchronis\u00e9 en temps r\u00e9el ?", a: "Oui. Le calendrier se met \u00e0 jour instantan\u00e9ment lorsqu'une r\u00e9servation est cr\u00e9\u00e9e, modifi\u00e9e ou annul\u00e9e. Vous pouvez afficher par semaine ou par mois et cliquer sur n'importe quelle cellule." },
      { q: "Quelles statistiques sont disponibles ?", a: "Tendances de revenus, taux d'occupation, prix moyen journalier, dur\u00e9e moyenne de s\u00e9jour, taux d'annulation, r\u00e9partition par canal et meilleures chambres. Tout \u00e0 partir de donn\u00e9es r\u00e9elles." },
      { q: "Puis-je exporter mes donn\u00e9es ?", a: "Oui. Les r\u00e9servations et les donn\u00e9es des voyageurs peuvent \u00eatre export\u00e9es en fichiers CSV. Id\u00e9al pour la comptabilit\u00e9, les d\u00e9clarations fiscales ou la migration vers un autre syst\u00e8me." },
    ],
  },
};

const featureIcons = [CalendarDays, BedDouble, Users, ClipboardList, MessageCircle, BarChart3];
const mobileIcons = [Smartphone, Search, Bell, Globe];
const stepIcons = [LayoutDashboard, BedDouble, Sparkles];

export function SmartDashboardContent({ locale = "en" }: { locale?: Locale }) {
  const t = translations[locale];

  return (
    <div className="min-h-screen bg-background">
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
      <MarketingNav locale={locale} />

      {/* Hero */}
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
            <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <Button size="lg" asChild>
                <a href="/signup">{t.hero.cta}</a>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <a href="/api/demo/create">
                  <Sparkles size={16} />
                  {t.hero.demo}
                </a>
              </Button>
            </div>
          </FadeIn>

          <FadeIn delay={200}>
            <div className="flex justify-center">
              <div className="relative w-[260px] sm:w-[300px] lg:w-[320px] rounded-[2.8rem] border-[7px] border-foreground bg-foreground shadow-2xl">
                <div className="absolute top-2 left-1/2 -translate-x-1/2 w-[85px] h-[22px] bg-foreground rounded-full z-10" />
                <div className="w-full rounded-[2rem] overflow-hidden">
                  <img
                    src="/app-screenshot-mobile.png"
                    alt={t.hero.imgAlt}
                    className="w-full object-cover object-top"
                  />
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Features grid */}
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

      {/* Built for mobile */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <FadeIn>
              <p className="text-sm font-semibold text-primary mb-3">{t.mobile.badge}</p>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
                {t.mobile.title}
              </h2>
              <p className="mt-6 text-base text-muted-foreground leading-relaxed">
                {t.mobile.subtitle}
              </p>

              <div className="mt-10 space-y-6">
                {t.mobile.items.map((f, i) => {
                  const Icon = mobileIcons[i];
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
                src="/images/mobile-first.jpg"
                alt={t.mobile.imgAlt}
                className="w-full max-w-none rounded-xl shadow-xl ring-1 ring-border object-cover h-[500px]"
              />
            </FadeIn>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-muted/50">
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

      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.cta, href: "/signup" }}
      />

      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </div>
  );
}
