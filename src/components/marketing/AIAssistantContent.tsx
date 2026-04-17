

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
      subtitle: "The first hospitality assistant that reads your data, answers your questions, and helps you run your property — all through a simple conversation.",
      cta: "Start free",
      demo: "Try the demo",
      imgAlt: "AI Manager Assistant chat interface on a mobile device",
    },
    features: {
      badge: "What it can do",
      title: "Your property data, one question away",
      items: [
        { title: "Ask anything", desc: "\"Who's checking in tomorrow?\" \"How's this month going?\" \"Any overdue tasks?\" — get instant answers from your real data." },
        { title: "Multilingual natively", desc: "Write in Italian, get answers in Italian. Switch to German mid-conversation. The assistant speaks your language, always." },
        { title: "Your data, live", desc: "Every answer comes from your actual bookings, guests, rooms, and settings. No guessing, no hallucination — only real numbers." },
        { title: "Works everywhere", desc: "Desktop: side panel while you work. Mobile: full-screen chat, one tap away. Manage from the kitchen, the car, or the beach." },
      ],
    },
    howItWorks: {
      badge: "Zero setup",
      title: "Ready from day one, no configuration needed",
      steps: [
        { title: "Tap the sparkle button", desc: "A floating button lives in the corner of your dashboard. Tap it to open the assistant — no setup, no configuration." },
        { title: "Ask in your language", desc: "Type your question naturally. \"Chi arriva oggi?\", \"Revenue this week?\", \"Gibt es offene Aufgaben?\" — the assistant understands." },
        { title: "Get real answers instantly", desc: "The assistant queries your live data — bookings, guests, stats, tasks, reviews — and replies in seconds." },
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
        { title: "The busy host.", desc: "You're making breakfast, welcoming guests, fixing the AC. You don't have time for 5 screens. Just ask." },
        { title: "The non-tech owner.", desc: "Running a guesthouse for 20 years. Software isn't your thing. The assistant feels like talking to a colleague." },
        { title: "The mobile manager.", desc: "Never at a desk. You manage from your phone — at the market, in the car, on the terrace." },
        { title: "No learning curve.", desc: "If you can text, you can use it. No training, no manual, no tutorials." },
      ],
      imgAlt: "Property manager using AI assistant on mobile phone",
    },
    roadmap: {
      badge: "Coming soon",
      title: "This is just Phase 1",
      items: [
        { title: "Phase 2 — Actions", desc: "\"Confirm Sophie's booking\" / \"Change check-in to 2 PM\" / \"Create a task for Elena\" — execute actions through conversation." },
        { title: "Phase 3 — Voice", desc: "Speak instead of type. Manage your property hands-free while cooking, cleaning, or driving." },
      ],
    },
    cta: {
      title: "Stop clicking. Start asking.",
      subtitle: "The AI assistant that knows your property as well as you do.",
      cta: "Start free trial",
      secondary: "See pricing",
    },
    faq: [
      { q: "Where does the assistant get its data?", a: "It queries your actual Supabase database in real time — bookings, guests, rooms, tasks, reviews, settings. Every answer is based on your real data, never guessed." },
      { q: "Can it modify my settings or bookings?", a: "Not yet. Phase 1 is read-only — the assistant can answer questions but won't change anything. Phase 2 (with write capabilities and confirmation prompts) is coming soon." },
      { q: "Which languages does it support?", a: "It responds in whatever language you write in. English, Italian, German, French, and 100+ other languages supported by the AI model." },
      { q: "Is there a message limit?", a: "Free plan: 5 messages/day. Pro and Business: unlimited. The assistant is rate-limited to 60 requests/hour to prevent abuse." },
      { q: "Is my data safe?", a: "Yes. The AI processes your query and discards it — no data is stored by the AI provider. All communication is authenticated and encrypted. Your data never leaves the EU." },
      { q: "Does it work on mobile?", a: "Yes. On mobile, the assistant opens as a full-screen chat. On desktop, it's a side panel. Both are optimized for their platform." },
    ],
  },
  it: {
    hero: {
      badge: "AI-Powered",
      title: "Gestisci il tuo B&B chiedendo, non cliccando",
      subtitle: "Il primo assistente per l'ospitalità che legge i tuoi dati, risponde alle tue domande e ti aiuta a gestire la struttura — tutto tramite una semplice conversazione.",
      cta: "Inizia gratis",
      demo: "Prova la demo",
      imgAlt: "Interfaccia chat dell'Assistente AI su dispositivo mobile",
    },
    features: {
      badge: "Cosa sa fare",
      title: "I dati della tua struttura, a una domanda di distanza",
      items: [
        { title: "Chiedi qualsiasi cosa", desc: "\"Chi arriva domani?\" \"Come va questo mese?\" \"Ci sono task scadute?\" — risposte istantanee dai tuoi dati reali." },
        { title: "Multilingue nativo", desc: "Scrivi in italiano, risposte in italiano. Passa al tedesco a metà conversazione. L'assistente parla la tua lingua, sempre." },
        { title: "I tuoi dati, in tempo reale", desc: "Ogni risposta proviene dalle tue prenotazioni, ospiti, camere e impostazioni reali. Nessuna supposizione — solo numeri veri." },
        { title: "Funziona ovunque", desc: "Desktop: pannello laterale mentre lavori. Mobile: chat a schermo intero, a un tap. Gestisci dalla cucina, dall'auto o dalla spiaggia." },
      ],
    },
    howItWorks: {
      badge: "Zero configurazione",
      title: "Pronto dal primo giorno, nessuna configurazione",
      steps: [
        { title: "Tocca il pulsante sparkle", desc: "Un pulsante flottante vive nell'angolo della tua dashboard. Toccalo per aprire l'assistente — nessun setup." },
        { title: "Chiedi nella tua lingua", desc: "Scrivi la tua domanda in modo naturale. \"Chi arriva oggi?\", \"Revenue questa settimana?\", \"Task in sospeso?\" — l'assistente capisce." },
        { title: "Ricevi risposte reali istantaneamente", desc: "L'assistente interroga i tuoi dati live — prenotazioni, ospiti, statistiche, task, recensioni — e risponde in secondi." },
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
        { title: "L'host impegnato.", desc: "Stai preparando la colazione, accogliendo ospiti, riparando il condizionatore. Non hai tempo per 5 schermate. Chiedi e basta." },
        { title: "Il proprietario non-tech.", desc: "Gestisci la tua struttura da 20 anni. Il software non è il tuo forte. L'assistente è come parlare con un collega." },
        { title: "Il manager mobile.", desc: "Mai alla scrivania. Gestisci dal telefono — al mercato, in auto, in terrazza." },
        { title: "Nessuna curva di apprendimento.", desc: "Se sai mandare un messaggio, sai usarlo. Nessun training, nessun manuale." },
      ],
      imgAlt: "Gestore che usa l'assistente AI sul cellulare",
    },
    roadmap: {
      badge: "In arrivo",
      title: "Questa è solo la Fase 1",
      items: [
        { title: "Fase 2 — Azioni", desc: "\"Conferma la prenotazione di Sophie\" / \"Cambia il check-in alle 14\" / \"Crea un task per Elena\" — esegui azioni tramite conversazione." },
        { title: "Fase 3 — Voce", desc: "Parla invece di scrivere. Gestisci la tua struttura a mani libere mentre cucini, pulisci o guidi." },
      ],
    },
    cta: {
      title: "Smetti di cliccare. Inizia a chiedere.",
      subtitle: "L'assistente AI che conosce la tua struttura come te.",
      cta: "Inizia la prova gratuita",
      secondary: "Vedi i prezzi",
    },
    faq: [
      { q: "Da dove prende i dati l'assistente?", a: "Interroga il tuo database in tempo reale — prenotazioni, ospiti, camere, task, recensioni, impostazioni. Ogni risposta è basata sui tuoi dati reali, mai inventata." },
      { q: "Può modificare le impostazioni o le prenotazioni?", a: "Non ancora. La Fase 1 è solo lettura — l'assistente risponde alle domande ma non modifica nulla. La Fase 2 (con azioni e conferma) è in arrivo." },
      { q: "Quali lingue supporta?", a: "Risponde nella lingua in cui scrivi. Italiano, inglese, tedesco, francese e oltre 100 altre lingue supportate dal modello AI." },
      { q: "C'è un limite di messaggi?", a: "Piano Free: 5 messaggi/giorno. Pro e Business: illimitato. L'assistente è limitato a 60 richieste/ora." },
      { q: "I miei dati sono al sicuro?", a: "Sì. L'AI elabora la richiesta e la scarta — nessun dato viene conservato dal provider AI. Tutta la comunicazione è autenticata e crittografata. I tuoi dati restano in UE." },
      { q: "Funziona su mobile?", a: "Sì. Su mobile l'assistente si apre come chat a schermo intero. Su desktop è un pannello laterale. Entrambi ottimizzati." },
    ],
  },
  de: {
    hero: {
      badge: "KI-gestützt",
      title: "Verwalten Sie Ihr B&B durch Fragen, nicht durch Klicken",
      subtitle: "Der erste Hospitality-Assistent, der Ihre Daten liest, Ihre Fragen beantwortet und Ihnen hilft, Ihre Unterkunft zu führen — alles durch ein einfaches Gespräch.",
      cta: "Kostenlos starten",
      demo: "Demo testen",
      imgAlt: "KI-Manager-Assistent Chat-Oberfläche auf einem Mobilgerät",
    },
    features: {
      badge: "Was er kann",
      title: "Ihre Unterkunftsdaten, nur eine Frage entfernt",
      items: [
        { title: "Fragen Sie alles", desc: "\"Wer kommt morgen an?\" \"Wie läuft dieser Monat?\" \"Offene Aufgaben?\" — sofortige Antworten aus Ihren echten Daten." },
        { title: "Nativ mehrsprachig", desc: "Schreiben Sie auf Deutsch, erhalten Sie Antworten auf Deutsch. Wechseln Sie mitten im Gespräch die Sprache." },
        { title: "Ihre Daten, live", desc: "Jede Antwort stammt aus Ihren tatsächlichen Buchungen, Gästen, Zimmern und Einstellungen. Keine Vermutungen — nur echte Zahlen." },
        { title: "Funktioniert überall", desc: "Desktop: Seitenpanel während Sie arbeiten. Mobil: Vollbild-Chat, einen Tipp entfernt." },
      ],
    },
    howItWorks: {
      badge: "Keine Einrichtung",
      title: "Vom ersten Tag an bereit, keine Konfiguration",
      steps: [
        { title: "Tippen Sie auf den Sparkle-Button", desc: "Ein schwebender Button lebt in der Ecke Ihres Dashboards. Tippen Sie darauf — kein Setup nötig." },
        { title: "Fragen Sie in Ihrer Sprache", desc: "Schreiben Sie Ihre Frage natürlich. \"Wer kommt heute?\", \"Umsatz diese Woche?\", \"Offene Tasks?\" — der Assistent versteht." },
        { title: "Erhalten Sie sofort echte Antworten", desc: "Der Assistent fragt Ihre Live-Daten ab — Buchungen, Gäste, Statistiken, Aufgaben, Bewertungen — und antwortet in Sekunden." },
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
        { title: "Der beschäftigte Gastgeber.", desc: "Frühstück machen, Gäste begrüßen, Klimaanlage reparieren. Keine Zeit für 5 Bildschirme. Einfach fragen." },
        { title: "Der Nicht-Tech-Besitzer.", desc: "20 Jahre Erfahrung. Software ist nicht Ihr Ding. Der Assistent fühlt sich an wie ein Gespräch mit einem Kollegen." },
        { title: "Der Mobile-Manager.", desc: "Nie am Schreibtisch. Sie verwalten vom Handy — auf dem Markt, im Auto, auf der Terrasse." },
        { title: "Keine Lernkurve.", desc: "Wenn Sie texten können, können Sie es nutzen. Kein Training, kein Handbuch." },
      ],
      imgAlt: "Unterkunftsverwalter nutzt KI-Assistent auf dem Handy",
    },
    roadmap: {
      badge: "Demnächst",
      title: "Das ist erst Phase 1",
      items: [
        { title: "Phase 2 — Aktionen", desc: "\"Bestätige Sophies Buchung\" / \"Ändere den Check-in auf 14 Uhr\" / \"Erstelle eine Aufgabe für Elena\" — Aktionen per Gespräch." },
        { title: "Phase 3 — Sprache", desc: "Sprechen statt tippen. Verwalten Sie Ihre Unterkunft freihändig beim Kochen, Putzen oder Fahren." },
      ],
    },
    cta: {
      title: "Hören Sie auf zu klicken. Fangen Sie an zu fragen.",
      subtitle: "Der KI-Assistent, der Ihre Unterkunft so gut kennt wie Sie.",
      cta: "Kostenlos testen",
      secondary: "Preise ansehen",
    },
    faq: [
      { q: "Woher bezieht der Assistent seine Daten?", a: "Er fragt Ihre Datenbank in Echtzeit ab — Buchungen, Gäste, Zimmer, Aufgaben, Bewertungen, Einstellungen. Jede Antwort basiert auf Ihren echten Daten." },
      { q: "Kann er Einstellungen oder Buchungen ändern?", a: "Noch nicht. Phase 1 ist nur Lesen. Phase 2 (mit Aktionen und Bestätigung) kommt bald." },
      { q: "Welche Sprachen werden unterstützt?", a: "Er antwortet in der Sprache, in der Sie schreiben. Deutsch, Englisch, Italienisch, Französisch und über 100 weitere Sprachen." },
      { q: "Gibt es ein Nachrichtenlimit?", a: "Free-Plan: 5 Nachrichten/Tag. Pro und Business: unbegrenzt. Limit: 60 Anfragen/Stunde." },
      { q: "Sind meine Daten sicher?", a: "Ja. Die KI verarbeitet die Anfrage und verwirft sie. Keine Daten werden beim KI-Anbieter gespeichert. Alle Daten bleiben in der EU." },
      { q: "Funktioniert es auf dem Handy?", a: "Ja. Auf dem Handy öffnet sich der Assistent als Vollbild-Chat. Auf dem Desktop als Seitenpanel." },
    ],
  },
  fr: {
    hero: {
      badge: "Propulsé par l'IA",
      title: "Gérez votre B&B en demandant, pas en cliquant",
      subtitle: "Le premier assistant hôtelier qui lit vos données, répond à vos questions et vous aide à gérer votre établissement — le tout par une simple conversation.",
      cta: "Commencer gratuitement",
      demo: "Essayer la démo",
      imgAlt: "Interface chat de l'Assistant IA Manager sur mobile",
    },
    features: {
      badge: "Ce qu'il sait faire",
      title: "Les données de votre établissement, à une question près",
      items: [
        { title: "Demandez tout", desc: "\"Qui arrive demain ?\" \"Comment va ce mois ?\" \"Des tâches en retard ?\" — réponses instantanées depuis vos données réelles." },
        { title: "Multilingue natif", desc: "Écrivez en français, obtenez des réponses en français. Changez de langue en cours de conversation." },
        { title: "Vos données, en direct", desc: "Chaque réponse provient de vos réservations, clients, chambres et paramètres réels. Aucune supposition — que des vrais chiffres." },
        { title: "Fonctionne partout", desc: "Desktop : panneau latéral. Mobile : chat plein écran, à un tap. Gérez depuis la cuisine, la voiture ou la terrasse." },
      ],
    },
    howItWorks: {
      badge: "Zéro configuration",
      title: "Prêt dès le premier jour, aucune configuration",
      steps: [
        { title: "Appuyez sur le bouton sparkle", desc: "Un bouton flottant dans le coin de votre tableau de bord. Appuyez — pas de configuration nécessaire." },
        { title: "Demandez dans votre langue", desc: "Tapez votre question naturellement. \"Qui arrive aujourd'hui ?\", \"Chiffre d'affaires cette semaine ?\" — l'assistant comprend." },
        { title: "Obtenez des réponses réelles instantanément", desc: "L'assistant interroge vos données en direct — réservations, clients, statistiques, tâches, avis — et répond en secondes." },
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
        { title: "L'hôte occupé.", desc: "Petit-déjeuner, accueil des clients, réparation de la clim. Pas le temps pour 5 écrans. Demandez, c'est tout." },
        { title: "Le propriétaire non-tech.", desc: "20 ans d'expérience. Le logiciel n'est pas votre fort. L'assistant, c'est comme parler à un collègue." },
        { title: "Le manager mobile.", desc: "Jamais au bureau. Vous gérez depuis le téléphone — au marché, en voiture, sur la terrasse." },
        { title: "Aucune courbe d'apprentissage.", desc: "Si vous savez envoyer un message, vous savez l'utiliser." },
      ],
      imgAlt: "Gestionnaire utilisant l'assistant IA sur mobile",
    },
    roadmap: {
      badge: "Bientôt",
      title: "Ce n'est que la Phase 1",
      items: [
        { title: "Phase 2 — Actions", desc: "\"Confirme la réservation de Sophie\" / \"Change le check-in à 14h\" / \"Crée une tâche pour Elena\" — actions par conversation." },
        { title: "Phase 3 — Voix", desc: "Parlez au lieu de taper. Gérez votre établissement mains libres." },
      ],
    },
    cta: {
      title: "Arrêtez de cliquer. Commencez à demander.",
      subtitle: "L'assistant IA qui connaît votre établissement aussi bien que vous.",
      cta: "Essai gratuit",
      secondary: "Voir les tarifs",
    },
    faq: [
      { q: "D'où l'assistant tire-t-il ses données ?", a: "Il interroge votre base de données en temps réel — réservations, clients, chambres, tâches, avis, paramètres. Chaque réponse est basée sur vos données réelles." },
      { q: "Peut-il modifier mes paramètres ou réservations ?", a: "Pas encore. La Phase 1 est en lecture seule. La Phase 2 (avec actions et confirmation) arrive bientôt." },
      { q: "Quelles langues sont supportées ?", a: "Il répond dans la langue dans laquelle vous écrivez. Français, anglais, italien, allemand et plus de 100 autres langues." },
      { q: "Y a-t-il une limite de messages ?", a: "Plan Free : 5 messages/jour. Pro et Business : illimité. Limite : 60 requêtes/heure." },
      { q: "Mes données sont-elles en sécurité ?", a: "Oui. L'IA traite la requête et la supprime. Aucune donnée stockée chez le fournisseur IA. Toutes les données restent dans l'UE." },
      { q: "Ça fonctionne sur mobile ?", a: "Oui. Sur mobile, l'assistant s'ouvre en chat plein écran. Sur desktop, en panneau latéral." },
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
