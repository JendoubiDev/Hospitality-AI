"use client";

import { Button } from "@/components/ui/button";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureGrid } from "@/components/ui/feature-grid";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { FeatureBuiltFor } from "@/components/ui/feature-built-for";
import { FeatureComparison } from "@/components/ui/feature-comparison";
import { FeatureStats } from "@/components/ui/feature-stats";
import { FeatureShowcase } from "@/components/ui/feature-showcase";
import { BrowserMockup } from "@/components/ui/device-mockup";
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
  SmilePlus,
  Frown,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; imgAlt: string };
  features: { badge: string; title: string; items: { title: string; desc: string }[] };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  funnel: { badge: string; title: string; subtitle: string; low: string; lowDesc: string; high: string; highDesc: string; summary: string };
  aiResponse: { badge: string; title: string; subtitle: string; tones: { rating: string; tone: string; example: string }[] };
  builtFor: { badge: string; title: string; subtitle: string; items: { title: string; desc: string }[]; imgAlt: string };
  cta: { title: string; subtitle: string; cta: string; secondary: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "Reputation Management",
      title: "More 5-star reviews, less effort",
      subtitle: "Automatically request reviews after every stay, redirect happy guests to Google, and respond to every review with AI — all from one dashboard.",
      cta: "Start free",
      imgAlt: "Reviews dashboard showing 5-star ratings and AI response generator",
    },
    features: {
      badge: "What it does",
      title: "Your complete review engine",
      items: [
        { title: "Automatic review requests", desc: "After checkout, Bedly sends a friendly review request via email. The guest rates their stay in one tap — no login, no friction." },
        { title: "Smart Google redirect", desc: "Guests who rate 4-5 stars are gently prompted to leave the same review on Google. Low ratings stay private — Google gets the praise." },
        { title: "AI-powered responses", desc: "Generate professional responses to Google reviews in seconds. Choose your tone and the AI writes in the same language as the review." },
        { title: "Reviews dashboard", desc: "See all reviews in one place. Filter by rating, response status, or date. Track your average score and spot trends early." },
      ],
    },
    howItWorks: {
      badge: "Fully automatic",
      title: "From checkout to Google review in 3 steps",
      steps: [
        { title: "Guest checks out", desc: "Bedly automatically sends a review request email the day after checkout. No manual work needed." },
        { title: "Guest rates the stay", desc: "A simple page: tap 1-5 stars, add an optional comment. Takes 30 seconds. Low ratings go to you as private feedback." },
        { title: "5 stars go to Google", desc: "Happy guests (4-5 stars) see a prompt to share on Google. One tap opens your Google Business profile, ready to post." },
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
    aiResponse: {
      badge: "AI Review Response",
      title: "Respond to every review in 30 seconds",
      subtitle: "Ignoring reviews kills your ranking. The AI generates personalized responses in the review's language.",
      tones: [
        { rating: "5 stars", tone: "Friendly", example: "Thank you so much, Maria! We're thrilled you loved the garden terrace. Can't wait to welcome you back!" },
        { rating: "3 stars", tone: "Professional", example: "Thank you for your feedback. We appreciate your honesty and are taking steps to improve. We hope to welcome you again." },
        { rating: "1 star", tone: "Apologetic", example: "We're truly sorry about your experience. This is not the standard we strive for. Please contact us directly so we can make it right." },
      ],
    },
    builtFor: {
      badge: "Built for every host",
      title: "Whether you have 0 or 100 reviews",
      subtitle: "The review loop adapts to where you are in your journey.",
      items: [
        { title: "The new listing.", desc: "Zero reviews. Every 5-star on Google matters. The automatic funnel turns every happy guest into a public advocate." },
        { title: "The established host.", desc: "Reviews exist but no responses. Google rewards engagement. AI helps you respond to every review without hours of work." },
        { title: "The quality-obsessed.", desc: "Want to know what's not working before it's a pattern. Private 1-3 star feedback gives you honest signals." },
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
      { q: "When is the review request sent?", a: "The day after checkout, via email. Fully automatic — you don't need to do anything." },
      { q: "Can guests leave reviews without an account?", a: "Yes. The review page is a simple link — no login, no signup. Just tap stars and submit." },
      { q: "What happens with negative reviews?", a: "Ratings of 1-3 stars are sent to you as private feedback. They don't appear on Google. You get the honest signal without the public damage." },
      { q: "Does the Google redirect really work?", a: "We can't force a post, but the prompt appears right after a 4-5 star rating — when the guest is happiest. Conversion rates are typically 30-40%." },
      { q: "Can I customize the review request email?", a: "The email uses your property branding (name, logo, colors). Content is optimized for conversion and translated into the guest's language." },
      { q: "Is the AI review response included in all plans?", a: "The review loop (request + collection) is in all plans. AI response generator: Pro (10/month), Business (unlimited)." },
    ],
  },
  it: {
    hero: {
      badge: "Gestione Reputazione",
      title: "Più recensioni a 5 stelle, meno fatica",
      subtitle: "Richiedi automaticamente recensioni dopo ogni soggiorno, reindirizza gli ospiti soddisfatti su Google e rispondi a ogni recensione con l'AI — tutto da un'unica dashboard.",
      cta: "Inizia gratis",
      imgAlt: "Dashboard recensioni con valutazioni a 5 stelle e generatore di risposte AI",
    },
    features: {
      badge: "Cosa fa",
      title: "Il tuo motore completo per le recensioni",
      items: [
        { title: "Richieste automatiche", desc: "Dopo il checkout, Bedly invia un'email di richiesta recensione. L'ospite valuta il soggiorno con un tap — nessun login, nessuna frizione." },
        { title: "Redirect intelligente su Google", desc: "Gli ospiti che danno 4-5 stelle vengono invitati a lasciare la stessa recensione su Google. Le valutazioni basse restano private." },
        { title: "Risposte con AI", desc: "Genera risposte professionali alle recensioni Google in secondi. Scegli il tono e l'AI scrive nella stessa lingua della recensione." },
        { title: "Dashboard recensioni", desc: "Tutte le recensioni in un unico posto. Filtra per voto, stato risposta o data. Monitora la media e individua i trend." },
      ],
    },
    howItWorks: {
      badge: "Completamente automatico",
      title: "Dal checkout alla recensione Google in 3 passi",
      steps: [
        { title: "L'ospite fa checkout", desc: "Bedly invia automaticamente un'email di richiesta recensione il giorno dopo il checkout. Nessun lavoro manuale." },
        { title: "L'ospite valuta il soggiorno", desc: "Una pagina semplice: tocca 1-5 stelle, aggiungi un commento opzionale. 30 secondi. Le valutazioni basse arrivano a te come feedback privato." },
        { title: "5 stelle vanno su Google", desc: "Gli ospiti soddisfatti (4-5 stelle) vedono un invito a condividere su Google. Un tap apre il tuo profilo Google Business." },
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
    aiResponse: {
      badge: "Risposte AI",
      title: "Rispondi a ogni recensione in 30 secondi",
      subtitle: "Ignorare le recensioni penalizza il ranking. L'AI genera risposte personalizzate nella lingua della recensione.",
      tones: [
        { rating: "5 stelle", tone: "Amichevole", example: "Grazie mille, Maria! Siamo felicissimi che ti sia piaciuta la terrazza sul giardino. Non vediamo l'ora di riaverti!" },
        { rating: "3 stelle", tone: "Professionale", example: "Grazie per il feedback. Apprezziamo la sincerità e stiamo lavorando per migliorare. Speriamo di riaverla presto." },
        { rating: "1 stella", tone: "Empatico", example: "Ci dispiace molto per la sua esperienza. Non è lo standard che ci prefiggiamo. La preghiamo di contattarci direttamente." },
      ],
    },
    builtFor: {
      badge: "Per ogni tipo di host",
      title: "Che tu abbia 0 o 100 recensioni",
      subtitle: "Il loop delle recensioni si adatta a dove sei nel tuo percorso.",
      items: [
        { title: "Il nuovo annuncio.", desc: "Zero recensioni. Ogni 5 stelle su Google conta. Il funnel automatico trasforma ogni ospite soddisfatto in un testimonial pubblico." },
        { title: "L'host affermato.", desc: "Le recensioni ci sono ma nessuna risposta. Google premia l'engagement. L'AI ti aiuta a rispondere senza ore di lavoro." },
        { title: "L'ossessionato dalla qualità.", desc: "Vuoi sapere cosa non funziona prima che diventi un pattern. Il feedback privato 1-3 stelle ti dà segnali onesti." },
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
      { q: "Quando viene inviata la richiesta di recensione?", a: "Il giorno dopo il checkout, via email. Completamente automatico — non devi fare nulla." },
      { q: "Gli ospiti possono recensire senza un account?", a: "Sì. La pagina di recensione è un semplice link — nessun login, nessuna registrazione." },
      { q: "Cosa succede con le recensioni negative?", a: "Le valutazioni 1-3 stelle ti arrivano come feedback privato. Non appaiono su Google." },
      { q: "Il redirect su Google funziona davvero?", a: "Non possiamo forzare un post, ma l'invito appare subito dopo una valutazione 4-5 stelle. Il tasso di conversione è tipicamente del 30-40%." },
      { q: "Posso personalizzare l'email di richiesta?", a: "L'email usa il branding della tua struttura (nome, logo, colori). Il contenuto è ottimizzato per la conversione e tradotto nella lingua dell'ospite." },
      { q: "La risposta AI è inclusa in tutti i piani?", a: "Il loop recensioni (richiesta + raccolta) è in tutti i piani. Il generatore di risposte AI: Pro (10/mese), Business (illimitato)." },
    ],
  },
  de: {
    hero: {
      badge: "Reputationsmanagement",
      title: "Mehr 5-Sterne-Bewertungen, weniger Aufwand",
      subtitle: "Fordern Sie automatisch Bewertungen nach jedem Aufenthalt an, leiten Sie zufriedene Gäste zu Google weiter und antworten Sie mit KI — alles aus einem Dashboard.",
      cta: "Kostenlos starten",
      imgAlt: "Bewertungs-Dashboard mit 5-Sterne-Bewertungen und KI-Antwortgenerator",
    },
    features: {
      badge: "Was es kann",
      title: "Ihre komplette Bewertungs-Engine",
      items: [
        { title: "Automatische Anfragen", desc: "Nach dem Checkout sendet Bedly eine freundliche Bewertungsanfrage per E-Mail. Der Gast bewertet mit einem Tipp — kein Login nötig." },
        { title: "Intelligente Google-Weiterleitung", desc: "Gäste mit 4-5 Sternen werden eingeladen, die gleiche Bewertung auf Google zu hinterlassen. Niedrige Bewertungen bleiben privat." },
        { title: "KI-gestützte Antworten", desc: "Generieren Sie professionelle Antworten auf Google-Bewertungen in Sekunden. Die KI schreibt in der Sprache der Bewertung." },
        { title: "Bewertungs-Dashboard", desc: "Alle Bewertungen an einem Ort. Filtern nach Bewertung, Antwortstatus oder Datum. Verfolgen Sie Ihren Durchschnitt." },
      ],
    },
    howItWorks: {
      badge: "Vollautomatisch",
      title: "Vom Checkout zur Google-Bewertung in 3 Schritten",
      steps: [
        { title: "Gast checkt aus", desc: "Bedly sendet automatisch eine Bewertungsanfrage am Tag nach dem Checkout. Keine manuelle Arbeit." },
        { title: "Gast bewertet den Aufenthalt", desc: "Eine einfache Seite: 1-5 Sterne tippen, optionalen Kommentar hinzufügen. 30 Sekunden. Niedrige Bewertungen gehen als privates Feedback an Sie." },
        { title: "5 Sterne gehen zu Google", desc: "Zufriedene Gäste (4-5 Sterne) sehen eine Aufforderung, auf Google zu teilen. Ein Tipp öffnet Ihr Google Business Profil." },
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
    aiResponse: {
      badge: "KI-Bewertungsantwort",
      title: "Antworten Sie auf jede Bewertung in 30 Sekunden",
      subtitle: "Bewertungen zu ignorieren schadet Ihrem Ranking. Die KI generiert personalisierte Antworten in der Sprache der Bewertung.",
      tones: [
        { rating: "5 Sterne", tone: "Freundlich", example: "Vielen herzlichen Dank, Maria! Wir freuen uns, dass Ihnen die Gartenterrasse gefallen hat. Wir freuen uns auf Ihren nächsten Besuch!" },
        { rating: "3 Sterne", tone: "Professionell", example: "Danke für Ihr Feedback. Wir schätzen Ihre Ehrlichkeit und arbeiten an Verbesserungen. Wir hoffen, Sie bald wieder begrüßen zu dürfen." },
        { rating: "1 Stern", tone: "Entschuldigend", example: "Es tut uns aufrichtig leid. Das entspricht nicht unserem Standard. Bitte kontaktieren Sie uns direkt, damit wir es wiedergutmachen können." },
      ],
    },
    builtFor: {
      badge: "Für jeden Gastgeber",
      title: "Ob Sie 0 oder 100 Bewertungen haben",
      subtitle: "Die Bewertungsschleife passt sich an, wo Sie auf Ihrem Weg stehen.",
      items: [
        { title: "Das neue Inserat.", desc: "Null Bewertungen. Jede 5-Sterne-Bewertung auf Google zählt. Der automatische Trichter macht jeden zufriedenen Gast zum Fürsprecher." },
        { title: "Der etablierte Gastgeber.", desc: "Bewertungen vorhanden, aber keine Antworten. Google belohnt Engagement. KI hilft Ihnen, ohne Stunden Arbeit zu antworten." },
        { title: "Der Qualitätsbesessene.", desc: "Sie wollen wissen, was nicht funktioniert, bevor es zum Muster wird. Privates 1-3 Sterne Feedback gibt ehrliche Signale." },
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
      { q: "Wann wird die Bewertungsanfrage gesendet?", a: "Am Tag nach dem Checkout, per E-Mail. Vollautomatisch — Sie müssen nichts tun." },
      { q: "Können Gäste ohne Konto bewerten?", a: "Ja. Die Bewertungsseite ist ein einfacher Link — kein Login, keine Registrierung." },
      { q: "Was passiert mit negativen Bewertungen?", a: "Bewertungen von 1-3 Sternen werden Ihnen als privates Feedback gesendet. Sie erscheinen nicht auf Google." },
      { q: "Funktioniert die Google-Weiterleitung wirklich?", a: "Wir können keinen Post erzwingen, aber die Aufforderung erscheint direkt nach einer 4-5 Sterne-Bewertung. Die Konversionsrate liegt typischerweise bei 30-40%." },
      { q: "Kann ich die Anfrage-E-Mail anpassen?", a: "Die E-Mail verwendet Ihr Unterkunfts-Branding (Name, Logo, Farben). Der Inhalt ist für Konversion optimiert und in die Sprache des Gastes übersetzt." },
      { q: "Ist die KI-Antwort in allen Plänen enthalten?", a: "Die Bewertungsschleife (Anfrage + Sammlung) ist in allen Plänen. KI-Antwortgenerator: Pro (10/Monat), Business (unbegrenzt)." },
    ],
  },
  fr: {
    hero: {
      badge: "Gestion de réputation",
      title: "Plus d'avis 5 étoiles, moins d'efforts",
      subtitle: "Demandez automatiquement des avis après chaque séjour, redirigez les clients satisfaits vers Google et répondez à chaque avis avec l'IA — depuis un seul tableau de bord.",
      cta: "Commencer gratuitement",
      imgAlt: "Tableau de bord des avis avec notes 5 étoiles et générateur de réponses IA",
    },
    features: {
      badge: "Ce qu'il fait",
      title: "Votre moteur d'avis complet",
      items: [
        { title: "Demandes automatiques", desc: "Après le départ, Bedly envoie une demande d'avis par e-mail. Le client note son séjour en un tap — sans connexion, sans friction." },
        { title: "Redirection Google intelligente", desc: "Les clients qui donnent 4-5 étoiles sont invités à laisser le même avis sur Google. Les notes basses restent privées." },
        { title: "Réponses par IA", desc: "Générez des réponses professionnelles aux avis Google en quelques secondes. L'IA écrit dans la langue de l'avis." },
        { title: "Tableau de bord des avis", desc: "Tous les avis au même endroit. Filtrez par note, statut de réponse ou date. Suivez votre moyenne et détectez les tendances." },
      ],
    },
    howItWorks: {
      badge: "Entièrement automatique",
      title: "Du départ à l'avis Google en 3 étapes",
      steps: [
        { title: "Le client part", desc: "Bedly envoie automatiquement une demande d'avis le lendemain du départ. Aucun travail manuel." },
        { title: "Le client note le séjour", desc: "Une page simple : touchez 1-5 étoiles, ajoutez un commentaire optionnel. 30 secondes. Les notes basses vous arrivent en feedback privé." },
        { title: "5 étoiles vont sur Google", desc: "Les clients satisfaits (4-5 étoiles) voient une invitation à partager sur Google. Un tap ouvre votre profil Google Business." },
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
    aiResponse: {
      badge: "Réponse IA aux avis",
      title: "Répondez à chaque avis en 30 secondes",
      subtitle: "Ignorer les avis nuit à votre classement. L'IA génère des réponses personnalisées dans la langue de l'avis.",
      tones: [
        { rating: "5 étoiles", tone: "Amical", example: "Merci beaucoup, Maria ! Nous sommes ravis que la terrasse du jardin vous ait plu. Au plaisir de vous revoir !" },
        { rating: "3 étoiles", tone: "Professionnel", example: "Merci pour votre retour. Nous apprécions votre honnêteté et travaillons à nous améliorer. Nous espérons vous revoir bientôt." },
        { rating: "1 étoile", tone: "Empathique", example: "Nous sommes sincèrement désolés. Ce n'est pas le standard que nous visons. Veuillez nous contacter directement pour que nous puissions rectifier." },
      ],
    },
    builtFor: {
      badge: "Pour chaque hôte",
      title: "Que vous ayez 0 ou 100 avis",
      subtitle: "La boucle d'avis s'adapte à votre stade de développement.",
      items: [
        { title: "La nouvelle annonce.", desc: "Zéro avis. Chaque 5 étoiles sur Google compte. L'entonnoir automatique transforme chaque client satisfait en ambassadeur." },
        { title: "L'hôte établi.", desc: "Des avis existent mais aucune réponse. Google récompense l'engagement. L'IA vous aide à répondre sans y passer des heures." },
        { title: "L'obsédé de la qualité.", desc: "Vous voulez savoir ce qui ne fonctionne pas avant que ça devienne un pattern. Le feedback privé 1-3 étoiles donne des signaux honnêtes." },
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
      { q: "Quand la demande d'avis est-elle envoyée ?", a: "Le lendemain du départ, par e-mail. Entièrement automatique." },
      { q: "Les clients peuvent-ils laisser un avis sans compte ?", a: "Oui. La page d'avis est un simple lien — pas de connexion, pas d'inscription." },
      { q: "Que se passe-t-il avec les avis négatifs ?", a: "Les notes de 1-3 étoiles vous sont envoyées en feedback privé. Elles n'apparaissent pas sur Google." },
      { q: "La redirection Google fonctionne-t-elle vraiment ?", a: "On ne peut pas forcer un post, mais l'invitation apparaît juste après une note de 4-5 étoiles. Le taux de conversion est typiquement de 30-40%." },
      { q: "Puis-je personnaliser l'e-mail de demande ?", a: "L'e-mail utilise le branding de votre établissement. Le contenu est optimisé pour la conversion et traduit dans la langue du client." },
      { q: "La réponse IA est-elle incluse dans tous les forfaits ?", a: "La boucle d'avis est dans tous les forfaits. Le générateur de réponses IA : Pro (10/mois), Business (illimité)." },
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

      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        image="/images/guest-experience.jpg"
        imageAlt={t.hero.imgAlt}
      >
        <Button size="lg" asChild>
          <a href="/api/demo/create">{t.hero.cta}</a>
        </Button>
      </FeatureHero>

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
        badge={t.funnel.badge}
        title={t.funnel.title}
        before={{
          title: locale === "it" ? "Senza Bedly" : locale === "de" ? "Ohne Bedly" : locale === "fr" ? "Sans Bedly" : "Without Bedly",
          items: [
            locale === "it" ? "Nessuna richiesta di recensione automatica" : locale === "de" ? "Keine automatische Bewertungsanfrage" : locale === "fr" ? "Aucune demande d'avis automatique" : "No automatic review requests",
            locale === "it" ? "Recensioni negative vanno direttamente su Google" : locale === "de" ? "Negative Bewertungen gehen direkt auf Google" : locale === "fr" ? "Les avis négatifs vont directement sur Google" : "Negative reviews go straight to Google",
            locale === "it" ? "Nessuna risposta alle recensioni" : locale === "de" ? "Keine Antworten auf Bewertungen" : locale === "fr" ? "Aucune réponse aux avis" : "Reviews left unanswered for weeks",
            locale === "it" ? "Zero feedback per migliorare" : locale === "de" ? "Kein Feedback zur Verbesserung" : locale === "fr" ? "Zéro feedback pour s'améliorer" : "Zero private feedback to improve from",
          ],
        }}
        after={{
          title: locale === "it" ? "Con Bedly" : locale === "de" ? "Mit Bedly" : locale === "fr" ? "Avec Bedly" : "With Bedly",
          items: [
            locale === "it" ? "Email automatica il giorno dopo il checkout" : locale === "de" ? "Automatische E-Mail am Tag nach dem Checkout" : locale === "fr" ? "E-mail automatique le lendemain du départ" : "Automatic email the day after checkout",
            locale === "it" ? "1-3 stelle → feedback privato solo per te" : locale === "de" ? "1-3 Sterne → privates Feedback nur für Sie" : locale === "fr" ? "1-3 étoiles → feedback privé pour vous seul" : "1-3 stars → private feedback only you see",
            locale === "it" ? "4-5 stelle → redirect automatico su Google" : locale === "de" ? "4-5 Sterne → automatische Google-Weiterleitung" : locale === "fr" ? "4-5 étoiles → redirection auto vers Google" : "4-5 stars → auto-redirect to Google",
            locale === "it" ? "AI genera risposte professionali in 30 secondi" : locale === "de" ? "KI generiert professionelle Antworten in 30 Sek." : locale === "fr" ? "L'IA génère des réponses pro en 30 secondes" : "AI generates professional responses in 30 seconds",
          ],
        }}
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
                    {Array.from({ length: parseInt(tone.rating) || 5 }).map((_, i) => (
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
        items={[
          { value: "30-40%", label: locale === "it" ? "Conversione a Google review" : locale === "de" ? "Google-Bewertungs-Konversion" : locale === "fr" ? "Conversion avis Google" : "Google review conversion" },
          { value: "30s", label: locale === "it" ? "Per lasciare una recensione" : locale === "de" ? "Um eine Bewertung abzugeben" : locale === "fr" ? "Pour laisser un avis" : "To leave a review" },
          { value: "3", label: locale === "it" ? "Toni AI disponibili" : locale === "de" ? "KI-Tonoptionen" : locale === "fr" ? "Tons IA disponibles" : "AI tone options" },
        ]}
        bg="muted"
      />

      {/* 7. BuiltFor — transparent (since Stats is muted above) */}
      <FeatureBuiltFor
        badge={t.builtFor.badge}
        title={t.builtFor.title}
        subtitle={t.builtFor.subtitle}
        image="/images/guest-experience.jpg"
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
    </div>
  );
}
