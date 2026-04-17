

import { Button } from "@/components/ui/button";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { FeatureBuiltFor } from "@/components/ui/feature-built-for";
import { FeatureShowcase } from "@/components/ui/feature-showcase";
import { FeatureStats } from "@/components/ui/feature-stats";
import { FeatureComparison } from "@/components/ui/feature-comparison";
import { PhoneMockup } from "@/components/ui/device-mockup";
import {
  UserPlus,
  Sparkles,
  Share2,
  CreditCard,
  LayoutDashboard,
  Mail,
  MapPin,
  KeyRound,
  LogIn,
  Star,
  ArrowRight,
  Rocket,
  RefreshCcw,
  TrendingUp,
  Send,
  CalendarCheck,
  BedDouble,
  Coffee,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const t: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; imgAlt: string };
  steps: { badge: string; title: string; items: { title: string; desc: string }[] };
  showcase: { badge: string; title: string; caption: string };
  automation: { badge: string; title: string; desc: string; bullets: string[] };
  comparison: { badge: string; title: string; before: { title: string; items: string[] }; after: { title: string; items: string[] } };
  stats: { items: { value: string; label: string }[] };
  builtFor: { badge: string; title: string; subtitle: string; items: { title: string; desc: string }[]; imgAlt: string };
  cta: { title: string; subtitle: string; cta: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "",
      title: "From signup to first booking in 15 minutes",
      subtitle: "Bedly guides you through every step. AI does the heavy lifting.",
      cta: "Start free",
      imgAlt: "Property manager setting up Bedly on a laptop in 15 minutes",
    },
    steps: {
      badge: "5 simple steps",
      title: "How to go live with Bedly",
      items: [
        { title: "Sign up and describe your property", desc: "Account in 30 seconds. AI builds your profile automatically." },
        { title: "AI generates your listing", desc: "Descriptions, pricing, amenities — all AI-generated. Review and approve." },
        { title: "Share your booking link", desc: "One link for Instagram, WhatsApp, Google. Zero commission." },
        { title: "Guests book in 90 seconds", desc: "No account needed. Dates, room, extras, pay. Done." },
        { title: "Manage everything from the dashboard", desc: "Bookings, calendar, inbox, tasks, stats — all in one place." },
      ],
    },
    showcase: {
      badge: "See the guest experience",
      title: "Your guests book in 3 taps",
      caption: "A beautiful, mobile-first booking flow. No account needed. Dates → Room → Pay → Done.",
    },
    automation: {
      badge: "After the booking",
      title: "Automation handles the rest",
      desc: "Every booking triggers a chain of automated actions. You focus on hospitality — Bedly handles the logistics.",
      bullets: [
        "Confirmation email + calendar invite sent to guest",
        "3 days before: digital guide with Wi-Fi, rules, local tips",
        "1 day before: smart lock code generated automatically",
        "Check-in day: guest self check-in via code",
        "After checkout: review request email sent",
        "4-5 star reviews redirected to Google automatically",
      ],
    },
    comparison: {
      badge: "Why Bedly?",
      title: "Traditional PMS vs Bedly",
      before: {
        title: "Traditional PMS",
        items: [
          "3+ months to fully configure",
          "Manual room descriptions and pricing",
          "Staff training required",
          "Hidden fees and booking commissions",
        ],
      },
      after: {
        title: "With Bedly",
        items: [
          "15 minutes from signup to live",
          "AI writes descriptions and suggests prices",
          "Zero training — just ask the AI assistant",
          "Flat monthly fee, 0% commission on Pro",
        ],
      },
    },
    stats: {
      items: [
        { value: "15 min", label: "From signup to live booking page" },
        { value: "90s", label: "Average guest booking time" },
        { value: "0%", label: "Commission on direct bookings (Pro)" },
        { value: "24/7", label: "AI concierge for your guests" },
      ],
    },
    builtFor: {
      badge: "Built for every stage",
      title: "Whether you're starting or switching",
      subtitle: "Bedly adapts to where you are in your hosting journey.",
      items: [
        { title: "Starting from scratch.", desc: "Bedly is your entire tech stack in one tool." },
        { title: "Switching from another PMS.", desc: "Import data with CSV wizard. Live in minutes." },
        { title: "Adding direct bookings.", desc: "Zero commission direct channel. iCal sync included." },
      ],
      imgAlt: "Property manager using Bedly dashboard on tablet",
    },
    cta: { title: "Your B&B deserves better tools.", subtitle: "Start free. No credit card. Live in 15 minutes.", cta: "Start free trial" },
    faq: [
      { q: "Do I need technical skills to use Bedly?", a: "No. If you can send a WhatsApp, you can set up Bedly. AI guides you." },
      { q: "How long does setup really take?", a: "15 minutes for property, rooms, extras, and a live booking page." },
      { q: "Can I import data from my current booking system?", a: "Yes. CSV import wizard accepts data from any system." },
      { q: "Is there a free plan?", a: "Yes. 1 room, 10 bookings/month. Pro (€59/mo) for unlimited." },
      { q: "Do guests need to create an account to book?", a: "No. Name, email, phone, pay. CRM tracks returning guests automatically." },
      { q: "What payment methods do you support?", a: "Apple Pay, Google Pay, and all major cards via Stripe." },
    ],
  },
  it: {
    hero: {
      badge: "",
      title: "Dal signup alla prima prenotazione in 15 minuti",
      subtitle: "Bedly ti guida passo dopo passo. L'AI fa il lavoro pesante.",
      cta: "Inizia gratis",
      imgAlt: "Gestore che configura Bedly sul laptop in 15 minuti",
    },
    steps: {
      badge: "5 semplici passaggi",
      title: "Come andare online con Bedly",
      items: [
        { title: "Registrati e descrivi la tua struttura", desc: "Account in 30 secondi. L'AI costruisce il tuo profilo automaticamente." },
        { title: "L'AI genera il tuo annuncio", desc: "Descrizioni, prezzi, amenities — tutto generato dall'AI. Rivedi e approva." },
        { title: "Condividi il tuo link di prenotazione", desc: "Un link per Instagram, WhatsApp, Google. Zero commissioni." },
        { title: "Gli ospiti prenotano in 90 secondi", desc: "Nessun account. Date, camera, extra, paga. Fatto." },
        { title: "Gestisci tutto dalla dashboard", desc: "Prenotazioni, calendario, messaggi, attivit\u00e0, statistiche — tutto in un posto." },
      ],
    },
    showcase: {
      badge: "L'esperienza dell'ospite",
      title: "I tuoi ospiti prenotano in 3 tap",
      caption: "Un flusso di prenotazione bello e mobile-first. Nessun account necessario. Date → Camera → Paga → Fatto.",
    },
    automation: {
      badge: "Dopo la prenotazione",
      title: "L'automazione fa il resto",
      desc: "Ogni prenotazione attiva una catena di azioni automatiche. Tu ti concentri sull'ospitalità — Bedly gestisce la logistica.",
      bullets: [
        "Email di conferma + invito calendario inviati all'ospite",
        "3 giorni prima: guida digitale con Wi-Fi, regole, consigli locali",
        "1 giorno prima: codice smart lock generato automaticamente",
        "Giorno del check-in: self check-in tramite codice",
        "Dopo il checkout: email richiesta recensione inviata",
        "Recensioni 4-5 stelle reindirizzate su Google automaticamente",
      ],
    },
    comparison: {
      badge: "Perché Bedly?",
      title: "PMS tradizionale vs Bedly",
      before: {
        title: "PMS Tradizionale",
        items: [
          "3+ mesi per configurare completamente",
          "Descrizioni camere e prezzi manuali",
          "Formazione staff necessaria",
          "Costi nascosti e commissioni sulle prenotazioni",
        ],
      },
      after: {
        title: "Con Bedly",
        items: [
          "15 minuti dal signup al live",
          "L'AI scrive le descrizioni e suggerisce i prezzi",
          "Zero formazione — chiedi all'assistente AI",
          "Canone mensile fisso, 0% commissioni su Pro",
        ],
      },
    },
    stats: {
      items: [
        { value: "15 min", label: "Dal signup alla pagina live" },
        { value: "90s", label: "Tempo medio di prenotazione ospite" },
        { value: "0%", label: "Commissioni su prenotazioni dirette (Pro)" },
        { value: "24/7", label: "AI concierge per i tuoi ospiti" },
      ],
    },
    builtFor: {
      badge: "Per ogni fase del percorso",
      title: "Che tu stia iniziando o cambiando sistema",
      subtitle: "Bedly si adatta a dove sei nel tuo percorso di hosting.",
      items: [
        { title: "Parti da zero.", desc: "Bedly \u00e8 il tuo intero stack tecnologico in un unico strumento." },
        { title: "Cambi da un altro PMS.", desc: "Importa dati con il wizard CSV. Online in pochi minuti." },
        { title: "Aggiungi prenotazioni dirette.", desc: "Canale diretto a zero commissioni. Sincronizzazione iCal inclusa." },
      ],
      imgAlt: "Gestore che usa la dashboard Bedly su tablet",
    },
    cta: { title: "Il tuo B&B merita strumenti migliori.", subtitle: "Inizia gratis. Nessuna carta di credito. Online in 15 minuti.", cta: "Inizia la prova gratuita" },
    faq: [
      { q: "Servono competenze tecniche per usare Bedly?", a: "No. Se sai mandare un WhatsApp, puoi configurare Bedly. L'AI ti guida." },
      { q: "Quanto tempo serve davvero per il setup?", a: "15 minuti per struttura, camere, extra e pagina di prenotazione live." },
      { q: "Posso importare dati dal mio sistema attuale?", a: "S\u00ec. Il wizard CSV accetta dati da qualsiasi sistema." },
      { q: "C'\u00e8 un piano gratuito?", a: "S\u00ec. 1 camera, 10 prenotazioni/mese. Pro (\u20ac59/mese) per illimitato." },
      { q: "Gli ospiti devono creare un account per prenotare?", a: "No. Nome, email, telefono, paga. Il CRM traccia automaticamente chi ritorna." },
      { q: "Quali metodi di pagamento supportate?", a: "Apple Pay, Google Pay e tutte le carte principali via Stripe." },
    ],
  },
  de: {
    hero: {
      badge: "",
      title: "Von der Anmeldung zur ersten Buchung in 15 Minuten",
      subtitle: "Bedly f\u00fchrt Sie durch jeden Schritt. Die KI erledigt die schwere Arbeit.",
      cta: "Kostenlos starten",
      imgAlt: "Gastgeber richtet Bedly am Laptop in 15 Minuten ein",
    },
    steps: {
      badge: "5 einfache Schritte",
      title: "So gehen Sie mit Bedly online",
      items: [
        { title: "Anmelden und Unterkunft beschreiben", desc: "Konto in 30 Sekunden. KI erstellt Ihr Profil automatisch." },
        { title: "KI erstellt Ihr Inserat", desc: "Beschreibungen, Preise, Ausstattung — alles KI-generiert. Pr\u00fcfen und freigeben." },
        { title: "Buchungslink teilen", desc: "Ein Link f\u00fcr Instagram, WhatsApp, Google. Null Provision." },
        { title: "G\u00e4ste buchen in 90 Sekunden", desc: "Kein Konto n\u00f6tig. Daten, Zimmer, Extras, bezahlen. Fertig." },
        { title: "Alles vom Dashboard verwalten", desc: "Buchungen, Kalender, Posteingang, Aufgaben, Statistiken — alles an einem Ort." },
      ],
    },
    showcase: {
      badge: "Das Gästeerlebnis",
      title: "Ihre Gäste buchen in 3 Tipps",
      caption: "Ein schöner, Mobile-first Buchungsablauf. Kein Konto nötig. Datum → Zimmer → Bezahlen → Fertig.",
    },
    automation: {
      badge: "Nach der Buchung",
      title: "Die Automatisierung übernimmt",
      desc: "Jede Buchung löst automatische Aktionen aus. Sie konzentrieren sich auf Gastfreundschaft — Bedly kümmert sich um die Logistik.",
      bullets: [
        "Bestätigungs-E-Mail + Kalendereinladung an den Gast",
        "3 Tage vorher: Digitaler Guide mit WLAN, Regeln, lokalen Tipps",
        "1 Tag vorher: Smart-Lock-Code automatisch generiert",
        "Check-in-Tag: Gast checkt selbst ein per Code",
        "Nach dem Checkout: Bewertungsanfrage per E-Mail",
        "4-5 Sterne Bewertungen automatisch zu Google weitergeleitet",
      ],
    },
    comparison: {
      badge: "Warum Bedly?",
      title: "Traditionelles PMS vs Bedly",
      before: {
        title: "Traditionelles PMS",
        items: [
          "3+ Monate für vollständige Konfiguration",
          "Manuelle Zimmerbeschreibungen und Preise",
          "Mitarbeiterschulung erforderlich",
          "Versteckte Gebühren und Buchungsprovisionen",
        ],
      },
      after: {
        title: "Mit Bedly",
        items: [
          "15 Minuten von Anmeldung bis live",
          "KI schreibt Beschreibungen und schlägt Preise vor",
          "Kein Training nötig — fragen Sie den KI-Assistenten",
          "Fester Monatspreis, 0% Provision bei Pro",
        ],
      },
    },
    stats: {
      items: [
        { value: "15 Min", label: "Von Anmeldung bis live" },
        { value: "90s", label: "Durchschnittliche Buchungszeit" },
        { value: "0%", label: "Provision auf Direktbuchungen (Pro)" },
        { value: "24/7", label: "KI-Concierge für Ihre Gäste" },
      ],
    },
    builtFor: {
      badge: "Für jede Phase",
      title: "Ob Sie starten oder wechseln",
      subtitle: "Bedly passt sich an, wo Sie auf Ihrer Gastgeber-Reise stehen.",
      items: [
        { title: "Von Null starten.", desc: "Bedly ist Ihr kompletter Tech-Stack in einem Tool." },
        { title: "Von anderem PMS wechseln.", desc: "Daten mit CSV-Wizard importieren. In Minuten live." },
        { title: "Direktbuchungen hinzuf\u00fcgen.", desc: "Direktkanal mit null Provision. iCal-Sync inklusive." },
      ],
      imgAlt: "Gastgeber nutzt Bedly-Dashboard auf Tablet",
    },
    cta: { title: "Ihr B&B verdient bessere Tools.", subtitle: "Kostenlos starten. Keine Kreditkarte. In 15 Minuten online.", cta: "Kostenlos testen" },
    faq: [
      { q: "Brauche ich technische Kenntnisse?", a: "Nein. Wenn Sie WhatsApp senden k\u00f6nnen, k\u00f6nnen Sie Bedly einrichten. KI f\u00fchrt Sie." },
      { q: "Wie lange dauert das Setup wirklich?", a: "15 Minuten f\u00fcr Unterkunft, Zimmer, Extras und live Buchungsseite." },
      { q: "Kann ich Daten aus meinem aktuellen System importieren?", a: "Ja. CSV-Import-Wizard akzeptiert Daten aus jedem System." },
      { q: "Gibt es einen kostenlosen Plan?", a: "Ja. 1 Zimmer, 10 Buchungen/Monat. Pro (\u20ac59/Monat) f\u00fcr unbegrenzt." },
      { q: "M\u00fcssen G\u00e4ste ein Konto erstellen?", a: "Nein. Name, E-Mail, Telefon, bezahlen. CRM erkennt wiederkehrende G\u00e4ste automatisch." },
      { q: "Welche Zahlungsmethoden werden unterst\u00fctzt?", a: "Apple Pay, Google Pay und alle g\u00e4ngigen Karten via Stripe." },
    ],
  },
  fr: {
    hero: {
      badge: "",
      title: "De l'inscription à la première réservation en 15 minutes",
      subtitle: "Bedly vous guide \u00e0 chaque \u00e9tape. L'IA fait le gros du travail.",
      cta: "Commencer gratuitement",
      imgAlt: "Gestionnaire configurant Bedly sur un ordinateur portable en 15 minutes",
    },
    steps: {
      badge: "5 étapes simples",
      title: "Comment aller en ligne avec Bedly",
      items: [
        { title: "Inscrivez-vous et d\u00e9crivez votre \u00e9tablissement", desc: "Compte en 30 secondes. L'IA construit votre profil automatiquement." },
        { title: "L'IA g\u00e9n\u00e8re votre annonce", desc: "Descriptions, prix, \u00e9quipements — tout g\u00e9n\u00e9r\u00e9 par l'IA. V\u00e9rifiez et approuvez." },
        { title: "Partagez votre lien de r\u00e9servation", desc: "Un lien pour Instagram, WhatsApp, Google. Z\u00e9ro commission." },
        { title: "Les clients r\u00e9servent en 90 secondes", desc: "Pas de compte. Dates, chambre, extras, payer. Termin\u00e9." },
        { title: "G\u00e9rez tout depuis le tableau de bord", desc: "R\u00e9servations, calendrier, messagerie, t\u00e2ches, stats — tout au m\u00eame endroit." },
      ],
    },
    showcase: {
      badge: "L'expérience client",
      title: "Vos clients réservent en 3 taps",
      caption: "Un parcours de réservation beau et mobile-first. Pas de compte nécessaire. Dates → Chambre → Payer → Terminé.",
    },
    automation: {
      badge: "Après la réservation",
      title: "L'automatisation prend le relais",
      desc: "Chaque réservation déclenche des actions automatiques. Vous vous concentrez sur l'hospitalité — Bedly gère la logistique.",
      bullets: [
        "Email de confirmation + invitation calendrier envoyés au client",
        "3 jours avant : guide digital avec Wi-Fi, règles, bons plans locaux",
        "1 jour avant : code serrure connectée généré automatiquement",
        "Jour du check-in : auto check-in via code",
        "Après le départ : email demande d'avis envoyé",
        "Avis 4-5 étoiles redirigés vers Google automatiquement",
      ],
    },
    comparison: {
      badge: "Pourquoi Bedly ?",
      title: "PMS traditionnel vs Bedly",
      before: {
        title: "PMS Traditionnel",
        items: [
          "3+ mois pour configurer complètement",
          "Descriptions et prix manuels",
          "Formation du personnel nécessaire",
          "Frais cachés et commissions",
        ],
      },
      after: {
        title: "Avec Bedly",
        items: [
          "15 minutes de l'inscription au live",
          "L'IA écrit les descriptions et suggère les prix",
          "Zéro formation — demandez à l'assistant IA",
          "Forfait mensuel fixe, 0% commission sur Pro",
        ],
      },
    },
    stats: {
      items: [
        { value: "15 min", label: "De l'inscription au live" },
        { value: "90s", label: "Temps moyen de réservation client" },
        { value: "0%", label: "Commission sur réservations directes (Pro)" },
        { value: "24/7", label: "Concierge IA pour vos clients" },
      ],
    },
    builtFor: {
      badge: "Pour chaque étape",
      title: "Que vous débutiez ou changiez de système",
      subtitle: "Bedly s'adapte à votre stade dans votre parcours d'hôte.",
      items: [
        { title: "Partir de z\u00e9ro.", desc: "Bedly est votre stack technique complet en un seul outil." },
        { title: "Changer de PMS.", desc: "Importez vos donn\u00e9es avec l'assistant CSV. En ligne en minutes." },
        { title: "Ajouter des r\u00e9servations directes.", desc: "Canal direct sans commission. Synchronisation iCal incluse." },
      ],
      imgAlt: "Gestionnaire utilisant le tableau de bord Bedly sur tablette",
    },
    cta: { title: "Votre B&B mérite de meilleurs outils.", subtitle: "Commencez gratuitement. Pas de carte bancaire. En ligne en 15 minutes.", cta: "Essai gratuit" },
    faq: [
      { q: "Faut-il des comp\u00e9tences techniques ?", a: "Non. Si vous pouvez envoyer un WhatsApp, vous pouvez configurer Bedly. L'IA vous guide." },
      { q: "Combien de temps prend vraiment la configuration ?", a: "15 minutes pour \u00e9tablissement, chambres, extras et page de r\u00e9servation live." },
      { q: "Puis-je importer des donn\u00e9es de mon syst\u00e8me actuel ?", a: "Oui. L'assistant CSV accepte les donn\u00e9es de n'importe quel syst\u00e8me." },
      { q: "Y a-t-il un plan gratuit ?", a: "Oui. 1 chambre, 10 r\u00e9servations/mois. Pro (59\u20ac/mois) pour illimit\u00e9." },
      { q: "Les clients doivent-ils cr\u00e9er un compte ?", a: "Non. Nom, email, t\u00e9l\u00e9phone, payer. Le CRM reconna\u00eet automatiquement les clients." },
      { q: "Quels moyens de paiement sont support\u00e9s ?", a: "Apple Pay, Google Pay et toutes les grandes cartes via Stripe." },
    ],
  },
};

const stepIcons = [
  <UserPlus key="s1" size={24} className="text-primary" />,
  <Sparkles key="s2" size={24} className="text-primary" />,
  <Share2 key="s3" size={24} className="text-primary" />,
  <CreditCard key="s4" size={24} className="text-primary" />,
  <LayoutDashboard key="s5" size={24} className="text-primary" />,
];

const builtForIcons = [
  <Rocket key="b1" size={18} />,
  <RefreshCcw key="b2" size={18} />,
  <TrendingUp key="b3" size={18} />,
];

export function HowItWorksContent({ locale }: { locale: Locale }) {
  const d = t[locale] || t.en;

  return (
    <main className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: d.faq.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          }),
        }}
      />
      <MarketingNav locale={locale} />

      {/* 1. Hero — transparent */}
      <FeatureHero
        badge={d.hero.badge}
        title={d.hero.title}
        subtitle={d.hero.subtitle}
        image="/images/builtfor-team.jpg"
        imageAlt={d.hero.imgAlt}
      >
        <Button size="lg" asChild>
          <a href="/api/demo/create">{d.hero.cta}</a>
        </Button>
      </FeatureHero>

      {/* 2. Steps — numbered cards with large numbers */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-5xl px-6 py-20 lg:py-28">
          <div className="text-center mb-16">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary mb-3">
              {d.steps.badge}
            </span>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
              {d.steps.title}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {d.steps.items.slice(0, 3).map((step, i) => (
              <div key={step.title} className="rounded-2xl border border-border bg-background p-6 relative overflow-hidden">
                <span className="absolute -top-2 -right-2 text-[80px] font-black text-muted/50 leading-none select-none">
                  {i + 1}
                </span>
                <div className="relative z-10">
                  <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    {stepIcons[i]}
                  </div>
                  <h3 className="text-base font-bold text-foreground mb-2">{step.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom row: 2 cards centered */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 max-w-2xl lg:max-w-none lg:mx-auto lg:grid-cols-2 lg:max-w-[calc(66.666%+12px)]">
            {d.steps.items.slice(3).map((step, i) => (
              <div key={step.title} className="rounded-2xl border border-border bg-background p-6 relative overflow-hidden">
                <span className="absolute -top-2 -right-2 text-[80px] font-black text-muted/50 leading-none select-none">
                  {i + 4}
                </span>
                <div className="relative z-10">
                  <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    {stepIcons[i + 3]}
                  </div>
                  <h3 className="text-base font-bold text-foreground mb-2">{step.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Showcase: phone mockup — transparent */}
      <FeatureShowcase
        badge={d.showcase.badge}
        title={d.showcase.title}
        caption={d.showcase.caption}
      >
        <PhoneMockup>
          <div className="p-5 pt-10 space-y-4 bg-background h-full">
            {/* Mock booking flow */}
            <div className="text-center pt-2">
              <div className="text-[11px] text-foreground font-semibold uppercase tracking-wider">Bedly</div>
              <div className="text-base font-bold text-foreground mt-1">Casa Galati</div>
              <div className="text-[11px] text-muted-foreground">Boutique Rooms · Toscana</div>
            </div>

            {/* Date selection mock */}
            <div className="rounded-xl border border-border p-3">
              <div className="text-[11px] font-medium text-muted-foreground mb-2">
                {locale === "it" ? "Date" : locale === "de" ? "Datum" : locale === "fr" ? "Dates" : "Dates"}
              </div>
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium text-foreground">15 Apr → 18 Apr</div>
                <div className="text-[11px] text-muted-foreground">3 {locale === "it" ? "notti" : locale === "de" ? "Nächte" : locale === "fr" ? "nuits" : "nights"}</div>
              </div>
            </div>

            {/* Room card mock */}
            <div className="rounded-xl border border-primary bg-primary/5 p-3">
              <div className="flex items-center justify-between mb-1">
                <div className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <BedDouble size={14} className="text-primary" /> Olive Suite
                </div>
                <div className="text-sm font-bold text-primary">€89<span className="text-[11px] font-normal text-muted-foreground">/n</span></div>
              </div>
              <div className="text-[11px] text-muted-foreground">Wi-Fi · A/C · Balcony · Mini Bar</div>
            </div>

            {/* Extras mock */}
            <div className="flex gap-2">
              <div className="flex-1 rounded-lg border border-primary/30 bg-primary/5 p-2.5 text-center">
                <Coffee size={14} className="text-primary mx-auto" />
                <div className="text-[11px] font-medium text-foreground mt-1">Breakfast</div>
                <div className="text-[11px] text-muted-foreground">€12/p</div>
              </div>
              <div className="flex-1 rounded-lg border border-border p-2.5 text-center">
                <CalendarCheck size={14} className="text-muted-foreground mx-auto" />
                <div className="text-[11px] font-medium text-foreground mt-1">Parking</div>
                <div className="text-[11px] text-muted-foreground">€8/n</div>
              </div>
            </div>

            {/* Total + CTA */}
            <div className="pt-2 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total</span>
                <span className="font-bold text-foreground">€303</span>
              </div>
              <div className="w-full py-3 bg-primary rounded-full text-center">
                <span className="text-xs font-semibold text-primary-foreground">
                  {locale === "it" ? "Prenota ora" : locale === "de" ? "Jetzt buchen" : locale === "fr" ? "Réserver" : "Book now"}
                </span>
              </div>
            </div>
          </div>
        </PhoneMockup>
      </FeatureShowcase>

      {/* 4. Automation timeline — bg-muted/50 */}
      <section className="bg-muted/50 py-16 lg:py-24">
        <div className="mx-auto max-w-4xl px-6">
          <div className="text-center mb-16">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary mb-3">
              {d.automation.badge}
            </span>
            <h2 className="text-2xl lg:text-3xl font-bold text-foreground mb-4">
              {d.automation.title}
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              {d.automation.desc}
            </p>
          </div>

          {/* Timeline */}
          <div className="relative">
            {/* Vertical connector line — desktop only */}
            <div className="hidden lg:block absolute left-1/2 top-0 bottom-0 w-px bg-border -translate-x-1/2" />

            {[
              { time: locale === "it" ? "Subito" : locale === "de" ? "Sofort" : locale === "fr" ? "Immédiat" : "Instantly", icon: <Mail size={18} className="text-primary" />, title: locale === "it" ? "Conferma inviata" : locale === "de" ? "Bestätigung gesendet" : locale === "fr" ? "Confirmation envoyée" : "Confirmation sent", desc: locale === "it" ? "Email + invito calendario + ricevuta di pagamento inviati all'ospite automaticamente." : locale === "de" ? "E-Mail + Kalendereinladung + Zahlungsbeleg automatisch an den Gast gesendet." : locale === "fr" ? "Email + invitation calendrier + reçu de paiement envoyés automatiquement au client." : "Email + calendar invite + payment receipt sent to the guest automatically." },
              { time: locale === "it" ? "3 giorni prima" : locale === "de" ? "3 Tage vorher" : locale === "fr" ? "3 jours avant" : "3 days before", icon: <MapPin size={18} className="text-primary" />, title: locale === "it" ? "Guida digitale" : locale === "de" ? "Digitaler Guide" : locale === "fr" ? "Guide digital" : "Digital guide sent", desc: locale === "it" ? "Wi-Fi, regole della casa, consigli locali, ristoranti — tutto in una pagina mobile." : locale === "de" ? "WLAN, Hausregeln, lokale Tipps, Restaurants — alles auf einer mobilen Seite." : locale === "fr" ? "Wi-Fi, règles, bons plans locaux, restaurants — tout sur une page mobile." : "Wi-Fi, house rules, local tips, restaurants — all on one mobile page." },
              { time: locale === "it" ? "1 giorno prima" : locale === "de" ? "1 Tag vorher" : locale === "fr" ? "1 jour avant" : "1 day before", icon: <KeyRound size={18} className="text-primary" />, title: locale === "it" ? "Codice smart lock" : locale === "de" ? "Smart-Lock-Code" : locale === "fr" ? "Code serrure" : "Smart lock code", desc: locale === "it" ? "Codice unico generato e inviato all'ospite. Valido solo per le date del soggiorno." : locale === "de" ? "Einzigartiger Code generiert und an den Gast gesendet. Nur für die Aufenthaltsdaten gültig." : locale === "fr" ? "Code unique généré et envoyé au client. Valable uniquement pour les dates du séjour." : "Unique code generated and sent to the guest. Valid only for their stay dates." },
              { time: locale === "it" ? "Check-in" : locale === "de" ? "Check-in" : locale === "fr" ? "Check-in" : "Check-in day", icon: <LogIn size={18} className="text-primary" />, title: locale === "it" ? "Self check-in" : locale === "de" ? "Self Check-in" : locale === "fr" ? "Auto check-in" : "Self check-in", desc: locale === "it" ? "L'ospite arriva, inserisce il codice, entra. Nessuna attesa, nessuna chiave fisica." : locale === "de" ? "Der Gast kommt an, gibt den Code ein, tritt ein. Kein Warten, kein physischer Schlüssel." : locale === "fr" ? "Le client arrive, entre le code, entre. Pas d'attente, pas de clé physique." : "Guest arrives, enters the code, walks in. No waiting, no physical keys." },
              { time: locale === "it" ? "Dopo il checkout" : locale === "de" ? "Nach dem Checkout" : locale === "fr" ? "Après le départ" : "After checkout", icon: <Star size={18} className="text-primary" />, title: locale === "it" ? "Richiesta recensione" : locale === "de" ? "Bewertungsanfrage" : locale === "fr" ? "Demande d'avis" : "Review request", desc: locale === "it" ? "Email automatica. 4-5 stelle → redirect su Google. 1-3 stelle → feedback privato a te." : locale === "de" ? "Automatische E-Mail. 4-5 Sterne → Google-Weiterleitung. 1-3 Sterne → privates Feedback." : locale === "fr" ? "Email automatique. 4-5 étoiles → redirection Google. 1-3 étoiles → feedback privé." : "Automatic email. 4-5 stars → Google redirect. 1-3 stars → private feedback to you." },
            ].map((step, i) => (
              <div key={i} className={`relative flex items-start gap-6 lg:gap-0 ${i < 4 ? "pb-12" : "pb-0"}`}>
                {/* Mobile: left timeline */}
                <div className="flex flex-col items-center lg:hidden">
                  <div className="h-11 w-11 rounded-xl bg-background border border-border shadow-sm flex items-center justify-center shrink-0 z-10">
                    {step.icon}
                  </div>
                  {i < 4 && <div className="w-px flex-1 bg-border mt-2" />}
                </div>

                {/* Desktop: alternating left/right */}
                <div className={`hidden lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-8 lg:items-start w-full`}>
                  {/* Left content (even) or empty */}
                  <div className={i % 2 === 0 ? "text-right" : ""}>
                    {i % 2 === 0 ? (
                      <div className="pr-4">
                        <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">{step.time}</span>
                        <h3 className="text-base font-bold text-foreground mb-1">{step.title}</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                      </div>
                    ) : <div />}
                  </div>

                  {/* Center dot */}
                  <div className="flex flex-col items-center">
                    <div className="h-11 w-11 rounded-xl bg-background border border-border shadow-sm flex items-center justify-center z-10">
                      {step.icon}
                    </div>
                  </div>

                  {/* Right content (odd) or empty */}
                  <div>
                    {i % 2 !== 0 ? (
                      <div className="pl-4">
                        <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">{step.time}</span>
                        <h3 className="text-base font-bold text-foreground mb-1">{step.title}</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                      </div>
                    ) : <div />}
                  </div>
                </div>

                {/* Mobile content */}
                <div className="lg:hidden flex-1">
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">{step.time}</span>
                  <h3 className="text-base font-bold text-foreground mb-1">{step.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Stats — transparent */}
      <FeatureStats
        badge={locale === "it" ? "I numeri" : locale === "de" ? "Die Zahlen" : locale === "fr" ? "Les chiffres" : "By the numbers"}
        title={locale === "it" ? "Pensato per velocità e semplicità" : locale === "de" ? "Für Geschwindigkeit und Einfachheit gebaut" : locale === "fr" ? "Conçu pour la vitesse et la simplicité" : "Built for speed and simplicity"}
        items={d.stats.items}
        bg="default"
      />

      {/* 6. Comparison — bg-muted/50 */}
      <FeatureComparison
        badge={d.comparison.badge}
        title={d.comparison.title}
        before={d.comparison.before}
        after={d.comparison.after}
        className="bg-muted/50"
      />

      {/* 7. BuiltFor — transparent (built-in bg-muted/50 overridden) */}
      <FeatureBuiltFor
        badge={d.builtFor.badge}
        title={d.builtFor.title}
        subtitle={d.builtFor.subtitle}
        image="/images/builtfor-team.jpg"
        imageAlt={d.builtFor.imgAlt}
        items={d.builtFor.items.map((item, i) => ({
          icon: builtForIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
        className="bg-transparent"
      />

      {/* 8. CTA → FAQ dark → Footer */}
      <CTASection
        title={d.cta.title}
        subtitle={d.cta.subtitle}
        cta={{ label: d.cta.cta, href: "/api/demo/create" }}
      />

      <MarketingFaq items={d.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
