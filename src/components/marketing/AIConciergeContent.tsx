

import { Button } from "@/components/ui/button";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { BreadcrumbSchema, FeatureSchema } from "@/components/marketing/StructuredData";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureGrid } from "@/components/ui/feature-grid";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { PhoneMockup } from "@/components/ui/device-mockup";
import { FeatureBuiltFor } from "@/components/ui/feature-built-for";
import {
  Zap,
  Globe,
  BedDouble,
  Clock,
  Sparkles,
  MessageCircle,
  ClipboardList,
  Share2,
  Bot,
  CreditCard,
  ShieldCheck,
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
  howItWorks: {
    badge: string;
    title: string;
    steps: { title: string; desc: string }[];
  };
  builtFor: {
    badge: string;
    title: string;
    subtitle: string;
    items: { title: string; desc: string }[];
    imgAlt: string;
  };
  cta: { title: string; subtitle: string; cta: string; secondary: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "AI Concierge",
      title: "Your guests get instant answers, in their language",
      subtitle: "An AI-powered chatbot that knows your property, answers guest questions 24/7, and speaks English, Italian, German, and French. Built into every guest guide.",
      cta: "Start free",
      demo: "Try the demo",
      imgAlt: "AI Concierge chatbot answering guest questions on a mobile device",
    },
    features: {
      badge: "What it can do",
      title: "An AI that actually knows your property",
      items: [
        { title: "Instant answers", desc: "Guests ask about Wi-Fi, check-in, parking, local tips. The AI responds in seconds, not hours." },
        { title: "Multilingual", desc: "Answers in the guest's language. English, Italian, German, French — automatically detected." },
        { title: "Property-aware", desc: "Knows your house rules, check-in times, Wi-Fi password, local recommendations. No generic responses." },
        { title: "24/7 availability", desc: "Works while you sleep. Early morning questions, late night arrivals — always covered." },
        { title: "Smart suggestions", desc: "Suggests relevant extras, local restaurants, transport options based on the conversation context." },
        { title: "Handoff to host", desc: "When the AI can't help, it notifies you and hands over the conversation seamlessly." },
      ],
    },
    howItWorks: {
      badge: "Get started in minutes",
      title: "Set up in 2 minutes, not 2 hours",
      steps: [
        { title: "Fill your guest guide", desc: "Add Wi-Fi, house rules, local tips, check-in instructions. The AI learns from this." },
        { title: "Share with guests", desc: "Each booking gets a unique guide link. Guests access it before, during, and after their stay." },
        { title: "Let the AI handle the rest", desc: "Common questions are answered instantly. You focus on hospitality, not messaging." },
      ],
    },
    builtFor: {
      badge: "Built for hosts",
      title: "No training needed, no extra cost",
      subtitle: "The AI concierge reads your guest guide and becomes an expert on your property. No configuration, no per-message fees.",
      items: [
        { title: "No training needed.", desc: "The AI reads your guest guide — that's its knowledge base." },
        { title: "No extra cost.", desc: "Included in Pro and Business plans. No per-message fees." },
        { title: "No hallucinations.", desc: "Answers only from your property data. If unsure, it says so." },
        { title: "Works everywhere.", desc: "Accessible from the guest guide link on any device, any browser." },
      ],
      imgAlt: "Guest using the AI concierge on their phone",
    },
    cta: {
      title: "Let your AI co-host handle the questions",
      subtitle: "Set up your guest guide in 2 minutes. The AI concierge is included on Pro and Business plans.",
      cta: "Create your guest guide",
      secondary: "See pricing",
    },
    faq: [
      { q: "How does the AI know about my property?", a: "It reads your guest guide — the same page your guests see. Wi-Fi password, house rules, check-in times, local tips. Whatever you add to the guide, the AI can answer about." },
      { q: "What languages does it support?", a: "English, Italian, German, and French. The AI detects the guest's language automatically and responds in kind. No configuration needed." },
      { q: "Can guests reach me directly?", a: "Yes. If the AI can't answer a question, it lets the guest know and notifies you via the inbox. You can jump into the conversation at any time." },
      { q: "Is the AI concierge included in the free plan?", a: "The guest guide is available on all plans. The AI concierge chatbot is included on Pro and Business plans. Free plan users see a contact form instead." },
      { q: "Does it work with WhatsApp?", a: "Not yet. Currently the AI concierge is available via the guest guide web page. WhatsApp integration is on our roadmap." },
      { q: "Can I customize the AI's responses?", a: "The AI generates responses based on your guest guide content. To customize answers, simply update your guest guide. The AI will immediately reflect the changes." },
    ],
  },
  it: {
    hero: {
      badge: "Concierge IA",
      title: "I tuoi ospiti ricevono risposte immediate, nella loro lingua",
      subtitle: "Un chatbot basato sull'intelligenza artificiale che conosce la tua struttura, risponde alle domande degli ospiti 24/7 e parla inglese, italiano, tedesco e francese. Integrato in ogni guida per gli ospiti.",
      cta: "Inizia gratis",
      demo: "Prova la demo",
      imgAlt: "Chatbot Concierge IA che risponde alle domande degli ospiti su dispositivo mobile",
    },
    features: {
      badge: "Cosa sa fare",
      title: "Un'IA che conosce davvero la tua struttura",
      items: [
        { title: "Risposte immediate", desc: "Gli ospiti chiedono del Wi-Fi, del check-in, del parcheggio, dei consigli locali. L'IA risponde in pochi secondi, non ore." },
        { title: "Multilingue", desc: "Risponde nella lingua dell'ospite. Inglese, italiano, tedesco, francese — rilevamento automatico." },
        { title: "Conosce la struttura", desc: "Conosce le regole della casa, gli orari di check-in, la password Wi-Fi, i consigli locali. Nessuna risposta generica." },
        { title: "Disponibile 24/7", desc: "Funziona mentre dormi. Domande al mattino presto, arrivi a tarda notte — sempre coperto." },
        { title: "Suggerimenti intelligenti", desc: "Suggerisce extra pertinenti, ristoranti locali, opzioni di trasporto in base al contesto della conversazione." },
        { title: "Passaggio all'host", desc: "Quando l'IA non riesce ad aiutare, ti notifica e trasferisce la conversazione senza interruzioni." },
      ],
    },
    howItWorks: {
      badge: "Inizia in pochi minuti",
      title: "Configurazione in 2 minuti, non 2 ore",
      steps: [
        { title: "Compila la guida ospiti", desc: "Aggiungi Wi-Fi, regole della casa, consigli locali, istruzioni per il check-in. L'IA impara da questo." },
        { title: "Condividi con gli ospiti", desc: "Ogni prenotazione riceve un link unico alla guida. Gli ospiti vi accedono prima, durante e dopo il soggiorno." },
        { title: "Lascia fare all'IA", desc: "Le domande comuni ricevono risposta immediata. Tu ti concentri sull'ospitalit\u00e0, non sui messaggi." },
      ],
    },
    builtFor: {
      badge: "Pensato per gli host",
      title: "Nessun addestramento necessario, nessun costo extra",
      subtitle: "Il concierge IA legge la tua guida ospiti e diventa un esperto della tua struttura. Nessuna configurazione, nessun costo per messaggio.",
      items: [
        { title: "Nessun addestramento.", desc: "L'IA legge la tua guida ospiti — quella \u00e8 la sua base di conoscenza." },
        { title: "Nessun costo extra.", desc: "Incluso nei piani Pro e Business. Nessun costo per messaggio." },
        { title: "Nessuna allucinazione.", desc: "Risponde solo dai dati della tua struttura. Se non \u00e8 sicuro, lo dice." },
        { title: "Funziona ovunque.", desc: "Accessibile dal link della guida ospiti su qualsiasi dispositivo e browser." },
      ],
      imgAlt: "Ospite che utilizza il concierge IA dal telefono",
    },
    cta: {
      title: "Lascia che il tuo co-host IA gestisca le domande",
      subtitle: "Configura la tua guida ospiti in 2 minuti. Il concierge IA \u00e8 incluso nei piani Pro e Business.",
      cta: "Crea la tua guida ospiti",
      secondary: "Vedi i prezzi",
    },
    faq: [
      { q: "Come fa l'IA a conoscere la mia struttura?", a: "Legge la tua guida ospiti — la stessa pagina che vedono i tuoi ospiti. Password Wi-Fi, regole della casa, orari di check-in, consigli locali. Tutto ci\u00f2 che aggiungi alla guida, l'IA pu\u00f2 rispondere." },
      { q: "Quali lingue supporta?", a: "Inglese, italiano, tedesco e francese. L'IA rileva automaticamente la lingua dell'ospite e risponde di conseguenza. Nessuna configurazione necessaria." },
      { q: "Gli ospiti possono contattarmi direttamente?", a: "S\u00ec. Se l'IA non riesce a rispondere, avvisa l'ospite e ti notifica tramite la posta in arrivo. Puoi intervenire nella conversazione in qualsiasi momento." },
      { q: "Il concierge IA \u00e8 incluso nel piano gratuito?", a: "La guida ospiti \u00e8 disponibile su tutti i piani. Il chatbot concierge IA \u00e8 incluso nei piani Pro e Business. Gli utenti del piano gratuito vedono un modulo di contatto." },
      { q: "Funziona con WhatsApp?", a: "Non ancora. Attualmente il concierge IA \u00e8 disponibile tramite la pagina web della guida ospiti. L'integrazione con WhatsApp \u00e8 nella nostra roadmap." },
      { q: "Posso personalizzare le risposte dell'IA?", a: "L'IA genera risposte basate sul contenuto della tua guida ospiti. Per personalizzare le risposte, aggiorna semplicemente la guida. L'IA riflett\u00e0 immediatamente le modifiche." },
    ],
  },
  de: {
    hero: {
      badge: "KI-Concierge",
      title: "Deine G\u00e4ste erhalten sofortige Antworten, in ihrer Sprache",
      subtitle: "Ein KI-Chatbot, der deine Unterkunft kennt, G\u00e4stefragen rund um die Uhr beantwortet und Englisch, Italienisch, Deutsch und Franz\u00f6sisch spricht. In jeden G\u00e4steleitfaden integriert.",
      cta: "Kostenlos starten",
      demo: "Demo testen",
      imgAlt: "KI-Concierge-Chatbot beantwortet G\u00e4stefragen auf einem Mobilger\u00e4t",
    },
    features: {
      badge: "Was er kann",
      title: "Eine KI, die deine Unterkunft wirklich kennt",
      items: [
        { title: "Sofortige Antworten", desc: "G\u00e4ste fragen nach WLAN, Check-in, Parkplatz, lokalen Tipps. Die KI antwortet in Sekunden, nicht Stunden." },
        { title: "Mehrsprachig", desc: "Antwortet in der Sprache des Gastes. Englisch, Italienisch, Deutsch, Franz\u00f6sisch — automatisch erkannt." },
        { title: "Kennt die Unterkunft", desc: "Kennt deine Hausregeln, Check-in-Zeiten, WLAN-Passwort, lokale Empfehlungen. Keine generischen Antworten." },
        { title: "24/7 verf\u00fcgbar", desc: "Funktioniert, w\u00e4hrend du schl\u00e4fst. Fr\u00fchmorgens Fragen, sp\u00e4tabends Ank\u00fcnfte — immer abgedeckt." },
        { title: "Intelligente Vorschl\u00e4ge", desc: "Schl\u00e4gt passende Extras, lokale Restaurants und Transportm\u00f6glichkeiten basierend auf dem Gespr\u00e4chskontext vor." },
        { title: "\u00dcbergabe an den Gastgeber", desc: "Wenn die KI nicht helfen kann, benachrichtigt sie dich und \u00fcbergibt das Gespr\u00e4ch nahtlos." },
      ],
    },
    howItWorks: {
      badge: "In Minuten startklar",
      title: "In 2 Minuten eingerichtet, nicht in 2 Stunden",
      steps: [
        { title: "G\u00e4steleitfaden ausf\u00fcllen", desc: "WLAN, Hausregeln, lokale Tipps, Check-in-Anweisungen hinzuf\u00fcgen. Die KI lernt daraus." },
        { title: "Mit G\u00e4sten teilen", desc: "Jede Buchung erh\u00e4lt einen einzigartigen Guide-Link. G\u00e4ste greifen vor, w\u00e4hrend und nach ihrem Aufenthalt darauf zu." },
        { title: "Die KI den Rest machen lassen", desc: "H\u00e4ufige Fragen werden sofort beantwortet. Du konzentrierst dich auf Gastfreundschaft, nicht auf Nachrichten." },
      ],
    },
    builtFor: {
      badge: "F\u00fcr Gastgeber gemacht",
      title: "Kein Training n\u00f6tig, keine Extrakosten",
      subtitle: "Der KI-Concierge liest deinen G\u00e4steleitfaden und wird zum Experten f\u00fcr deine Unterkunft. Keine Konfiguration, keine Kosten pro Nachricht.",
      items: [
        { title: "Kein Training n\u00f6tig.", desc: "Die KI liest deinen G\u00e4steleitfaden — das ist ihre Wissensbasis." },
        { title: "Keine Extrakosten.", desc: "In Pro- und Business-Pl\u00e4nen enthalten. Keine Kosten pro Nachricht." },
        { title: "Keine Halluzinationen.", desc: "Antwortet nur aus deinen Unterkunftsdaten. Bei Unsicherheit sagt sie es." },
        { title: "Funktioniert \u00fcberall.", desc: "\u00dcber den G\u00e4steleitfaden-Link auf jedem Ger\u00e4t und Browser zug\u00e4nglich." },
      ],
      imgAlt: "Gast nutzt den KI-Concierge auf dem Handy",
    },
    cta: {
      title: "Lass deinen KI-Co-Host die Fragen beantworten",
      subtitle: "Richte deinen G\u00e4steleitfaden in 2 Minuten ein. Der KI-Concierge ist in Pro- und Business-Pl\u00e4nen enthalten.",
      cta: "G\u00e4steleitfaden erstellen",
      secondary: "Preise ansehen",
    },
    faq: [
      { q: "Woher wei\u00df die KI \u00fcber meine Unterkunft Bescheid?", a: "Sie liest deinen G\u00e4steleitfaden — dieselbe Seite, die deine G\u00e4ste sehen. WLAN-Passwort, Hausregeln, Check-in-Zeiten, lokale Tipps. Was auch immer du zum Leitfaden hinzuf\u00fcgst, die KI kann dar\u00fcber antworten." },
      { q: "Welche Sprachen werden unterst\u00fctzt?", a: "Englisch, Italienisch, Deutsch und Franz\u00f6sisch. Die KI erkennt die Sprache des Gastes automatisch und antwortet entsprechend. Keine Konfiguration erforderlich." },
      { q: "K\u00f6nnen G\u00e4ste mich direkt erreichen?", a: "Ja. Wenn die KI eine Frage nicht beantworten kann, informiert sie den Gast und benachrichtigt dich \u00fcber den Posteingang. Du kannst jederzeit in das Gespr\u00e4ch einsteigen." },
      { q: "Ist der KI-Concierge im kostenlosen Plan enthalten?", a: "Der G\u00e4steleitfaden ist in allen Pl\u00e4nen verf\u00fcgbar. Der KI-Concierge-Chatbot ist in Pro- und Business-Pl\u00e4nen enthalten. Nutzer des kostenlosen Plans sehen stattdessen ein Kontaktformular." },
      { q: "Funktioniert es mit WhatsApp?", a: "Noch nicht. Derzeit ist der KI-Concierge \u00fcber die G\u00e4steleitfaden-Webseite verf\u00fcgbar. Die WhatsApp-Integration steht auf unserer Roadmap." },
      { q: "Kann ich die Antworten der KI anpassen?", a: "Die KI generiert Antworten basierend auf dem Inhalt deines G\u00e4steleitfadens. Um Antworten anzupassen, aktualisiere einfach deinen Leitfaden. Die KI spiegelt die \u00c4nderungen sofort wider." },
    ],
  },
  fr: {
    hero: {
      badge: "Concierge IA",
      title: "Vos voyageurs re\u00e7oivent des r\u00e9ponses instantan\u00e9es, dans leur langue",
      subtitle: "Un chatbot aliment\u00e9 par l'IA qui conna\u00eet votre h\u00e9bergement, r\u00e9pond aux questions des voyageurs 24h/24 et parle anglais, italien, allemand et fran\u00e7ais. Int\u00e9gr\u00e9 \u00e0 chaque guide voyageur.",
      cta: "Commencer gratuitement",
      demo: "Essayer la d\u00e9mo",
      imgAlt: "Chatbot Concierge IA r\u00e9pondant aux questions des voyageurs sur mobile",
    },
    features: {
      badge: "Ce qu'il sait faire",
      title: "Une IA qui conna\u00eet vraiment votre h\u00e9bergement",
      items: [
        { title: "R\u00e9ponses instantan\u00e9es", desc: "Les voyageurs posent des questions sur le Wi-Fi, le check-in, le parking, les bons plans locaux. L'IA r\u00e9pond en quelques secondes, pas en heures." },
        { title: "Multilingue", desc: "R\u00e9pond dans la langue du voyageur. Anglais, italien, allemand, fran\u00e7ais — d\u00e9tection automatique." },
        { title: "Conna\u00eet l'h\u00e9bergement", desc: "Conna\u00eet vos r\u00e8gles, horaires de check-in, mot de passe Wi-Fi, recommandations locales. Aucune r\u00e9ponse g\u00e9n\u00e9rique." },
        { title: "Disponible 24h/24", desc: "Fonctionne pendant que vous dormez. Questions t\u00f4t le matin, arriv\u00e9es tardives — toujours couvert." },
        { title: "Suggestions intelligentes", desc: "Sugg\u00e8re des extras pertinents, restaurants locaux, options de transport en fonction du contexte de la conversation." },
        { title: "Transfert \u00e0 l'h\u00f4te", desc: "Quand l'IA ne peut pas aider, elle vous notifie et transf\u00e8re la conversation en douceur." },
      ],
    },
    howItWorks: {
      badge: "Pr\u00eat en quelques minutes",
      title: "Configuration en 2 minutes, pas en 2 heures",
      steps: [
        { title: "Remplissez votre guide voyageur", desc: "Ajoutez le Wi-Fi, les r\u00e8gles, les bons plans locaux, les instructions de check-in. L'IA apprend \u00e0 partir de cela." },
        { title: "Partagez avec les voyageurs", desc: "Chaque r\u00e9servation re\u00e7oit un lien unique vers le guide. Les voyageurs y acc\u00e8dent avant, pendant et apr\u00e8s leur s\u00e9jour." },
        { title: "Laissez l'IA g\u00e9rer le reste", desc: "Les questions courantes re\u00e7oivent une r\u00e9ponse instantan\u00e9e. Vous vous concentrez sur l'hospitalit\u00e9, pas sur la messagerie." },
      ],
    },
    builtFor: {
      badge: "Con\u00e7u pour les h\u00f4tes",
      title: "Aucune formation n\u00e9cessaire, aucun co\u00fbt suppl\u00e9mentaire",
      subtitle: "Le concierge IA lit votre guide voyageur et devient un expert de votre h\u00e9bergement. Aucune configuration, aucun frais par message.",
      items: [
        { title: "Aucune formation.", desc: "L'IA lit votre guide voyageur — c'est sa base de connaissances." },
        { title: "Aucun co\u00fbt suppl\u00e9mentaire.", desc: "Inclus dans les forfaits Pro et Business. Aucun frais par message." },
        { title: "Aucune hallucination.", desc: "R\u00e9pond uniquement \u00e0 partir des donn\u00e9es de votre h\u00e9bergement. En cas de doute, elle le dit." },
        { title: "Fonctionne partout.", desc: "Accessible depuis le lien du guide voyageur sur tout appareil et navigateur." },
      ],
      imgAlt: "Voyageur utilisant le concierge IA sur son t\u00e9l\u00e9phone",
    },
    cta: {
      title: "Laissez votre co-h\u00f4te IA g\u00e9rer les questions",
      subtitle: "Configurez votre guide voyageur en 2 minutes. Le concierge IA est inclus dans les forfaits Pro et Business.",
      cta: "Cr\u00e9er votre guide voyageur",
      secondary: "Voir les tarifs",
    },
    faq: [
      { q: "Comment l'IA conna\u00eet-elle mon h\u00e9bergement ?", a: "Elle lit votre guide voyageur — la m\u00eame page que vos voyageurs voient. Mot de passe Wi-Fi, r\u00e8gles de la maison, horaires de check-in, bons plans locaux. Tout ce que vous ajoutez au guide, l'IA peut en parler." },
      { q: "Quelles langues sont support\u00e9es ?", a: "Anglais, italien, allemand et fran\u00e7ais. L'IA d\u00e9tecte automatiquement la langue du voyageur et r\u00e9pond en cons\u00e9quence. Aucune configuration n\u00e9cessaire." },
      { q: "Les voyageurs peuvent-ils me contacter directement ?", a: "Oui. Si l'IA ne peut pas r\u00e9pondre, elle informe le voyageur et vous notifie via la messagerie. Vous pouvez intervenir dans la conversation \u00e0 tout moment." },
      { q: "Le concierge IA est-il inclus dans le forfait gratuit ?", a: "Le guide voyageur est disponible sur tous les forfaits. Le chatbot concierge IA est inclus dans les forfaits Pro et Business. Les utilisateurs du forfait gratuit voient un formulaire de contact." },
      { q: "Fonctionne-t-il avec WhatsApp ?", a: "Pas encore. Actuellement, le concierge IA est disponible via la page web du guide voyageur. L'int\u00e9gration WhatsApp est dans notre feuille de route." },
      { q: "Puis-je personnaliser les r\u00e9ponses de l'IA ?", a: "L'IA g\u00e9n\u00e8re des r\u00e9ponses bas\u00e9es sur le contenu de votre guide voyageur. Pour personnaliser les r\u00e9ponses, mettez simplement \u00e0 jour votre guide. L'IA refl\u00e8tera imm\u00e9diatement les modifications." },
    ],
  },
};

const featureIcons = [
  <Zap key="zap" size={20} className="text-primary" />,
  <Globe key="globe" size={20} className="text-primary" />,
  <BedDouble key="bed" size={20} className="text-primary" />,
  <Clock key="clock" size={20} className="text-primary" />,
  <Sparkles key="sparkles" size={20} className="text-primary" />,
  <MessageCircle key="msg" size={20} className="text-primary" />,
];

const stepIcons = [
  <ClipboardList key="clipboard" size={24} className="text-primary" />,
  <Share2 key="share" size={24} className="text-primary" />,
  <Bot key="bot" size={24} className="text-primary" />,
];

const builtForIcons = [
  <ClipboardList key="clipboard" size={18} />,
  <CreditCard key="credit" size={18} />,
  <ShieldCheck key="shield" size={18} />,
  <Smartphone key="phone" size={18} />,
];

export function AIConciergeContent({ locale = "en" }: { locale?: Locale }) {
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
      <BreadcrumbSchema items={[{ name: "Home", href: "/" }, { name: "Features", href: "/features" }, { name: "AI Concierge", href: "/features/ai-concierge" }]} />
      <FeatureSchema name="AI Concierge" description="24/7 AI guest chat in any language." featureList="AI chat, Multilingual, Auto-translation, Local tips, House rules" />
      <MarketingNav locale={locale} />

      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        visual={
          <PhoneMockup>
            <div className="p-5 pt-10 space-y-3 bg-background h-full">
              {/* Concierge chat mock */}
              <div className="flex items-center gap-2 pb-3 border-b border-border">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <Bot size={14} className="text-primary" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-foreground">AI Concierge</div>
                  <div className="text-[10px] text-muted-foreground">Casa Galati</div>
                </div>
              </div>
              <div className="space-y-2.5">
                <div className="flex justify-end">
                  <div className="bg-primary text-primary-foreground text-[11px] rounded-2xl rounded-br-md px-3 py-1.5 max-w-[78%]">
                    What&apos;s the Wi-Fi password?
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="bg-muted text-foreground text-[11px] rounded-2xl rounded-bl-md px-3 py-1.5 max-w-[82%] leading-relaxed">
                    The Wi-Fi network is <strong>CasaGalati-Guest</strong> and the password is <strong>welcome2026</strong>. Enjoy! 🌐
                  </div>
                </div>
                <div className="flex justify-end">
                  <div className="bg-primary text-primary-foreground text-[11px] rounded-2xl rounded-br-md px-3 py-1.5 max-w-[78%]">
                    Where can I eat nearby?
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="bg-muted text-foreground text-[11px] rounded-2xl rounded-bl-md px-3 py-1.5 max-w-[82%] leading-relaxed">
                    The host recommends <strong>Trattoria da Mario</strong> (5 min walk, best pasta) and <strong>Osteria del Borgo</strong> (wine bar, opens 18:00). 🍝
                  </div>
                </div>
                <div className="flex justify-end">
                  <div className="bg-primary text-primary-foreground text-[11px] rounded-2xl rounded-br-md px-3 py-1.5 max-w-[78%]">
                    A che ora è il check-out?
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="bg-muted text-foreground text-[11px] rounded-2xl rounded-bl-md px-3 py-1.5 max-w-[82%] leading-relaxed">
                    Il check-out è entro le <strong>11:00</strong>. Se hai bisogno di un late check-out, posso chiedere al gestore! 🕐
                  </div>
                </div>
              </div>
            </div>
          </PhoneMockup>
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

      <FeatureBuiltFor
        badge={t.builtFor.badge}
        title={t.builtFor.title}
        subtitle={t.builtFor.subtitle}
        image="/images/mission-property.jpg"
        imageAlt={t.builtFor.imgAlt}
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
