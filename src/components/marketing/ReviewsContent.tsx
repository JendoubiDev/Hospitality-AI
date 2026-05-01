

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
import { FeatureComparison } from "@/components/ui/feature-comparison";
import { FeatureStats } from "@/components/ui/feature-stats";
import { FeatureShowcase } from "@/components/ui/feature-showcase";
import { BrowserMockup, PhoneMockup } from "@/components/ui/device-mockup";
import {
  Mail,
  Star,
  Sparkles,
  LayoutDashboard,
  LogOut,
  MousePointerClick,
  ArrowUpRight,
  Rocket,
  Award,
  Eye,
  MessageSquareQuote,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; imgAlt: string };
  features: { badge: string; title: string; items: { title: string; desc: string }[] };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  comparison: { badge: string; title: string; before: { title: string; items: string[] }; after: { title: string; items: string[] } };
  aiResponse: { badge: string; title: string; subtitle: string; tones: { stars: number; tone: string; example: string }[] };
  stats: { badge: string; items: { value: string; label: string }[] };
  reviewPage: { title: string; subtitle: string; stars: string; comment: string; commentPlaceholder: string; submit: string; googlePrompt: string };
  builtFor: { badge: string; title: string; subtitle: string; items: { title: string; desc: string }[]; imgAlt: string };
  cta: { title: string; subtitle: string; cta: string; secondary: string };
  faq: { q: string; a: string }[];
  // Keep funnel for backwards compat but unused in render
  funnel: { badge: string; title: string; subtitle: string; low: string; lowDesc: string; high: string; highDesc: string; summary: string };
}> = {
  en: {
    hero: {
      badge: "Reputation Management",
      title: "More 5-star reviews, less effort",
      subtitle: "Auto-request reviews, redirect happy guests to Google, and respond with AI.",
      cta: "Start free",
      imgAlt: "Reviews dashboard showing 5-star ratings and AI response generator",
    },
    features: {
      badge: "What it does",
      title: "Your complete review engine",
      items: [
        { title: "Automatic review requests", desc: "After checkout, Bedly sends a review request. One tap to rate." },
        { title: "Smart Google redirect", desc: "4-5 stars get prompted to post on Google. Low ratings stay private." },
        { title: "AI-powered responses", desc: "Generate professional responses in the review's language in seconds." },
        { title: "Reviews dashboard", desc: "All reviews in one place. Filter by rating, status, or date." },
      ],
    },
    howItWorks: {
      badge: "Fully automatic",
      title: "From checkout to Google review in 3 steps",
      steps: [
        { title: "Guest checks out", desc: "Review request email sent automatically the next day." },
        { title: "Guest rates the stay", desc: "Tap 1-5 stars, optional comment. 30 seconds." },
        { title: "5 stars go to Google", desc: "4-5 star guests see a prompt to share on Google." },
      ],
    },
    funnel: {
      badge: "The review funnel",
      title: "You win both ways",
      subtitle: "Bad reviews become private improvement signals. Good reviews become public social proof.",
      low: "1-3 stars",
      lowDesc: "Private feedback sent to you. You improve without public damage.",
      high: "4-5 stars",
      highDesc: "Google redirect prompt. Your online reputation grows automatically.",
      summary: "Every checkout feeds your review funnel. No guest falls through the cracks.",
    },
    comparison: {
      badge: "Why Bedly?",
      title: "You win both ways",
      before: { title: "Without Bedly", items: ["No automatic review requests", "Negative reviews go straight to Google", "Reviews left unanswered for weeks", "Zero private feedback to improve from"] },
      after: { title: "With Bedly", items: ["Automatic email the day after checkout", "1-3 stars \u2192 private feedback only you see", "4-5 stars \u2192 auto-redirect to Google", "AI generates responses in 30 seconds"] },
    },
    aiResponse: {
      badge: "AI Review Response",
      title: "Respond to every review in 30 seconds",
      subtitle: "AI generates personalized responses in the review's language.",
      tones: [
        { stars: 5, tone: "Friendly", example: "Thank you so much, Maria! We're thrilled you loved the garden terrace. Can't wait to welcome you back!" },
        { stars: 3, tone: "Professional", example: "Thank you for your feedback. We appreciate your honesty and are taking steps to improve. We hope to welcome you again." },
        { stars: 1, tone: "Apologetic", example: "We're truly sorry about your experience. This is not the standard we strive for. Please contact us directly so we can make it right." },
      ],
    },
    stats: {
      badge: "By the numbers",
      items: [
        { value: "30-40%", label: "Google review conversion" },
        { value: "30s", label: "To leave a review" },
        { value: "3", label: "AI tone options" },
      ],
    },
    reviewPage: {
      title: "Rate your stay",
      subtitle: "at Casa Galati",
      stars: "How was your stay?",
      comment: "Comment (optional)",
      commentPlaceholder: "Tell us about your experience...",
      submit: "Submit review",
      googlePrompt: "Would you also share this on Google?",
    },
    builtFor: {
      badge: "Built for every host",
      title: "Whether you have 0 or 100 reviews",
      subtitle: "The review loop adapts to where you are in your journey.",
      items: [
        { title: "The new listing.", desc: "Every 5-star on Google matters. Auto-funnel helps." },
        { title: "The established host.", desc: "AI helps you respond to every review fast." },
        { title: "The quality-obsessed.", desc: "Private 1-3 star feedback gives honest signals." },
      ],
      imgAlt: "Host reading positive guest reviews on tablet",
    },
    cta: {
      title: "Turn every checkout into a 5-star review",
      subtitle: "The automated review loop that grows your reputation while you sleep.",
      cta: "Start free trial",
      secondary: "See pricing",
    },
    faq: [
      { q: "When is the review request sent?", a: "The day after checkout, automatically via email." },
      { q: "Can guests leave reviews without an account?", a: "Yes. Simple link, no login. Tap stars and submit." },
      { q: "What happens with negative reviews?", a: "1-3 stars go to you as private feedback. They don't appear on Google." },
      { q: "Does the Google redirect really work?", a: "The prompt appears after a 4-5 star rating. Conversion is typically 30-40%." },
      { q: "Can I customize the review request email?", a: "It uses your branding and is translated into the guest's language." },
      { q: "Is the AI review response included in all plans?", a: "Review loop is in all plans. AI responses: Pro (10/month), Business (unlimited)." },
    ],
  },
  it: {
    hero: {
      badge: "Gestione Reputazione",
      title: "Più recensioni a 5 stelle, meno fatica",
      subtitle: "Richiedi recensioni automaticamente, reindirizza su Google e rispondi con l'AI.",
      cta: "Inizia gratis",
      imgAlt: "Dashboard recensioni con valutazioni a 5 stelle e generatore di risposte AI",
    },
    features: {
      badge: "Cosa fa",
      title: "Il tuo motore completo per le recensioni",
      items: [
        { title: "Richieste automatiche", desc: "Dopo il checkout, Bedly invia una richiesta. Un tap per valutare." },
        { title: "Redirect intelligente su Google", desc: "4-5 stelle vengono invitati su Google. Voti bassi restano privati." },
        { title: "Risposte con AI", desc: "Risposte professionali nella lingua della recensione in secondi." },
        { title: "Dashboard recensioni", desc: "Tutte le recensioni in un posto. Filtra per voto, stato o data." },
      ],
    },
    howItWorks: {
      badge: "Completamente automatico",
      title: "Dal checkout alla recensione Google in 3 passi",
      steps: [
        { title: "L'ospite fa checkout", desc: "Email di richiesta recensione inviata automaticamente il giorno dopo." },
        { title: "L'ospite valuta il soggiorno", desc: "Tocca 1-5 stelle, commento opzionale. 30 secondi." },
        { title: "5 stelle vanno su Google", desc: "Ospiti 4-5 stelle vedono un invito a condividere su Google." },
      ],
    },
    funnel: {
      badge: "Il funnel delle recensioni",
      title: "Vinci in entrambi i casi",
      subtitle: "Le recensioni negative diventano segnali di miglioramento privati. Quelle positive diventano prova sociale pubblica.",
      low: "1-3 stelle",
      lowDesc: "Feedback privato inviato a te. Migliori senza danni pubblici.",
      high: "4-5 stelle",
      highDesc: "Invito a Google. La tua reputazione online cresce automaticamente.",
      summary: "Ogni checkout alimenta il tuo funnel recensioni. Nessun ospite viene perso.",
    },
    comparison: {
      badge: "Perch\u00e9 Bedly?",
      title: "Vinci in entrambi i casi",
      before: { title: "Senza Bedly", items: ["Nessuna richiesta di recensione automatica", "Recensioni negative vanno direttamente su Google", "Nessuna risposta alle recensioni", "Zero feedback per migliorare"] },
      after: { title: "Con Bedly", items: ["Email automatica il giorno dopo il checkout", "1-3 stelle \u2192 feedback privato solo per te", "4-5 stelle \u2192 redirect automatico su Google", "AI genera risposte professionali in 30 secondi"] },
    },
    aiResponse: {
      badge: "Risposte AI",
      title: "Rispondi a ogni recensione in 30 secondi",
      subtitle: "L'AI genera risposte personalizzate nella lingua della recensione.",
      tones: [
        { stars: 5, tone: "Amichevole", example: "Grazie mille, Maria! Siamo felicissimi che ti sia piaciuta la terrazza sul giardino. Non vediamo l'ora di riaverti!" },
        { stars: 3, tone: "Professionale", example: "Grazie per il feedback. Apprezziamo la sincerit\u00e0 e stiamo lavorando per migliorare. Speriamo di riaverla presto." },
        { stars: 1, tone: "Empatico", example: "Ci dispiace molto per la sua esperienza. Non \u00e8 lo standard che ci prefiggiamo. La preghiamo di contattarci direttamente." },
      ],
    },
    stats: {
      badge: "I numeri",
      items: [
        { value: "30-40%", label: "Conversione a Google review" },
        { value: "30s", label: "Per lasciare una recensione" },
        { value: "3", label: "Toni AI disponibili" },
      ],
    },
    reviewPage: {
      title: "Valuta il tuo soggiorno",
      subtitle: "a Casa Galati",
      stars: "Com'\u00e8 stato il soggiorno?",
      comment: "Commento (opzionale)",
      commentPlaceholder: "Raccontaci la tua esperienza...",
      submit: "Invia recensione",
      googlePrompt: "Vuoi condividere anche su Google?",
    },
    builtFor: {
      badge: "Per ogni tipo di host",
      title: "Che tu abbia 0 o 100 recensioni",
      subtitle: "Il loop delle recensioni si adatta a dove sei nel tuo percorso.",
      items: [
        { title: "Il nuovo annuncio.", desc: "Ogni 5 stelle su Google conta. Il funnel automatico aiuta." },
        { title: "L'host affermato.", desc: "L'AI ti aiuta a rispondere a ogni recensione velocemente." },
        { title: "L'ossessionato dalla qualit\u00e0.", desc: "Il feedback privato 1-3 stelle d\u00e0 segnali onesti." },
      ],
      imgAlt: "Gestore che legge recensioni positive degli ospiti",
    },
    cta: {
      title: "Trasforma ogni checkout in una recensione a 5 stelle",
      subtitle: "Il loop automatico che fa crescere la tua reputazione mentre dormi.",
      cta: "Inizia la prova gratuita",
      secondary: "Vedi i prezzi",
    },
    faq: [
      { q: "Quando viene inviata la richiesta di recensione?", a: "Il giorno dopo il checkout, automaticamente via email." },
      { q: "Gli ospiti possono recensire senza un account?", a: "S\u00ec. Link semplice, nessun login. Tocca stelle e invia." },
      { q: "Cosa succede con le recensioni negative?", a: "1-3 stelle arrivano come feedback privato. Non appaiono su Google." },
      { q: "Il redirect su Google funziona davvero?", a: "L'invito appare dopo una valutazione 4-5 stelle. Conversione tipica: 30-40%." },
      { q: "Posso personalizzare l'email di richiesta?", a: "Usa il tuo branding ed \u00e8 tradotta nella lingua dell'ospite." },
      { q: "La risposta AI \u00e8 inclusa in tutti i piani?", a: "Il loop recensioni \u00e8 in tutti i piani. Risposte AI: Pro (10/mese), Business (illimitato)." },
    ],
  },
  de: {
    hero: {
      badge: "Reputationsmanagement",
      title: "Mehr 5-Sterne-Bewertungen, weniger Aufwand",
      subtitle: "Automatische Bewertungsanfragen, Google-Weiterleitung und KI-Antworten.",
      cta: "Kostenlos starten",
      imgAlt: "Bewertungs-Dashboard mit 5-Sterne-Bewertungen und KI-Antwortgenerator",
    },
    features: {
      badge: "Was es kann",
      title: "Ihre komplette Bewertungs-Engine",
      items: [
        { title: "Automatische Anfragen", desc: "Nach dem Checkout sendet Bedly eine Anfrage. Ein Tipp zum Bewerten." },
        { title: "Intelligente Google-Weiterleitung", desc: "4-5 Sterne werden zu Google eingeladen. Niedrige bleiben privat." },
        { title: "KI-gest\u00fctzte Antworten", desc: "Professionelle Antworten in der Sprache der Bewertung in Sekunden." },
        { title: "Bewertungs-Dashboard", desc: "Alle Bewertungen an einem Ort. Filtern nach Bewertung, Status oder Datum." },
      ],
    },
    howItWorks: {
      badge: "Vollautomatisch",
      title: "Vom Checkout zur Google-Bewertung in 3 Schritten",
      steps: [
        { title: "Gast checkt aus", desc: "Bewertungsanfrage automatisch am n\u00e4chsten Tag gesendet." },
        { title: "Gast bewertet den Aufenthalt", desc: "1-5 Sterne tippen, optionaler Kommentar. 30 Sekunden." },
        { title: "5 Sterne gehen zu Google", desc: "4-5 Sterne G\u00e4ste sehen eine Aufforderung, auf Google zu teilen." },
      ],
    },
    funnel: {
      badge: "Der Bewertungs-Trichter",
      title: "Sie gewinnen in beiden Fällen",
      subtitle: "Schlechte Bewertungen werden private Verbesserungssignale. Gute Bewertungen werden öffentlicher Social Proof.",
      low: "1-3 Sterne",
      lowDesc: "Privates Feedback an Sie. Sie verbessern sich ohne öffentlichen Schaden.",
      high: "4-5 Sterne",
      highDesc: "Google-Weiterleitung. Ihre Online-Reputation wächst automatisch.",
      summary: "Jeder Checkout speist Ihren Bewertungs-Trichter. Kein Gast geht verloren.",
    },
    comparison: {
      badge: "Warum Bedly?",
      title: "Sie gewinnen in beiden F\u00e4llen",
      before: { title: "Ohne Bedly", items: ["Keine automatische Bewertungsanfrage", "Negative Bewertungen gehen direkt auf Google", "Keine Antworten auf Bewertungen", "Kein Feedback zur Verbesserung"] },
      after: { title: "Mit Bedly", items: ["Automatische E-Mail am Tag nach dem Checkout", "1-3 Sterne \u2192 privates Feedback nur f\u00fcr Sie", "4-5 Sterne \u2192 automatische Google-Weiterleitung", "KI generiert professionelle Antworten in 30 Sek."] },
    },
    aiResponse: {
      badge: "KI-Bewertungsantwort",
      title: "Antworten Sie auf jede Bewertung in 30 Sekunden",
      subtitle: "Die KI generiert personalisierte Antworten in der Sprache der Bewertung.",
      tones: [
        { stars: 5, tone: "Freundlich", example: "Vielen herzlichen Dank, Maria! Wir freuen uns, dass Ihnen die Gartenterrasse gefallen hat. Wir freuen uns auf Ihren n\u00e4chsten Besuch!" },
        { stars: 3, tone: "Professionell", example: "Danke f\u00fcr Ihr Feedback. Wir sch\u00e4tzen Ihre Ehrlichkeit und arbeiten an Verbesserungen. Wir hoffen, Sie bald wieder begr\u00fc\u00dfen zu d\u00fcrfen." },
        { stars: 1, tone: "Entschuldigend", example: "Es tut uns aufrichtig leid. Das entspricht nicht unserem Standard. Bitte kontaktieren Sie uns direkt, damit wir es wiedergutmachen k\u00f6nnen." },
      ],
    },
    stats: {
      badge: "Die Zahlen",
      items: [
        { value: "30-40%", label: "Google-Bewertungs-Konversion" },
        { value: "30s", label: "Um eine Bewertung abzugeben" },
        { value: "3", label: "KI-Tonoptionen" },
      ],
    },
    reviewPage: {
      title: "Bewerten Sie Ihren Aufenthalt",
      subtitle: "bei Casa Galati",
      stars: "Wie war Ihr Aufenthalt?",
      comment: "Kommentar (optional)",
      commentPlaceholder: "Erz\u00e4hlen Sie uns von Ihrem Erlebnis...",
      submit: "Bewertung senden",
      googlePrompt: "M\u00f6chten Sie auch auf Google teilen?",
    },
    builtFor: {
      badge: "F\u00fcr jeden Gastgeber",
      title: "Ob Sie 0 oder 100 Bewertungen haben",
      subtitle: "Die Bewertungsschleife passt sich an, wo Sie auf Ihrem Weg stehen.",
      items: [
        { title: "Das neue Inserat.", desc: "Jede 5-Sterne auf Google z\u00e4hlt. Auto-Trichter hilft." },
        { title: "Der etablierte Gastgeber.", desc: "KI hilft Ihnen, auf jede Bewertung schnell zu antworten." },
        { title: "Der Qualit\u00e4tsbesessene.", desc: "Privates 1-3 Sterne Feedback gibt ehrliche Signale." },
      ],
      imgAlt: "Gastgeber liest positive Gästebewertungen",
    },
    cta: {
      title: "Verwandeln Sie jeden Checkout in eine 5-Sterne-Bewertung",
      subtitle: "Die automatisierte Bewertungsschleife, die Ihre Reputation im Schlaf aufbaut.",
      cta: "Kostenlos testen",
      secondary: "Preise ansehen",
    },
    faq: [
      { q: "Wann wird die Bewertungsanfrage gesendet?", a: "Am Tag nach dem Checkout, automatisch per E-Mail." },
      { q: "K\u00f6nnen G\u00e4ste ohne Konto bewerten?", a: "Ja. Einfacher Link, kein Login. Sterne tippen und senden." },
      { q: "Was passiert mit negativen Bewertungen?", a: "1-3 Sterne gehen als privates Feedback an Sie. Nicht auf Google." },
      { q: "Funktioniert die Google-Weiterleitung wirklich?", a: "Die Aufforderung erscheint nach 4-5 Sternen. Konversion typisch 30-40%." },
      { q: "Kann ich die Anfrage-E-Mail anpassen?", a: "Sie nutzt Ihr Branding und wird in die Sprache des Gastes \u00fcbersetzt." },
      { q: "Ist die KI-Antwort in allen Pl\u00e4nen enthalten?", a: "Bewertungsschleife in allen Pl\u00e4nen. KI-Antworten: Pro (10/Monat), Business (unbegrenzt)." },
    ],
  },
  fr: {
    hero: {
      badge: "Gestion de réputation",
      title: "Plus d'avis 5 étoiles, moins d'efforts",
      subtitle: "Demandes d'avis automatiques, redirection Google et r\u00e9ponses par IA.",
      cta: "Commencer gratuitement",
      imgAlt: "Tableau de bord des avis avec notes 5 étoiles et générateur de réponses IA",
    },
    features: {
      badge: "Ce qu'il fait",
      title: "Votre moteur d'avis complet",
      items: [
        { title: "Demandes automatiques", desc: "Apr\u00e8s le d\u00e9part, Bedly envoie une demande. Un tap pour noter." },
        { title: "Redirection Google intelligente", desc: "4-5 \u00e9toiles invit\u00e9s sur Google. Notes basses restent priv\u00e9es." },
        { title: "R\u00e9ponses par IA", desc: "R\u00e9ponses professionnelles dans la langue de l'avis en secondes." },
        { title: "Tableau de bord des avis", desc: "Tous les avis au m\u00eame endroit. Filtrez par note, statut ou date." },
      ],
    },
    howItWorks: {
      badge: "Entièrement automatique",
      title: "Du départ à l'avis Google en 3 étapes",
      steps: [
        { title: "Le client part", desc: "Demande d'avis envoy\u00e9e automatiquement le lendemain." },
        { title: "Le client note le s\u00e9jour", desc: "Touchez 1-5 \u00e9toiles, commentaire optionnel. 30 secondes." },
        { title: "5 \u00e9toiles vont sur Google", desc: "Clients 4-5 \u00e9toiles voient une invitation \u00e0 partager sur Google." },
      ],
    },
    funnel: {
      badge: "L'entonnoir des avis",
      title: "Vous gagnez dans les deux cas",
      subtitle: "Les mauvais avis deviennent des signaux d'amélioration privés. Les bons avis deviennent des preuves sociales publiques.",
      low: "1-3 étoiles",
      lowDesc: "Feedback privé envoyé à vous. Vous améliorez sans dommage public.",
      high: "4-5 étoiles",
      highDesc: "Redirection Google. Votre réputation en ligne grandit automatiquement.",
      summary: "Chaque départ alimente votre entonnoir d'avis. Aucun client n'est perdu.",
    },
    comparison: {
      badge: "Pourquoi Bedly ?",
      title: "Vous gagnez dans les deux cas",
      before: { title: "Sans Bedly", items: ["Aucune demande d'avis automatique", "Les avis n\u00e9gatifs vont directement sur Google", "Aucune r\u00e9ponse aux avis", "Z\u00e9ro feedback pour s'am\u00e9liorer"] },
      after: { title: "Avec Bedly", items: ["E-mail automatique le lendemain du d\u00e9part", "1-3 \u00e9toiles \u2192 feedback priv\u00e9 pour vous seul", "4-5 \u00e9toiles \u2192 redirection auto vers Google", "L'IA g\u00e9n\u00e8re des r\u00e9ponses pro en 30 secondes"] },
    },
    aiResponse: {
      badge: "R\u00e9ponse IA aux avis",
      title: "R\u00e9pondez \u00e0 chaque avis en 30 secondes",
      subtitle: "L'IA g\u00e9n\u00e8re des r\u00e9ponses personnalis\u00e9es dans la langue de l'avis.",
      tones: [
        { stars: 5, tone: "Amical", example: "Merci beaucoup, Maria ! Nous sommes ravis que la terrasse du jardin vous ait plu. Au plaisir de vous revoir !" },
        { stars: 3, tone: "Professionnel", example: "Merci pour votre retour. Nous appr\u00e9cions votre honn\u00eatet\u00e9 et travaillons \u00e0 nous am\u00e9liorer. Nous esp\u00e9rons vous revoir bient\u00f4t." },
        { stars: 1, tone: "Empathique", example: "Nous sommes sinc\u00e8rement d\u00e9sol\u00e9s. Ce n'est pas le standard que nous visons. Veuillez nous contacter directement pour que nous puissions rectifier." },
      ],
    },
    stats: {
      badge: "Les chiffres",
      items: [
        { value: "30-40%", label: "Conversion avis Google" },
        { value: "30s", label: "Pour laisser un avis" },
        { value: "3", label: "Tons IA disponibles" },
      ],
    },
    reviewPage: {
      title: "\u00c9valuez votre s\u00e9jour",
      subtitle: "\u00e0 Casa Galati",
      stars: "Comment \u00e9tait votre s\u00e9jour ?",
      comment: "Commentaire (optionnel)",
      commentPlaceholder: "Racontez-nous votre exp\u00e9rience...",
      submit: "Envoyer l'avis",
      googlePrompt: "Voulez-vous aussi partager sur Google ?",
    },
    builtFor: {
      badge: "Pour chaque h\u00f4te",
      title: "Que vous ayez 0 ou 100 avis",
      subtitle: "La boucle d'avis s'adapte à votre stade de développement.",
      items: [
        { title: "La nouvelle annonce.", desc: "Chaque 5 \u00e9toiles sur Google compte. L'entonnoir auto aide." },
        { title: "L'h\u00f4te \u00e9tabli.", desc: "L'IA vous aide \u00e0 r\u00e9pondre \u00e0 chaque avis rapidement." },
        { title: "L'obs\u00e9d\u00e9 de la qualit\u00e9.", desc: "Le feedback priv\u00e9 1-3 \u00e9toiles donne des signaux honn\u00eates." },
      ],
      imgAlt: "Hôte lisant des avis positifs de clients",
    },
    cta: {
      title: "Transformez chaque départ en avis 5 étoiles",
      subtitle: "La boucle d'avis automatisée qui fait grandir votre réputation pendant que vous dormez.",
      cta: "Essai gratuit",
      secondary: "Voir les tarifs",
    },
    faq: [
      { q: "Quand la demande d'avis est-elle envoy\u00e9e ?", a: "Le lendemain du d\u00e9part, automatiquement par e-mail." },
      { q: "Les clients peuvent-ils laisser un avis sans compte ?", a: "Oui. Lien simple, pas de connexion. Touchez \u00e9toiles et envoyez." },
      { q: "Que se passe-t-il avec les avis n\u00e9gatifs ?", a: "1-3 \u00e9toiles arrivent en feedback priv\u00e9. Pas sur Google." },
      { q: "La redirection Google fonctionne-t-elle vraiment ?", a: "L'invitation appara\u00eet apr\u00e8s 4-5 \u00e9toiles. Conversion typique : 30-40%." },
      { q: "Puis-je personnaliser l'e-mail de demande ?", a: "Elle utilise votre branding et est traduite dans la langue du client." },
      { q: "La r\u00e9ponse IA est-elle incluse dans tous les forfaits ?", a: "Boucle d'avis dans tous les forfaits. R\u00e9ponses IA : Pro (10/mois), Business (illimit\u00e9)." },
    ],
  },
};

const featureIcons = [
  <Mail key="f1" size={20} className="text-primary" />,
  <ArrowUpRight key="f2" size={20} className="text-primary" />,
  <Sparkles key="f3" size={20} className="text-primary" />,
  <LayoutDashboard key="f4" size={20} className="text-primary" />,
];
const stepIcons = [
  <LogOut key="s1" size={24} className="text-primary" />,
  <MousePointerClick key="s2" size={24} className="text-primary" />,
  <Star key="s3" size={24} className="text-primary" />,
];
const builtForIcons = [
  <Rocket key="b1" size={18} />,
  <Award key="b2" size={18} />,
  <Eye key="b3" size={18} />,
];

export function ReviewsContent({ locale }: { locale: Locale }) {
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
      <BreadcrumbSchema items={[{ name: "Home", href: "/" }, { name: "Features", href: "/features" }, { name: "Reviews", href: "/features/reviews" }]} />
      <FeatureSchema name="Reviews" description="Automated review collection for B&Bs." featureList="Review requests, WhatsApp, Email, Response templates" />
      <MarketingNav locale={locale} />

      {/* 1. Hero with PhoneMockup — transparent */}
      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        visual={
          <PhoneMockup>
            <div className="p-5 pt-10 space-y-4 bg-background h-full">
              {/* Mock review page */}
              <div className="text-center">
                <div className="text-[11px] text-foreground font-semibold uppercase tracking-wider">Bedly</div>
                <div className="text-base font-bold text-foreground mt-1">{t.reviewPage.title}</div>
                <div className="text-[11px] text-muted-foreground">{t.reviewPage.subtitle}</div>
              </div>

              <div className="text-center">
                <div className="text-[11px] text-muted-foreground mb-2">{t.reviewPage.stars}</div>
                <div className="flex justify-center gap-1.5">
                  {[1,2,3,4,5].map((s) => (
                    <Star key={s} size={28} className={s <= 5 ? "fill-amber-400 text-amber-400" : "text-border"} />
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border p-3">
                <div className="text-[11px] text-muted-foreground mb-1">{t.reviewPage.comment}</div>
                <div className="text-[11px] text-foreground leading-relaxed">
                  {locale === "it" ? "Soggiorno fantastico! La terrazza sul giardino \u00e8 meravigliosa." : locale === "de" ? "Fantastischer Aufenthalt! Die Gartenterrasse ist wunderbar." : locale === "fr" ? "S\u00e9jour fantastique ! La terrasse du jardin est magnifique." : "Wonderful stay! The garden terrace is beautiful."}
                </div>
              </div>

              <div className="w-full py-2.5 bg-primary rounded-full text-center">
                <span className="text-xs font-semibold text-primary-foreground">{t.reviewPage.submit}</span>
              </div>

              <div className="rounded-xl border border-success-foreground/20 bg-success p-3 text-center">
                <div className="text-[11px] font-medium text-success-foreground">{t.reviewPage.googlePrompt}</div>
                <div className="flex justify-center gap-1 mt-1">
                  {[1,2,3,4,5].map((s) => (
                    <Star key={s} size={12} className="fill-amber-400 text-amber-400" />
                  ))}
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

      {/* 4. Comparison — bg-muted/50 */}
      <FeatureComparison
        badge={t.comparison.badge}
        title={t.comparison.title}
        before={t.comparison.before}
        after={t.comparison.after}
        className="bg-muted/50"
      />

      {/* 5. AI Review Response — transparent */}
      <FeatureShowcase
        badge={t.aiResponse.badge}
        title={t.aiResponse.title}
        caption={t.aiResponse.subtitle}
      >
        <BrowserMockup url="bedly.io/manager/reviews">
          <div className="p-6 space-y-4 bg-background min-h-[300px]">
            {t.aiResponse.tones.map((tone) => (
              <div key={tone.tone} className="rounded-lg border border-border p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: tone.stars }).map((_, i) => (
                      <Star key={i} size={10} className="fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <span className="text-[10px] font-medium text-primary uppercase tracking-wider px-2 py-0.5 bg-primary/10 rounded-full">{tone.tone}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MessageSquareQuote size={12} className="text-primary mt-0.5 shrink-0" />
                  <p className="text-xs text-foreground italic leading-relaxed">&ldquo;{tone.example}&rdquo;</p>
                </div>
              </div>
            ))}
          </div>
        </BrowserMockup>
      </FeatureShowcase>

      {/* 6. Stats — bg-muted/50 */}
      <FeatureStats
        badge={t.stats.badge}
        items={t.stats.items}
        bg="muted"
      />

      {/* 7. BuiltFor — transparent */}
      <FeatureBuiltFor
        badge={t.builtFor.badge}
        title={t.builtFor.title}
        subtitle={t.builtFor.subtitle}
        image="/images/builtfor-mobile.jpg"
        imageAlt={t.builtFor.imgAlt}
        items={t.builtFor.items.map((item, i) => ({
          icon: builtForIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
        className="bg-transparent"
      />

      {/* 8. CTA — transparent (dark card) */}
      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.cta, href: "/api/demo/create" }}
      />

      {/* 9. FAQ — dark */}
      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
