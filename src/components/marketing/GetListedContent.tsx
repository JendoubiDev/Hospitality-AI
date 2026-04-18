"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { FeatureComparison } from "@/components/ui/feature-comparison";
import { FeatureGrid } from "@/components/ui/feature-grid";
import {
  Sparkles,
  Copy,
  Globe,
  ArrowRight,
  Check,
  Zap,
  CalendarSync,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getCurrency, formatPrice, type Currency } from "@/lib/geo-pricing";

type Locale = "en" | "it" | "de" | "fr";

/* ─── TRANSLATIONS ─── */
const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; secondary: string };
  calculator: { badge: string; title: string; revenue: string; commission: string; monthly: string; annual: string; perMonth: string; perYear: string; savings: string; cta: string };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  comparison: { badge: string; title: string; before: { title: string; items: string[] }; after: { title: string; items: string[] } };
  options: { badge: string; title: string; subtitle: string; diy: { title: string; desc: string; price: string; features: string[]; cta: string }; service: { title: string; desc: string; features: string[]; cta: string } };
  servicePricing: { title: string; plans: { plan: string; price: string; included: string }[] };
  features: { badge: string; title: string; items: { title: string; desc: string }[] };
  cta: { title: string; subtitle: string; cta: string; secondary: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "AI Listing Assistant",
      title: "From invisible to bookable on every platform",
      subtitle: "Your agency takes 45%. Bedly takes 2%. AI handles listings, descriptions, and translations.",
      cta: "Start free",
      secondary: "See how much you save",
    },
    calculator: {
      badge: "Savings calculator",
      title: "How much does your agency really cost?",
      revenue: "Annual revenue",
      commission: "Agency commission",
      monthly: "You lose monthly",
      annual: "You lose per year",
      perMonth: "/month",
      perYear: "/year",
      savings: "You save per year",
      cta: "Keep your money — start free",
    },
    howItWorks: {
      badge: "How it works",
      title: "Live on Booking.com and Airbnb in 48 hours",
      steps: [
        { title: "Add your property", desc: "Rooms, photos, amenities. 15 minutes." },
        { title: "AI generates your listings", desc: "SEO titles, descriptions, pricing — in your language." },
        { title: "Copy, paste, publish", desc: "Step-by-step guide. Copy into Booking.com or Airbnb." },
      ],
    },
    comparison: {
      badge: "Why switch",
      title: "Agency vs Bedly",
      before: {
        title: "With an agency",
        items: [
          "25-45% commission per booking",
          "No listing control",
          "Slow guest responses",
          "No data visibility",
          "Long contract lock-in",
          "Agency owns your OTA accounts",
        ],
      },
      after: {
        title: "With Bedly",
        items: [
          "€49-149/mo flat — zero commission",
          "You own your listings + accounts",
          "AI replies 24/7, any language",
          "Real-time dashboard + analytics",
          "Cancel anytime",
          "Manage from your phone",
        ],
      },
    },
    options: {
      badge: "Two ways to get listed",
      title: "Do it yourself, or let us handle it",
      subtitle: "Choose the option that works for you.",
      diy: {
        title: "Self-service",
        desc: "AI generates everything. You copy-paste.",
        price: "Included in Pro",
        features: [
          "AI titles & descriptions",
          "Platform-specific formatting",
          "SEO keyword optimization",
          "Photo order recommendations",
          "Competitive pricing analysis",
          "Step-by-step publishing guide",
        ],
        cta: "Start with Pro",
      },
      service: {
        title: "Done for you",
        desc: "We create and publish your listings in 48 hours.",
        features: [
          "Everything in self-service",
          "OTA accounts created for you",
          "Listings published for you",
          "Photos optimized + uploaded",
          "iCal sync configured",
          "Live in 48h, guaranteed",
        ],
        cta: "Order now",
      },
    },
    servicePricing: {
      title: "Done-for-you pricing",
      plans: [
        { plan: "Free plan", price: "€199", included: "1 platform" },
        { plan: "Pro plan", price: "€149", included: "2 platforms + iCal sync" },
        { plan: "Business plan", price: "Included", included: "All platforms + optimization" },
        { plan: "Enterprise", price: "Included", included: "White-glove setup + ongoing" },
      ],
    },
    features: {
      badge: "What Bedly does for you",
      title: "Everything you need to go live",
      items: [
        { title: "AI Listing Assistant", desc: "SEO titles, descriptions, pricing — in your language." },
        { title: "AI Concierge", desc: "24/7 guest chat in any language." },
        { title: "Calendar sync", desc: "iCal keeps all platforms in sync." },
        { title: "Digital guest guide", desc: "Wi-Fi, rules, codes, tips — one link." },
        { title: "Smart dashboard", desc: "Manage everything from your phone." },
        { title: "Task management", desc: "Cleaning, maintenance, team tasks." },
      ],
    },
    cta: {
      title: "Stop paying 45%. Start keeping 89%.",
      subtitle: "15-min setup. Free plan. No credit card.",
      cta: "Create your account",
      secondary: "Talk to us",
    },
    faq: [
      { q: "Do I need technical knowledge to publish a listing?", a: "No. The AI generates content and the guide shows exactly where to paste. If you can copy-paste, you're set." },
      { q: "Which platforms does the AI support?", a: "Booking.com and Airbnb. Google Business Profile coming soon." },
      { q: "What if I already have listings?", a: "The AI generates optimized content to replace your descriptions. Better listings = more bookings." },
      { q: "What does the done-for-you service include?", a: "We create/optimize OTA accounts, publish listings, upload photos, configure iCal sync. Live in 48 hours." },
      { q: "Can I switch from my agency to Bedly?", a: "Yes. Set up Bedly during your notice period so you're ready when the contract ends." },
      { q: "How does the AI know what to write?", a: "It uses your property data in Bedly and generates platform-specific content optimized for each OTA." },
      { q: "Is the done-for-you service really included in Business?", a: "Yes. Business plan includes listing creation on all platforms at no extra cost." },
    ],
  },
  it: {
    hero: {
      badge: "AI Listing Assistant",
      title: "Da invisibile a prenotabile su ogni piattaforma",
      subtitle: "La tua agenzia prende il 45%. Bedly prende il 2%. L'AI gestisce inserzioni, descrizioni e traduzioni.",
      cta: "Inizia gratis",
      secondary: "Calcola quanto risparmi",
    },
    calculator: {
      badge: "Calcolatore risparmio",
      title: "Quanto ti costa davvero la tua agenzia?",
      revenue: "Fatturato annuale",
      commission: "Commissione agenzia",
      monthly: "Perdi al mese",
      annual: "Perdi all'anno",
      perMonth: "/mese",
      perYear: "/anno",
      savings: "Risparmi all'anno",
      cta: "Tieni i tuoi soldi — inizia gratis",
    },
    howItWorks: {
      badge: "Come funziona",
      title: "Online su Booking.com e Airbnb in 48 ore",
      steps: [
        { title: "Aggiungi la tua struttura", desc: "Camere, foto, servizi. 15 minuti." },
        { title: "L'AI genera le inserzioni", desc: "Titoli SEO, descrizioni, prezzi — nella tua lingua." },
        { title: "Copia, incolla, pubblica", desc: "Guida passo passo. Copia su Booking.com o Airbnb." },
      ],
    },
    comparison: {
      badge: "Perché cambiare",
      title: "Agenzia vs Bedly",
      before: {
        title: "Con un'agenzia",
        items: [
          "25-45% commissione per prenotazione",
          "Nessun controllo inserzioni",
          "Risposte lente agli ospiti",
          "Nessuna visibilità dati",
          "Contratti lunghi vincolanti",
          "L'agenzia gestisce i tuoi OTA",
        ],
      },
      after: {
        title: "Con Bedly",
        items: [
          "€49-149/mese fissi — zero commissioni",
          "Inserzioni e account tuoi",
          "AI risponde 24/7, ogni lingua",
          "Dashboard + analytics in tempo reale",
          "Cancella quando vuoi",
          "Gestisci dal telefono",
        ],
      },
    },
    options: {
      badge: "Due modi per pubblicare",
      title: "Fai da te, oppure ci pensiamo noi",
      subtitle: "Scegli l'opzione che fa per te.",
      diy: {
        title: "Self-service",
        desc: "L'AI genera tutto. Tu copi e incolli.",
        price: "Incluso nel Pro",
        features: [
          "Titoli e descrizioni AI",
          "Formato specifico per piattaforma",
          "Ottimizzazione keyword SEO",
          "Ordine foto consigliato",
          "Analisi prezzi competitivi",
          "Guida pubblicazione passo passo",
        ],
        cta: "Inizia con Pro",
      },
      service: {
        title: "Lo facciamo noi",
        desc: "Creiamo e pubblichiamo le tue inserzioni in 48 ore.",
        features: [
          "Tutto del self-service",
          "Account OTA creati per te",
          "Inserzioni pubblicate per te",
          "Foto ottimizzate + caricate",
          "Sync iCal configurata",
          "Online in 48h, garantito",
        ],
        cta: "Ordina ora",
      },
    },
    servicePricing: {
      title: "Prezzi del servizio",
      plans: [
        { plan: "Piano Free", price: "€199", included: "1 piattaforma" },
        { plan: "Piano Pro", price: "€149", included: "2 piattaforme + iCal" },
        { plan: "Piano Business", price: "Incluso", included: "Tutte le piattaforme + ottimizzazione" },
        { plan: "Enterprise", price: "Incluso", included: "Setup dedicato + ottimizzazione continua" },
      ],
    },
    features: {
      badge: "Cosa fa Bedly per te",
      title: "Tutto quello che ti serve per andare online",
      items: [
        { title: "AI Listing Assistant", desc: "Titoli SEO, descrizioni, prezzi — nella tua lingua." },
        { title: "AI Concierge", desc: "Chat ospiti 24/7 in qualsiasi lingua." },
        { title: "Sincronizzazione calendario", desc: "iCal tiene tutte le piattaforme sincronizzate." },
        { title: "Guida digitale ospiti", desc: "Wi-Fi, regole, codici, consigli — un link." },
        { title: "Dashboard smart", desc: "Gestisci tutto dal telefono." },
        { title: "Gestione attività", desc: "Pulizie, manutenzione, team." },
      ],
    },
    cta: {
      title: "Smetti di pagare il 45%. Inizia a tenere l'89%.",
      subtitle: "Setup in 15 min. Piano gratuito. Nessuna carta di credito.",
      cta: "Crea il tuo account",
      secondary: "Parliamone",
    },
    faq: [
      { q: "Servono competenze tecniche per pubblicare un'inserzione?", a: "No. L'AI genera i contenuti e la guida mostra dove incollare. Se sai copiare e incollare, ci riesci." },
      { q: "Quali piattaforme supporta l'AI?", a: "Booking.com e Airbnb. Google Business Profile in arrivo." },
      { q: "E se ho già inserzioni?", a: "L'AI genera contenuti ottimizzati per sostituire le descrizioni esistenti. Inserzioni migliori = più prenotazioni." },
      { q: "Cosa include il servizio 'Lo facciamo noi'?", a: "Creiamo/ottimizziamo account OTA, pubblichiamo inserzioni, carichiamo foto, configuriamo iCal. Online in 48 ore." },
      { q: "Posso passare dalla mia agenzia a Bedly?", a: "Sì. Configura Bedly durante il preavviso così sei pronto alla scadenza del contratto." },
      { q: "Come fa l'AI a sapere cosa scrivere?", a: "Usa i dati della tua struttura in Bedly e genera contenuti specifici per ogni piattaforma OTA." },
      { q: "Il servizio è davvero incluso nel Business?", a: "Sì. Il piano Business include la creazione inserzioni su tutte le piattaforme senza costi extra." },
    ],
  },
  de: {
    hero: {
      badge: "KI-Inserats-Assistent",
      title: "Von unsichtbar zu buchbar auf jeder Plattform",
      subtitle: "Ihre Agentur nimmt 45%. Bedly nimmt 2%. KI erstellt Inserate, Beschreibungen und Übersetzungen.",
      cta: "Kostenlos starten",
      secondary: "Berechnen Sie Ihre Ersparnis",
    },
    calculator: {
      badge: "Ersparnis-Rechner",
      title: "Was kostet Ihre Agentur wirklich?",
      revenue: "Jahresumsatz",
      commission: "Agentur-Provision",
      monthly: "Sie verlieren monatlich",
      annual: "Sie verlieren jährlich",
      perMonth: "/Monat",
      perYear: "/Jahr",
      savings: "Sie sparen pro Jahr",
      cta: "Behalten Sie Ihr Geld — kostenlos starten",
    },
    howItWorks: {
      badge: "So funktioniert's",
      title: "In 48 Stunden auf Booking.com und Airbnb",
      steps: [
        { title: "Unterkunft hinzufügen", desc: "Zimmer, Fotos, Ausstattung. 15 Minuten." },
        { title: "KI erstellt Ihre Inserate", desc: "SEO-Titel, Beschreibungen, Preise — in Ihrer Sprache." },
        { title: "Kopieren, einfügen, veröffentlichen", desc: "Schritt-für-Schritt. In Booking.com oder Airbnb kopieren." },
      ],
    },
    comparison: {
      badge: "Warum wechseln",
      title: "Agentur vs Bedly",
      before: {
        title: "Mit einer Agentur",
        items: [
          "25-45% Provision pro Buchung",
          "Keine Inserat-Kontrolle",
          "Langsame Gästeantworten",
          "Keine Daten-Einsicht",
          "Lange Vertragsbindung",
          "Agentur besitzt Ihre OTA-Konten",
        ],
      },
      after: {
        title: "Mit Bedly",
        items: [
          "€49-149/Mo pauschal — null Provision",
          "Inserate + Konten gehören Ihnen",
          "KI antwortet 24/7, jede Sprache",
          "Echtzeit-Dashboard + Analytik",
          "Jederzeit kündbar",
          "Vom Handy aus steuern",
        ],
      },
    },
    options: {
      badge: "Zwei Wege zur Veröffentlichung",
      title: "Selbst machen, oder wir übernehmen das",
      subtitle: "Wählen Sie die Option, die zu Ihnen passt.",
      diy: {
        title: "Self-Service",
        desc: "KI generiert alles. Sie kopieren und einfügen.",
        price: "Im Pro-Plan enthalten",
        features: [
          "KI-Titel & Beschreibungen",
          "Plattformspezifische Formatierung",
          "SEO-Keyword-Optimierung",
          "Empfohlene Fotoreihenfolge",
          "Wettbewerbsfähige Preisanalyse",
          "Schritt-für-Schritt-Anleitung",
        ],
        cta: "Mit Pro starten",
      },
      service: {
        title: "Wir machen das für Sie",
        desc: "Wir erstellen und veröffentlichen Ihre Inserate in 48 Stunden.",
        features: [
          "Alles aus Self-Service",
          "OTA-Konten für Sie erstellt",
          "Inserate für Sie veröffentlicht",
          "Fotos optimiert + hochgeladen",
          "iCal-Sync konfiguriert",
          "In 48h online, garantiert",
        ],
        cta: "Jetzt bestellen",
      },
    },
    servicePricing: {
      title: "Done-for-you Preise",
      plans: [
        { plan: "Free-Plan", price: "€199", included: "1 Plattform" },
        { plan: "Pro-Plan", price: "€149", included: "2 Plattformen + iCal" },
        { plan: "Business-Plan", price: "Inklusive", included: "Alle Plattformen + Optimierung" },
        { plan: "Enterprise", price: "Inklusive", included: "Dediziertes Setup + laufende Optimierung" },
      ],
    },
    features: {
      badge: "Was Bedly für Sie tut",
      title: "Alles, was Sie brauchen, um online zu gehen",
      items: [
        { title: "KI-Inserats-Assistent", desc: "SEO-Titel, Beschreibungen, Preise — in Ihrer Sprache." },
        { title: "KI-Concierge", desc: "24/7-Gäste-Chat in jeder Sprache." },
        { title: "Kalender-Sync", desc: "iCal hält alle Plattformen synchron." },
        { title: "Digitaler Gästeguide", desc: "WLAN, Regeln, Codes, Tipps — ein Link." },
        { title: "Smart Dashboard", desc: "Alles vom Handy verwalten." },
        { title: "Aufgabenverwaltung", desc: "Reinigung, Wartung, Team-Aufgaben." },
      ],
    },
    cta: {
      title: "Hören Sie auf, 45% zu zahlen. Behalten Sie 89%.",
      subtitle: "15-Min-Setup. Kostenloser Plan. Keine Kreditkarte.",
      cta: "Konto erstellen",
      secondary: "Sprechen Sie mit uns",
    },
    faq: [
      { q: "Brauche ich technische Kenntnisse?", a: "Nein. KI generiert Inhalte, Anleitung zeigt wo einfügen. Kopieren und einfügen reicht." },
      { q: "Welche Plattformen unterstützt die KI?", a: "Booking.com und Airbnb. Google Business Profile kommt bald." },
      { q: "Was ist, wenn ich schon Inserate habe?", a: "KI generiert optimierte Inhalte als Ersatz. Bessere Inserate = mehr Buchungen." },
      { q: "Was beinhaltet der Done-for-you-Service?", a: "OTA-Konten erstellen/optimieren, Inserate veröffentlichen, Fotos hochladen, iCal konfigurieren. In 48h online." },
      { q: "Kann ich von meiner Agentur zu Bedly wechseln?", a: "Ja. Bedly während der Kündigungsfrist einrichten, dann nahtlos wechseln." },
      { q: "Ist der Service wirklich im Business enthalten?", a: "Ja. Business-Kunden: Inseratserstellung auf allen Plattformen ohne Aufpreis." },
    ],
  },
  fr: {
    hero: {
      badge: "Assistant IA d'annonces",
      title: "D'invisible à réservable sur chaque plateforme",
      subtitle: "Votre agence prend 45%. Bedly prend 2%. L'IA gère annonces, descriptions et traductions.",
      cta: "Commencer gratuitement",
      secondary: "Calculez vos économies",
    },
    calculator: {
      badge: "Calculateur d'économies",
      title: "Combien vous coûte vraiment votre agence ?",
      revenue: "Revenu annuel",
      commission: "Commission agence",
      monthly: "Vous perdez par mois",
      annual: "Vous perdez par an",
      perMonth: "/mois",
      perYear: "/an",
      savings: "Vous économisez par an",
      cta: "Gardez votre argent — commencez gratuitement",
    },
    howItWorks: {
      badge: "Comment ça marche",
      title: "En ligne sur Booking.com et Airbnb en 48 heures",
      steps: [
        { title: "Ajoutez votre propriété", desc: "Chambres, photos, équipements. 15 minutes." },
        { title: "L'IA génère vos annonces", desc: "Titres SEO, descriptions, prix — dans votre langue." },
        { title: "Copiez, collez, publiez", desc: "Guide étape par étape. Copiez dans Booking.com ou Airbnb." },
      ],
    },
    comparison: {
      badge: "Pourquoi changer",
      title: "Agence vs Bedly",
      before: {
        title: "Avec une agence",
        items: [
          "25-45% commission par réservation",
          "Aucun contrôle des annonces",
          "Réponses lentes aux clients",
          "Aucune visibilité données",
          "Contrats longs contraignants",
          "L'agence gère vos OTA",
        ],
      },
      after: {
        title: "Avec Bedly",
        items: [
          "€49-149/mois — zéro commission",
          "Annonces + comptes vous appartiennent",
          "IA répond 24/7, toutes langues",
          "Dashboard + analytics temps réel",
          "Annulez quand vous voulez",
          "Gérez depuis votre téléphone",
        ],
      },
    },
    options: {
      badge: "Deux façons de publier",
      title: "Faites-le vous-même, ou on s'en charge",
      subtitle: "Choisissez l'option qui vous convient.",
      diy: {
        title: "Self-service",
        desc: "L'IA génère tout. Vous copiez-collez.",
        price: "Inclus dans Pro",
        features: [
          "Titres et descriptions IA",
          "Formatage par plateforme",
          "Optimisation mots-clés SEO",
          "Ordre photos recommandé",
          "Analyse prix compétitifs",
          "Guide publication pas à pas",
        ],
        cta: "Commencer avec Pro",
      },
      service: {
        title: "On s'en occupe",
        desc: "On crée et publie vos annonces en 48 heures.",
        features: [
          "Tout le self-service inclus",
          "Comptes OTA créés pour vous",
          "Annonces publiées pour vous",
          "Photos optimisées + téléchargées",
          "Sync iCal configurée",
          "En ligne en 48h, garanti",
        ],
        cta: "Commander maintenant",
      },
    },
    servicePricing: {
      title: "Tarifs du service",
      plans: [
        { plan: "Plan Free", price: "€199", included: "1 plateforme" },
        { plan: "Plan Pro", price: "€149", included: "2 plateformes + iCal" },
        { plan: "Plan Business", price: "Inclus", included: "Toutes les plateformes + optimisation" },
        { plan: "Enterprise", price: "Inclus", included: "Setup dédié + optimisation continue" },
      ],
    },
    features: {
      badge: "Ce que Bedly fait pour vous",
      title: "Tout ce qu'il vous faut pour être en ligne",
      items: [
        { title: "Assistant IA d'annonces", desc: "Titres SEO, descriptions, prix — dans votre langue." },
        { title: "Concierge IA", desc: "Chat clients 24/7 dans toutes les langues." },
        { title: "Sync calendrier", desc: "iCal garde toutes les plateformes synchronisées." },
        { title: "Guide digital clients", desc: "Wi-Fi, règles, codes, conseils — un lien." },
        { title: "Tableau de bord smart", desc: "Gérez tout depuis votre téléphone." },
        { title: "Gestion des tâches", desc: "Ménage, maintenance, équipe." },
      ],
    },
    cta: {
      title: "Arrêtez de payer 45%. Gardez 89%.",
      subtitle: "Setup en 15 min. Plan gratuit. Sans carte de crédit.",
      cta: "Créer votre compte",
      secondary: "Parlons-en",
    },
    faq: [
      { q: "Faut-il des compétences techniques ?", a: "Non. L'IA génère le contenu, le guide montre où coller. Copiez-collez, c'est tout." },
      { q: "Quelles plateformes sont supportées ?", a: "Booking.com et Airbnb. Google Business Profile bientôt." },
      { q: "Et si j'ai déjà des annonces ?", a: "L'IA génère du contenu optimisé pour remplacer vos descriptions. Meilleures annonces = plus de réservations." },
      { q: "Que comprend le service 'On s'en occupe' ?", a: "Comptes OTA, annonces, photos, sync iCal. En ligne en 48 heures." },
      { q: "Puis-je quitter mon agence pour Bedly ?", a: "Oui. Configurez Bedly pendant le préavis pour être prêt à la fin du contrat." },
      { q: "Le service est-il vraiment inclus dans Business ?", a: "Oui. Business inclut la création d'annonces sur toutes les plateformes sans frais." },
    ],
  },
};

/* ─── ICONS MAP ─── */
const STEP_ICONS: React.ReactNode[] = [
  <Globe key="g" size={24} className="text-primary" />,
  <Sparkles key="s" size={24} className="text-primary" />,
  <Copy key="c" size={24} className="text-primary" />,
];

/* ─── SAVINGS CALCULATOR ─── */
function SavingsCalculator({ t: calc, currency }: { t: typeof translations.en.calculator; currency: Currency }) {
  const [revenue, setRevenue] = useState(30000);
  const [commission, setCommission] = useState(35);
  const [selectedPlan, setSelectedPlan] = useState<"pro" | "business">("business");

  const annualLoss = Math.round(revenue * (commission / 100));
  const bedlyCost = selectedPlan === "pro" ? 49 * 12 : 149 * 12;
  const savings = annualLoss - bedlyCost;

  return (
    <section id="calculator" className="bg-muted/50 scroll-mt-20">
      <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Left: text */}
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary mb-3">{calc.badge}</span>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-6">
              {calc.title}
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed">
              {calc.annual}: <span className="font-bold text-destructive">{formatPrice(annualLoss, currency)}</span>
            </p>
          </div>

          {/* Right: calculator card */}
          <Card>
            <CardContent className="p-6 space-y-6">
              {/* Sliders */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{calc.revenue}</span>
                  <span className="text-lg font-bold text-foreground">{formatPrice(revenue, currency)}</span>
                </div>
                <Slider
                  value={[revenue]}
                  onValueChange={(v) => setRevenue(v[0])}
                  min={10000}
                  max={200000}
                  step={5000}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{calc.commission}</span>
                  <span className="text-lg font-bold text-foreground">{commission}%</span>
                </div>
                <Slider
                  value={[commission]}
                  onValueChange={(v) => setCommission(v[0])}
                  min={10}
                  max={50}
                  step={5}
                />
              </div>

              <Separator />

              {/* Plan toggle */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPlan("pro")}
                  className={cn(
                    "flex-1 rounded-lg py-2 text-sm font-medium transition-colors",
                    selectedPlan === "pro"
                      ? "bg-foreground text-background"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  Pro · {formatPrice(49, currency)}{calc.perMonth}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPlan("business")}
                  className={cn(
                    "flex-1 rounded-lg py-2 text-sm font-medium transition-colors",
                    selectedPlan === "business"
                      ? "bg-foreground text-background"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  Business · {formatPrice(149, currency)}{calc.perMonth}
                </button>
              </div>

              {/* Result */}
              <div className="text-center space-y-1">
                <p className="text-4xl font-extrabold text-primary">{formatPrice(savings > 0 ? savings : 0, currency)}</p>
                <p className="text-sm text-muted-foreground">{calc.savings}</p>
              </div>

              <Button className="w-full" asChild>
                <a href="/signup">{calc.cta}</a>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

/* ─── TWO OPTIONS SECTION ─── */
function OptionsSection({ t: opts, currency }: { t: typeof translations.en.options & { servicePricing: typeof translations.en.servicePricing }; currency: Currency }) {
  return (
    <section>
      <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <p className="text-sm font-semibold text-primary mb-3">{opts.badge}</p>
        <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-3 max-w-lg">
          {opts.title}
        </h2>
        <p className="text-base text-muted-foreground mb-12">{opts.subtitle}</p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* DIY */}
          <Card>
            <CardContent className="p-8 flex flex-col h-full">
              <Badge variant="secondary" className="self-start mb-4">{opts.diy.price}</Badge>
              <h3 className="text-xl font-bold mb-2">{opts.diy.title}</h3>
              <p className="text-sm text-muted-foreground mb-6">{opts.diy.desc}</p>
              <ul className="space-y-3 flex-1">
                {opts.diy.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm">
                    <Check size={16} className="text-primary shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button variant="outline" className="w-full mt-8" asChild>
                <a href="/signup?plan=pro">{opts.diy.cta}</a>
              </Button>
            </CardContent>
          </Card>

          {/* Done for you */}
          <Card className="border-primary relative">
            <CardContent className="p-8 flex flex-col h-full">
              <Badge variant="secondary" className="self-start mb-4">
                <Zap size={12} className="mr-1" />
                48h
              </Badge>
              <h3 className="text-xl font-bold mb-2">{opts.service.title}</h3>
              <p className="text-sm text-muted-foreground mb-6">{opts.service.desc}</p>
              <ul className="space-y-3 flex-1">
                {opts.service.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm">
                    <Check size={16} className="text-primary shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button className="w-full mt-8" asChild>
                <a href="mailto:hello@bedly.io?subject=Done-for-you%20listing%20service">{opts.service.cta}</a>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Service pricing table */}
        <div className="mt-12">
          <h3 className="text-lg font-bold mb-4">{opts.servicePricing.title}</h3>
          <Table>
            <TableBody>
              {opts.servicePricing.plans.map((row, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{row.plan}</TableCell>
                  <TableCell className="font-bold text-primary">{row.price}</TableCell>
                  <TableCell className="text-muted-foreground">{row.included}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </section>
  );
}

/* ─── FEATURE ICONS ─── */
const FEATURE_ICONS: React.ReactNode[] = [
  <Sparkles key="listing" size={20} className="text-primary" />,
  <MessageCircle key="concierge" size={20} className="text-primary" />,
  <CalendarSync key="calendar" size={20} className="text-primary" />,
  <Globe key="guide" size={20} className="text-primary" />,
  <Check key="dashboard" size={20} className="text-primary" />,
  <ShieldCheck key="tasks" size={20} className="text-primary" />,
];

/* ─── MAIN COMPONENT ─── */
export function GetListedContent({ locale }: { locale: Locale }) {
  const t = translations[locale];
  const [currency] = useState<Currency>(() => getCurrency());

  return (
    <>
      <MarketingNav locale={locale} />
      <main className="min-h-screen bg-background">
        {/* Hero */}
        <FeatureHero
          badge={t.hero.badge}
          title={t.hero.title}
          subtitle={t.hero.subtitle}
          image="/images/host-managing.jpg"
          imageAlt="Property owner managing listings on phone"
        >
          <Button size="lg" asChild>
            <a href="/signup">{t.hero.cta}</a>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <a href="#calculator">{t.hero.secondary} <ArrowRight size={16} /></a>
          </Button>
        </FeatureHero>

        {/* Calculator */}
        <SavingsCalculator t={t.calculator} currency={currency} />

        {/* How it works */}
        <FeatureSteps
          badge={t.howItWorks.badge}
          title={t.howItWorks.title}
          steps={t.howItWorks.steps.map((s, i) => ({
            icon: STEP_ICONS[i],
            title: s.title,
            desc: s.desc,
          }))}
        />

        {/* Comparison: Agency vs Bedly */}
        <FeatureComparison
          badge={t.comparison.badge}
          title={t.comparison.title}
          before={t.comparison.before}
          after={t.comparison.after}
          className="bg-muted/50"
        />

        {/* Two options */}
        <OptionsSection
          t={{ ...t.options, servicePricing: t.servicePricing }}
          currency={currency}
        />

        {/* What Bedly replaces */}
        {/* What Bedly does for you */}
        <FeatureGrid
          badge={t.features.badge}
          title={t.features.title}
          items={t.features.items.map((item, i) => ({
            icon: FEATURE_ICONS[i],
            title: item.title,
            desc: item.desc,
          }))}
        />

        {/* FAQ */}
        <MarketingFaq items={t.faq} dark />
      </main>
      <MarketingFooter locale={locale} />
    </>
  );
}
