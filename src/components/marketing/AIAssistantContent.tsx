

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
  Sparkles,
  Globe,
  Database,
  Smartphone,
  MessageCircle,
  BarChart3,
  Settings,
  ClipboardList,
  Star,
  Mic,
  Zap,
  ShieldCheck,
  Send,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; demo: string; imgAlt: string };
  features: { badge: string; title: string; items: { title: string; desc: string }[] };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  examples: { badge: string; title: string; subtitle: string; categories: { category: string; questions: string[] }[] };
  stats: { badge: string; title: string; items: { value: string; label: string }[] };
  builtFor: { badge: string; title: string; subtitle: string; items: { title: string; desc: string }[]; imgAlt: string };
  roadmap: { badge: string; title: string; items: { title: string; desc: string }[] };
  cta: { title: string; subtitle: string; cta: string; secondary: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "AI-Powered",
      title: "Manage your B&B by asking, not clicking",
      subtitle: "Ask a question, get real answers from your bookings, guests, and stats instantly.",
      cta: "Start free",
      demo: "Try the demo",
      imgAlt: "AI Manager Assistant chat interface on a mobile device",
    },
    features: {
      badge: "What it can do",
      title: "Your property data, one question away",
      items: [
        { title: "Ask anything", desc: "Get instant answers from your real bookings, guests, and tasks." },
        { title: "Multilingual natively", desc: "Write in any language, get answers in that language." },
        { title: "Your data, live", desc: "Every answer comes from real data. No guessing." },
        { title: "Works everywhere", desc: "Side panel on desktop, full-screen chat on mobile." },
      ],
    },
    howItWorks: {
      badge: "Zero setup",
      title: "Ready from day one, no configuration needed",
      steps: [
        { title: "Tap the sparkle button", desc: "One tap opens the assistant. No setup needed." },
        { title: "Ask in your language", desc: "Type naturally in any language. The assistant understands." },
        { title: "Get real answers instantly", desc: "Queries your live data and replies in seconds." },
      ],
    },
    examples: {
      badge: "Examples",
      title: "Everything you can ask",
      subtitle: "The assistant has access to all your property data. Here's what you can ask:",
      categories: [
        { category: "Bookings", questions: ["Who's checking in today?", "Is the Olive Suite free next weekend?", "How many bookings this month?"] },
        { category: "Stats", questions: ["How's this month going?", "What's my occupancy rate?", "Revenue this week?"] },
        { category: "Tasks", questions: ["Any overdue tasks?", "What's pending for today?", "Show me Elena's tasks"] },
        { category: "Reviews", questions: ["Any new reviews?", "What's my average rating?", "Reviews without a response?"] },
        { category: "Settings", questions: ["What's the Wi-Fi password?", "What time is check-out?", "What are my house rules?"] },
        { category: "Messages", questions: ["Any unread messages?", "Who messaged me today?"] },
      ],
    },
    stats: {
      badge: "By the numbers",
      title: "Built for speed and simplicity",
      items: [
        { value: "8", label: "Live data sources" },
        { value: "< 3s", label: "Response time" },
        { value: "100+", label: "Languages supported" },
        { value: "0", label: "Setup required" },
      ],
    },
    builtFor: {
      badge: "Built for real hosts",
      title: "Less screens, more hospitality",
      subtitle: "Stop navigating through menus. Start having a conversation with your data.",
      items: [
        { title: "The busy host.", desc: "No time for 5 screens. Just ask." },
        { title: "The non-tech owner.", desc: "Feels like talking to a colleague." },
        { title: "The mobile manager.", desc: "Manage from your phone, anywhere." },
        { title: "No learning curve.", desc: "If you can text, you can use it." },
      ],
      imgAlt: "Property manager using AI assistant on mobile phone",
    },
    roadmap: {
      badge: "Coming soon",
      title: "This is just Phase 1",
      items: [
        { title: "Phase 2 — Actions", desc: "Execute bookings, tasks, and changes through conversation." },
        { title: "Phase 3 — Voice", desc: "Manage your property hands-free by speaking." },
      ],
    },
    cta: {
      title: "Stop clicking. Start asking.",
      subtitle: "The AI assistant that knows your property as well as you do.",
      cta: "Start free trial",
      secondary: "See pricing",
    },
    faq: [
      { q: "Where does the assistant get its data?", a: "It queries your database in real time. Every answer is based on real data, never guessed." },
      { q: "Can it modify my settings or bookings?", a: "Not yet. Phase 1 is read-only. Phase 2 with write actions is coming soon." },
      { q: "Which languages does it support?", a: "It responds in whatever language you write in. 100+ languages supported." },
      { q: "Is there a message limit?", a: "Free: 5/day. Pro and Business: unlimited." },
      { q: "Is my data safe?", a: "Yes. The AI discards your query after processing. All data stays in the EU." },
      { q: "Does it work on mobile?", a: "Yes. Full-screen chat on mobile, side panel on desktop." },
    ],
  },
  it: {
    hero: {
      badge: "AI-Powered",
      title: "Gestisci il tuo B&B chiedendo, non cliccando",
      subtitle: "Fai una domanda, ottieni risposte reali da prenotazioni, ospiti e statistiche.",
      cta: "Inizia gratis",
      demo: "Prova la demo",
      imgAlt: "Interfaccia chat dell'Assistente AI su dispositivo mobile",
    },
    features: {
      badge: "Cosa sa fare",
      title: "I dati della tua struttura, a una domanda di distanza",
      items: [
        { title: "Chiedi qualsiasi cosa", desc: "Risposte istantanee da prenotazioni, ospiti e attivit\u00e0." },
        { title: "Multilingue nativo", desc: "Scrivi in qualsiasi lingua, risposte nella stessa lingua." },
        { title: "I tuoi dati, in tempo reale", desc: "Ogni risposta proviene da dati reali. Nessuna supposizione." },
        { title: "Funziona ovunque", desc: "Pannello laterale su desktop, chat a schermo intero su mobile." },
      ],
    },
    howItWorks: {
      badge: "Zero configurazione",
      title: "Pronto dal primo giorno, nessuna configurazione",
      steps: [
        { title: "Tocca il pulsante sparkle", desc: "Un tap apre l'assistente. Nessun setup." },
        { title: "Chiedi nella tua lingua", desc: "Scrivi naturalmente in qualsiasi lingua. L'assistente capisce." },
        { title: "Ricevi risposte reali istantaneamente", desc: "Interroga i tuoi dati live e risponde in secondi." },
      ],
    },
    examples: {
      badge: "Esempi",
      title: "Tutto quello che puoi chiedere",
      subtitle: "L'assistente ha accesso a tutti i dati della tua struttura. Ecco cosa puoi chiedere:",
      categories: [
        { category: "Prenotazioni", questions: ["Chi arriva oggi?", "La Suite Olivo è libera il prossimo weekend?", "Quante prenotazioni questo mese?"] },
        { category: "Statistiche", questions: ["Come va questo mese?", "Qual è il tasso di occupazione?", "Revenue di questa settimana?"] },
        { category: "Attività", questions: ["Ci sono task scadute?", "Cosa c'è in sospeso per oggi?", "Mostrami i task di Elena"] },
        { category: "Recensioni", questions: ["Nuove recensioni?", "Qual è la media voti?", "Recensioni senza risposta?"] },
        { category: "Impostazioni", questions: ["Qual è la password Wi-Fi?", "A che ora è il check-out?", "Quali sono le regole della casa?"] },
        { category: "Messaggi", questions: ["Messaggi non letti?", "Chi mi ha scritto oggi?"] },
      ],
    },
    stats: {
      badge: "I numeri",
      title: "Pensato per velocit\u00e0 e semplicit\u00e0",
      items: [
        { value: "8", label: "Fonti dati live" },
        { value: "< 3s", label: "Tempo di risposta" },
        { value: "100+", label: "Lingue supportate" },
        { value: "0", label: "Configurazione necessaria" },
      ],
    },
    builtFor: {
      badge: "Pensato per i veri host",
      title: "Meno schermate, più ospitalità",
      subtitle: "Smetti di navigare tra i menu. Inizia a conversare con i tuoi dati.",
      items: [
        { title: "L'host impegnato.", desc: "Non hai tempo per 5 schermate. Chiedi e basta." },
        { title: "Il proprietario non-tech.", desc: "Come parlare con un collega." },
        { title: "Il manager mobile.", desc: "Gestisci dal telefono, ovunque." },
        { title: "Nessuna curva di apprendimento.", desc: "Se sai mandare un messaggio, sai usarlo." },
      ],
      imgAlt: "Gestore che usa l'assistente AI sul cellulare",
    },
    roadmap: {
      badge: "In arrivo",
      title: "Questa è solo la Fase 1",
      items: [
        { title: "Fase 2 — Azioni", desc: "Esegui prenotazioni, attivit\u00e0 e modifiche tramite conversazione." },
        { title: "Fase 3 — Voce", desc: "Gestisci la tua struttura a mani libere parlando." },
      ],
    },
    cta: {
      title: "Smetti di cliccare. Inizia a chiedere.",
      subtitle: "L'assistente AI che conosce la tua struttura come te.",
      cta: "Inizia la prova gratuita",
      secondary: "Vedi i prezzi",
    },
    faq: [
      { q: "Da dove prende i dati l'assistente?", a: "Interroga il tuo database in tempo reale. Ogni risposta \u00e8 basata su dati reali." },
      { q: "Pu\u00f2 modificare le impostazioni o le prenotazioni?", a: "Non ancora. La Fase 1 \u00e8 solo lettura. La Fase 2 con azioni \u00e8 in arrivo." },
      { q: "Quali lingue supporta?", a: "Risponde nella lingua in cui scrivi. 100+ lingue supportate." },
      { q: "C'\u00e8 un limite di messaggi?", a: "Free: 5/giorno. Pro e Business: illimitato." },
      { q: "I miei dati sono al sicuro?", a: "S\u00ec. L'AI scarta la richiesta dopo l'elaborazione. I dati restano in UE." },
      { q: "Funziona su mobile?", a: "S\u00ec. Chat a schermo intero su mobile, pannello laterale su desktop." },
    ],
  },
  de: {
    hero: {
      badge: "KI-gestützt",
      title: "Verwalten Sie Ihr B&B durch Fragen, nicht durch Klicken",
      subtitle: "Stellen Sie eine Frage, erhalten Sie sofort echte Antworten aus Buchungen, G\u00e4sten und Statistiken.",
      cta: "Kostenlos starten",
      demo: "Demo testen",
      imgAlt: "KI-Manager-Assistent Chat-Oberfläche auf einem Mobilgerät",
    },
    features: {
      badge: "Was er kann",
      title: "Ihre Unterkunftsdaten, nur eine Frage entfernt",
      items: [
        { title: "Fragen Sie alles", desc: "Sofortige Antworten aus Buchungen, G\u00e4sten und Aufgaben." },
        { title: "Nativ mehrsprachig", desc: "Schreiben Sie in jeder Sprache, Antworten in derselben." },
        { title: "Ihre Daten, live", desc: "Jede Antwort basiert auf echten Daten. Keine Vermutungen." },
        { title: "Funktioniert \u00fcberall", desc: "Seitenpanel auf Desktop, Vollbild-Chat auf Mobil." },
      ],
    },
    howItWorks: {
      badge: "Keine Einrichtung",
      title: "Vom ersten Tag an bereit, keine Konfiguration",
      steps: [
        { title: "Tippen Sie auf den Sparkle-Button", desc: "Ein Tipp \u00f6ffnet den Assistenten. Kein Setup n\u00f6tig." },
        { title: "Fragen Sie in Ihrer Sprache", desc: "Schreiben Sie nat\u00fcrlich in jeder Sprache. Der Assistent versteht." },
        { title: "Erhalten Sie sofort echte Antworten", desc: "Fragt Ihre Live-Daten ab und antwortet in Sekunden." },
      ],
    },
    examples: {
      badge: "Beispiele",
      title: "Alles, was Sie fragen können",
      subtitle: "Der Assistent hat Zugriff auf alle Ihre Unterkunftsdaten.",
      categories: [
        { category: "Buchungen", questions: ["Wer kommt heute an?", "Ist die Olive Suite nächstes Wochenende frei?", "Wie viele Buchungen diesen Monat?"] },
        { category: "Statistiken", questions: ["Wie läuft dieser Monat?", "Wie hoch ist die Auslastung?", "Umsatz diese Woche?"] },
        { category: "Aufgaben", questions: ["Überfällige Aufgaben?", "Was steht heute an?", "Zeig mir Elenas Aufgaben"] },
        { category: "Bewertungen", questions: ["Neue Bewertungen?", "Durchschnittliche Bewertung?", "Bewertungen ohne Antwort?"] },
        { category: "Einstellungen", questions: ["Wie ist das WLAN-Passwort?", "Wann ist Check-out?", "Was sind die Hausregeln?"] },
        { category: "Nachrichten", questions: ["Ungelesene Nachrichten?", "Wer hat mir heute geschrieben?"] },
      ],
    },
    stats: {
      badge: "Die Zahlen",
      title: "F\u00fcr Geschwindigkeit und Einfachheit gebaut",
      items: [
        { value: "8", label: "Live-Datenquellen" },
        { value: "< 3s", label: "Antwortzeit" },
        { value: "100+", label: "Unterst\u00fctzte Sprachen" },
        { value: "0", label: "Setup erforderlich" },
      ],
    },
    builtFor: {
      badge: "F\u00fcr echte Gastgeber",
      title: "Weniger Bildschirme, mehr Gastfreundschaft",
      subtitle: "Hören Sie auf, durch Menüs zu navigieren. Unterhalten Sie sich mit Ihren Daten.",
      items: [
        { title: "Der besch\u00e4ftigte Gastgeber.", desc: "Keine Zeit f\u00fcr 5 Bildschirme. Einfach fragen." },
        { title: "Der Nicht-Tech-Besitzer.", desc: "F\u00fchlt sich an wie ein Gespr\u00e4ch mit einem Kollegen." },
        { title: "Der Mobile-Manager.", desc: "Verwalten Sie vom Handy, \u00fcberall." },
        { title: "Keine Lernkurve.", desc: "Wenn Sie texten k\u00f6nnen, k\u00f6nnen Sie es nutzen." },
      ],
      imgAlt: "Unterkunftsverwalter nutzt KI-Assistent auf dem Handy",
    },
    roadmap: {
      badge: "Demnächst",
      title: "Das ist erst Phase 1",
      items: [
        { title: "Phase 2 — Aktionen", desc: "Buchungen, Aufgaben und \u00c4nderungen per Gespr\u00e4ch ausf\u00fchren." },
        { title: "Phase 3 — Sprache", desc: "Verwalten Sie Ihre Unterkunft freih\u00e4ndig per Sprache." },
      ],
    },
    cta: {
      title: "Hören Sie auf zu klicken. Fangen Sie an zu fragen.",
      subtitle: "Der KI-Assistent, der Ihre Unterkunft so gut kennt wie Sie.",
      cta: "Kostenlos testen",
      secondary: "Preise ansehen",
    },
    faq: [
      { q: "Woher bezieht der Assistent seine Daten?", a: "Er fragt Ihre Datenbank in Echtzeit ab. Jede Antwort basiert auf echten Daten." },
      { q: "Kann er Einstellungen oder Buchungen \u00e4ndern?", a: "Noch nicht. Phase 1 ist nur Lesen. Phase 2 mit Aktionen kommt bald." },
      { q: "Welche Sprachen werden unterst\u00fctzt?", a: "Er antwortet in Ihrer Sprache. 100+ Sprachen unterst\u00fctzt." },
      { q: "Gibt es ein Nachrichtenlimit?", a: "Free: 5/Tag. Pro und Business: unbegrenzt." },
      { q: "Sind meine Daten sicher?", a: "Ja. Die KI verwirft die Anfrage nach Verarbeitung. Alle Daten bleiben in der EU." },
      { q: "Funktioniert es auf dem Handy?", a: "Ja. Vollbild-Chat auf dem Handy, Seitenpanel auf dem Desktop." },
    ],
  },
  fr: {
    hero: {
      badge: "Propulsé par l'IA",
      title: "Gérez votre B&B en demandant, pas en cliquant",
      subtitle: "Posez une question, obtenez des r\u00e9ponses r\u00e9elles depuis vos r\u00e9servations, clients et statistiques.",
      cta: "Commencer gratuitement",
      demo: "Essayer la démo",
      imgAlt: "Interface chat de l'Assistant IA Manager sur mobile",
    },
    features: {
      badge: "Ce qu'il sait faire",
      title: "Les données de votre établissement, à une question près",
      items: [
        { title: "Demandez tout", desc: "R\u00e9ponses instantan\u00e9es depuis vos r\u00e9servations, clients et t\u00e2ches." },
        { title: "Multilingue natif", desc: "\u00c9crivez dans n'importe quelle langue, r\u00e9ponses dans la m\u00eame." },
        { title: "Vos donn\u00e9es, en direct", desc: "Chaque r\u00e9ponse provient de donn\u00e9es r\u00e9elles. Aucune supposition." },
        { title: "Fonctionne partout", desc: "Panneau lat\u00e9ral sur desktop, chat plein \u00e9cran sur mobile." },
      ],
    },
    howItWorks: {
      badge: "Zéro configuration",
      title: "Prêt dès le premier jour, aucune configuration",
      steps: [
        { title: "Appuyez sur le bouton sparkle", desc: "Un tap ouvre l'assistant. Aucune configuration." },
        { title: "Demandez dans votre langue", desc: "Tapez naturellement dans n'importe quelle langue. L'assistant comprend." },
        { title: "Obtenez des r\u00e9ponses r\u00e9elles instantan\u00e9ment", desc: "Interroge vos donn\u00e9es en direct et r\u00e9pond en secondes." },
      ],
    },
    examples: {
      badge: "Exemples",
      title: "Tout ce que vous pouvez demander",
      subtitle: "L'assistant a accès à toutes les données de votre établissement.",
      categories: [
        { category: "Réservations", questions: ["Qui arrive aujourd'hui ?", "La Suite Olive est-elle libre le week-end prochain ?", "Combien de réservations ce mois ?"] },
        { category: "Statistiques", questions: ["Comment va ce mois ?", "Quel est mon taux d'occupation ?", "Chiffre d'affaires cette semaine ?"] },
        { category: "Tâches", questions: ["Des tâches en retard ?", "Quoi de prévu aujourd'hui ?", "Montre-moi les tâches d'Elena"] },
        { category: "Avis", questions: ["Nouveaux avis ?", "Note moyenne ?", "Avis sans réponse ?"] },
        { category: "Paramètres", questions: ["Quel est le mot de passe Wi-Fi ?", "À quelle heure le check-out ?", "Quelles sont les règles de la maison ?"] },
        { category: "Messages", questions: ["Messages non lus ?", "Qui m'a \u00e9crit aujourd'hui ?"] },
      ],
    },
    stats: {
      badge: "Les chiffres",
      title: "Con\u00e7u pour la vitesse et la simplicit\u00e9",
      items: [
        { value: "8", label: "Sources de donn\u00e9es live" },
        { value: "< 3s", label: "Temps de r\u00e9ponse" },
        { value: "100+", label: "Langues support\u00e9es" },
        { value: "0", label: "Configuration n\u00e9cessaire" },
      ],
    },
    builtFor: {
      badge: "Con\u00e7u pour les vrais h\u00f4tes",
      title: "Moins d'écrans, plus d'hospitalité",
      subtitle: "Arrêtez de naviguer dans les menus. Commencez à converser avec vos données.",
      items: [
        { title: "L'h\u00f4te occup\u00e9.", desc: "Pas le temps pour 5 \u00e9crans. Demandez, c'est tout." },
        { title: "Le propri\u00e9taire non-tech.", desc: "Comme parler \u00e0 un coll\u00e8gue." },
        { title: "Le manager mobile.", desc: "G\u00e9rez depuis le t\u00e9l\u00e9phone, partout." },
        { title: "Aucune courbe d'apprentissage.", desc: "Si vous savez envoyer un message, vous savez l'utiliser." },
      ],
      imgAlt: "Gestionnaire utilisant l'assistant IA sur mobile",
    },
    roadmap: {
      badge: "Bientôt",
      title: "Ce n'est que la Phase 1",
      items: [
        { title: "Phase 2 — Actions", desc: "Ex\u00e9cutez r\u00e9servations, t\u00e2ches et modifications par conversation." },
        { title: "Phase 3 — Voix", desc: "G\u00e9rez votre \u00e9tablissement mains libres en parlant." },
      ],
    },
    cta: {
      title: "Arrêtez de cliquer. Commencez à demander.",
      subtitle: "L'assistant IA qui connaît votre établissement aussi bien que vous.",
      cta: "Essai gratuit",
      secondary: "Voir les tarifs",
    },
    faq: [
      { q: "D'o\u00f9 l'assistant tire-t-il ses donn\u00e9es ?", a: "Il interroge votre base de donn\u00e9es en temps r\u00e9el. Chaque r\u00e9ponse est bas\u00e9e sur vos donn\u00e9es r\u00e9elles." },
      { q: "Peut-il modifier mes param\u00e8tres ou r\u00e9servations ?", a: "Pas encore. Phase 1 est en lecture seule. Phase 2 avec actions arrive bient\u00f4t." },
      { q: "Quelles langues sont support\u00e9es ?", a: "Il r\u00e9pond dans votre langue. 100+ langues support\u00e9es." },
      { q: "Y a-t-il une limite de messages ?", a: "Free : 5/jour. Pro et Business : illimit\u00e9." },
      { q: "Mes donn\u00e9es sont-elles en s\u00e9curit\u00e9 ?", a: "Oui. L'IA supprime la requ\u00eate apr\u00e8s traitement. Toutes les donn\u00e9es restent dans l'UE." },
      { q: "\u00c7a fonctionne sur mobile ?", a: "Oui. Chat plein \u00e9cran sur mobile, panneau lat\u00e9ral sur desktop." },
    ],
  },
};

const featureIcons = [
  <Sparkles key="f1" size={20} className="text-primary" />,
  <Globe key="f2" size={20} className="text-primary" />,
  <Database key="f3" size={20} className="text-primary" />,
  <Smartphone key="f4" size={20} className="text-primary" />,
];
const stepIcons = [
  <MessageCircle key="s1" size={24} className="text-primary" />,
  <Globe key="s2" size={24} className="text-primary" />,
  <Zap key="s3" size={24} className="text-primary" />,
];
const builtForIcons = [
  <ClipboardList key="b1" size={18} />,
  <Settings key="b2" size={18} />,
  <Smartphone key="b3" size={18} />,
  <ShieldCheck key="b4" size={18} />,
];

// Icon map for example categories (all locale variants)
const exampleIcons: Record<string, React.ReactNode> = {
  "Bookings": <BarChart3 size={20} className="text-primary" />,
  "Prenotazioni": <BarChart3 size={20} className="text-primary" />,
  "Buchungen": <BarChart3 size={20} className="text-primary" />,
  "Réservations": <BarChart3 size={20} className="text-primary" />,
  "Stats": <BarChart3 size={20} className="text-primary" />,
  "Statistiche": <BarChart3 size={20} className="text-primary" />,
  "Statistiken": <BarChart3 size={20} className="text-primary" />,
  "Statistiques": <BarChart3 size={20} className="text-primary" />,
  "Tasks": <ClipboardList size={20} className="text-primary" />,
  "Attività": <ClipboardList size={20} className="text-primary" />,
  "Aufgaben": <ClipboardList size={20} className="text-primary" />,
  "Tâches": <ClipboardList size={20} className="text-primary" />,
  "Reviews": <Star size={20} className="text-primary" />,
  "Recensioni": <Star size={20} className="text-primary" />,
  "Bewertungen": <Star size={20} className="text-primary" />,
  "Avis": <Star size={20} className="text-primary" />,
  "Settings": <Settings size={20} className="text-primary" />,
  "Impostazioni": <Settings size={20} className="text-primary" />,
  "Einstellungen": <Settings size={20} className="text-primary" />,
  "Paramètres": <Settings size={20} className="text-primary" />,
  "Messages": <MessageCircle size={20} className="text-primary" />,
  "Messaggi": <MessageCircle size={20} className="text-primary" />,
  "Nachrichten": <MessageCircle size={20} className="text-primary" />,
};

export function AIAssistantContent({ locale }: { locale: Locale }) {
  const t = translations[locale] || translations.en;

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
      <BreadcrumbSchema items={[{ name: "Home", href: "/" }, { name: "Features", href: "/features" }, { name: "AI Assistant", href: "/features/ai-assistant" }]} />
      <FeatureSchema name="AI Assistant" description="Manage your B&B by asking." featureList="AI chat, Property management, Booking queries, Task creation" />
      <MarketingNav locale={locale} />

      {/* 1. Hero with PhoneMockup — transparent */}
      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        visual={
          <PhoneMockup>
            <div className="p-5 pt-10 space-y-3 bg-background h-full">
              <div className="flex items-center gap-2 pb-3 border-b border-border">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <Sparkles size={14} className="text-primary" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-foreground">Bedly Assistant</div>
                  <div className="text-[11px] text-muted-foreground">Online</div>
                </div>
              </div>
              <div className="space-y-2.5">
                <div className="flex justify-end">
                  <div className="bg-primary text-primary-foreground text-[11px] rounded-2xl rounded-br-md px-3 py-1.5 max-w-[78%]">
                    {locale === "it" ? "Chi arriva oggi?" : locale === "de" ? "Wer kommt heute?" : locale === "fr" ? "Qui arrive aujourd\u2019hui ?" : "Who\u2019s checking in today?"}
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="bg-muted text-foreground text-[11px] rounded-2xl rounded-bl-md px-3 py-1.5 max-w-[82%] leading-relaxed">
                    {locale === "it" ? "Oggi hai 2 check-in:" : locale === "de" ? "Heute 2 Check-ins:" : locale === "fr" ? "2 arriv\u00e9es aujourd\u2019hui :" : "You have 2 check-ins today:"}
                    <br /><strong>Sophie Martin</strong> \u2014 Rosemary Loft
                    <br /><strong>Hans Weber</strong> \u2014 Lavender Room
                  </div>
                </div>
                <div className="flex justify-end">
                  <div className="bg-primary text-primary-foreground text-[11px] rounded-2xl rounded-br-md px-3 py-1.5 max-w-[78%]">
                    {locale === "it" ? "Come va questo mese?" : locale === "de" ? "Wie l\u00e4uft dieser Monat?" : locale === "fr" ? "Comment va ce mois ?" : "How\u2019s this month going?"}
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="bg-muted text-foreground text-[11px] rounded-2xl rounded-bl-md px-3 py-1.5 max-w-[82%] leading-relaxed">
                    {locale === "it" ? "Aprile: \u20ac2.847 revenue, 78% occupazione, 12 prenotazioni." : locale === "de" ? "April: \u20ac2.847 Umsatz, 78% Auslastung, 12 Buchungen." : locale === "fr" ? "Avril : 2 847\u20ac CA, 78% occupation, 12 r\u00e9servations." : "April: \u20ac2,847 revenue, 78% occupancy, 12 bookings."}
                  </div>
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <div className="flex-1 bg-muted rounded-full px-3 py-1.5 text-[11px] text-muted-foreground">
                  {locale === "it" ? "Chiedi qualcosa..." : locale === "de" ? "Fragen Sie..." : locale === "fr" ? "Demandez..." : "Ask anything..."}
                </div>
                <div className="h-7 w-7 rounded-full bg-primary flex items-center justify-center">
                  <Send size={12} className="text-primary-foreground" />
                </div>
              </div>
            </div>
          </PhoneMockup>
        }
      >
        <Button size="lg" asChild>
          <a href="/api/demo/create">{t.hero.cta}</a>
        </Button>
      </FeatureHero>

      {/* 2. FeatureGrid — bg-muted/50 (built-in) */}
      <FeatureGrid
        badge={t.features.badge}
        title={t.features.title}
        columns={2}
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

      {/* 4. Examples — bg-muted/50 (using FeatureGrid) */}
      <FeatureGrid
        badge={t.examples.badge}
        title={t.examples.title}
        columns={3}
        items={t.examples.categories.map((cat) => ({
          icon: exampleIcons[cat.category] || <Settings size={20} className="text-primary" />,
          title: cat.category,
          desc: cat.questions.map((q) => `\u201c${q}\u201d`).join(" \u00b7 "),
        }))}
      />

      {/* 5. Stats — transparent */}
      <FeatureStats
        badge={t.stats.badge}
        title={t.stats.title}
        items={t.stats.items}
        bg="default"
      />

      {/* 6. Roadmap — bg-muted/50 (using FeatureGrid) */}
      <FeatureGrid
        badge={t.roadmap.badge}
        title={t.roadmap.title}
        columns={2}
        items={t.roadmap.items.map((item, i) => ({
          icon: i === 0 ? <Zap size={20} className="text-primary" /> : <Mic size={20} className="text-primary" />,
          title: item.title,
          desc: item.desc,
        }))}
      />

      {/* 7. BuiltFor — transparent (override built-in muted) */}
      <FeatureBuiltFor
        badge={t.builtFor.badge}
        title={t.builtFor.title}
        subtitle={t.builtFor.subtitle}
        image="/images/builtfor-host.jpg"
        imageAlt={t.builtFor.imgAlt}
        items={t.builtFor.items.map((item, i) => ({
          icon: builtForIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
      />

      {/* 9. CTA — transparent (dark card) */}
      {/* 10. CTA → FAQ → Footer (same order as reference pages) */}
      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.cta, href: "/api/demo/create" }}
      />

      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
