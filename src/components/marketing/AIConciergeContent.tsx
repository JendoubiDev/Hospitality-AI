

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
      subtitle: "AI chatbot that knows your property and answers guest questions 24/7 in 4 languages.",
      cta: "Start free",
      demo: "Try the demo",
      imgAlt: "AI Concierge chatbot answering guest questions on a mobile device",
    },
    features: {
      badge: "What it can do",
      title: "An AI that actually knows your property",
      items: [
        { title: "Instant answers", desc: "Wi-Fi, check-in, parking, tips — answered in seconds." },
        { title: "Multilingual", desc: "EN, IT, DE, FR — auto-detected." },
        { title: "Property-aware", desc: "Knows your rules, Wi-Fi, tips. No generic responses." },
        { title: "24/7 availability", desc: "Works while you sleep." },
        { title: "Smart suggestions", desc: "Recommends extras, restaurants, transport contextually." },
        { title: "Handoff to host", desc: "Notifies you when the AI can't help." },
      ],
    },
    howItWorks: {
      badge: "Get started in minutes",
      title: "Set up in 2 minutes, not 2 hours",
      steps: [
        { title: "Fill your guest guide", desc: "Wi-Fi, rules, tips, check-in. The AI learns from this." },
        { title: "Share with guests", desc: "Each booking gets a unique guide link." },
        { title: "Let the AI handle the rest", desc: "Common questions answered instantly." },
      ],
    },
    builtFor: {
      badge: "Built for hosts",
      title: "No training needed, no extra cost",
      subtitle: "The AI reads your guest guide and becomes your property expert. No config, no per-message fees.",
      items: [
        { title: "No training needed.", desc: "The AI reads your guest guide." },
        { title: "No extra cost.", desc: "Included in Pro and Business plans." },
        { title: "No hallucinations.", desc: "Answers only from your property data." },
        { title: "Works everywhere.", desc: "Any device, any browser." },
      ],
      imgAlt: "Guest using the AI concierge on their phone",
    },
    cta: {
      title: "Let your AI co-host handle the questions",
      subtitle: "AI concierge included on Pro and Business plans.",
      cta: "Create your guest guide",
      secondary: "See pricing",
    },
    faq: [
      { q: "How does the AI know about my property?", a: "It reads your guest guide — Wi-Fi, rules, tips. Whatever you add, the AI can answer about." },
      { q: "What languages does it support?", a: "English, Italian, German, and French. Language is auto-detected." },
      { q: "Can guests reach me directly?", a: "Yes. If the AI can't answer, it notifies you. You can jump in anytime." },
      { q: "Is it included in the free plan?", a: "The guest guide is free. The AI chatbot is on Pro and Business. Free plan shows a contact form." },
      { q: "Does it work with WhatsApp?", a: "Not yet. Available via the guest guide web page. WhatsApp is on our roadmap." },
      { q: "Can I customize the AI's responses?", a: "Update your guest guide and the AI reflects changes immediately." },
    ],
  },
  it: {
    hero: {
      badge: "Concierge IA",
      title: "I tuoi ospiti ricevono risposte immediate, nella loro lingua",
      subtitle: "Chatbot IA che conosce la tua struttura e risponde 24/7 in 4 lingue.",
      cta: "Inizia gratis",
      demo: "Prova la demo",
      imgAlt: "Chatbot Concierge IA su dispositivo mobile",
    },
    features: {
      badge: "Cosa sa fare",
      title: "Un'IA che conosce davvero la tua struttura",
      items: [
        { title: "Risposte immediate", desc: "Wi-Fi, check-in, parcheggio, consigli — in pochi secondi." },
        { title: "Multilingue", desc: "EN, IT, DE, FR — rilevamento automatico." },
        { title: "Conosce la struttura", desc: "Regole, Wi-Fi, consigli. Nessuna risposta generica." },
        { title: "Disponibile 24/7", desc: "Funziona mentre dormi." },
        { title: "Suggerimenti intelligenti", desc: "Extra, ristoranti, trasporti in base al contesto." },
        { title: "Passaggio all'host", desc: "Ti notifica quando l'IA non pu\u00f2 aiutare." },
      ],
    },
    howItWorks: {
      badge: "Inizia in pochi minuti",
      title: "Configurazione in 2 minuti, non 2 ore",
      steps: [
        { title: "Compila la guida ospiti", desc: "Wi-Fi, regole, consigli, check-in. L'IA impara da questo." },
        { title: "Condividi con gli ospiti", desc: "Ogni prenotazione riceve un link unico alla guida." },
        { title: "Lascia fare all'IA", desc: "Domande comuni, risposte immediate." },
      ],
    },
    builtFor: {
      badge: "Pensato per gli host",
      title: "Nessun addestramento, nessun costo extra",
      subtitle: "L'IA legge la tua guida ospiti e diventa esperta della tua struttura. Nessun costo per messaggio.",
      items: [
        { title: "Nessun addestramento.", desc: "L'IA legge la tua guida ospiti." },
        { title: "Nessun costo extra.", desc: "Incluso nei piani Pro e Business." },
        { title: "Nessuna allucinazione.", desc: "Risponde solo dai dati della struttura." },
        { title: "Funziona ovunque.", desc: "Qualsiasi dispositivo e browser." },
      ],
      imgAlt: "Ospite che usa il concierge IA dal telefono",
    },
    cta: {
      title: "Lascia che il co-host IA gestisca le domande",
      subtitle: "Concierge IA incluso nei piani Pro e Business.",
      cta: "Crea la tua guida ospiti",
      secondary: "Vedi i prezzi",
    },
    faq: [
      { q: "Come fa l'IA a conoscere la mia struttura?", a: "Legge la guida ospiti — Wi-Fi, regole, consigli. Ci\u00f2 che aggiungi, l'IA pu\u00f2 rispondere." },
      { q: "Quali lingue supporta?", a: "Inglese, italiano, tedesco e francese. Lingua rilevata automaticamente." },
      { q: "Gli ospiti possono contattarmi?", a: "S\u00ec. Se l'IA non risponde, ti notifica. Puoi intervenire in qualsiasi momento." },
      { q: "\u00c8 incluso nel piano gratuito?", a: "La guida \u00e8 gratuita. Il chatbot IA \u00e8 su Pro e Business. Il piano gratuito mostra un modulo di contatto." },
      { q: "Funziona con WhatsApp?", a: "Non ancora. Disponibile via guida ospiti web. WhatsApp nella roadmap." },
      { q: "Posso personalizzare le risposte?", a: "Aggiorna la guida ospiti e l'IA riflette le modifiche subito." },
    ],
  },
  de: {
    hero: {
      badge: "KI-Concierge",
      title: "Deine G\u00e4ste erhalten sofortige Antworten, in ihrer Sprache",
      subtitle: "KI-Chatbot, der deine Unterkunft kennt und G\u00e4stefragen 24/7 in 4 Sprachen beantwortet.",
      cta: "Kostenlos starten",
      demo: "Demo testen",
      imgAlt: "KI-Concierge-Chatbot auf Mobilger\u00e4t",
    },
    features: {
      badge: "Was er kann",
      title: "Eine KI, die deine Unterkunft wirklich kennt",
      items: [
        { title: "Sofortige Antworten", desc: "WLAN, Check-in, Parkplatz, Tipps — in Sekunden." },
        { title: "Mehrsprachig", desc: "EN, IT, DE, FR — automatisch erkannt." },
        { title: "Kennt die Unterkunft", desc: "Regeln, WLAN, Tipps. Keine generischen Antworten." },
        { title: "24/7 verf\u00fcgbar", desc: "Funktioniert, w\u00e4hrend du schl\u00e4fst." },
        { title: "Intelligente Vorschl\u00e4ge", desc: "Extras, Restaurants, Transport kontextbezogen." },
        { title: "\u00dcbergabe an Gastgeber", desc: "Benachrichtigt dich, wenn die KI nicht helfen kann." },
      ],
    },
    howItWorks: {
      badge: "In Minuten startklar",
      title: "In 2 Minuten eingerichtet, nicht 2 Stunden",
      steps: [
        { title: "G\u00e4steleitfaden ausf\u00fcllen", desc: "WLAN, Regeln, Tipps, Check-in. Die KI lernt daraus." },
        { title: "Mit G\u00e4sten teilen", desc: "Jede Buchung erh\u00e4lt einen einzigartigen Guide-Link." },
        { title: "KI den Rest machen lassen", desc: "H\u00e4ufige Fragen sofort beantwortet." },
      ],
    },
    builtFor: {
      badge: "F\u00fcr Gastgeber gemacht",
      title: "Kein Training n\u00f6tig, keine Extrakosten",
      subtitle: "Die KI liest deinen G\u00e4steleitfaden und wird Experte. Keine Kosten pro Nachricht.",
      items: [
        { title: "Kein Training n\u00f6tig.", desc: "Die KI liest deinen G\u00e4steleitfaden." },
        { title: "Keine Extrakosten.", desc: "In Pro und Business enthalten." },
        { title: "Keine Halluzinationen.", desc: "Antwortet nur aus deinen Daten." },
        { title: "Funktioniert \u00fcberall.", desc: "Jedes Ger\u00e4t, jeder Browser." },
      ],
      imgAlt: "Gast nutzt KI-Concierge auf dem Handy",
    },
    cta: {
      title: "Lass den KI-Co-Host die Fragen beantworten",
      subtitle: "KI-Concierge in Pro und Business enthalten.",
      cta: "G\u00e4steleitfaden erstellen",
      secondary: "Preise ansehen",
    },
    faq: [
      { q: "Woher kennt die KI meine Unterkunft?", a: "Sie liest den G\u00e4steleitfaden — WLAN, Regeln, Tipps. Was du hinzuf\u00fcgst, kann sie beantworten." },
      { q: "Welche Sprachen?", a: "Englisch, Italienisch, Deutsch und Franz\u00f6sisch. Sprache wird automatisch erkannt." },
      { q: "K\u00f6nnen G\u00e4ste mich direkt erreichen?", a: "Ja. Wenn die KI nicht antworten kann, benachrichtigt sie dich. Du kannst jederzeit einsteigen." },
      { q: "Im kostenlosen Plan enthalten?", a: "Der Leitfaden ist kostenlos. Der KI-Chatbot ist in Pro und Business. Kostenloser Plan zeigt Kontaktformular." },
      { q: "Funktioniert es mit WhatsApp?", a: "Noch nicht. Verf\u00fcgbar \u00fcber die Guide-Webseite. WhatsApp steht auf der Roadmap." },
      { q: "Kann ich die Antworten anpassen?", a: "Aktualisiere den Leitfaden und die KI spiegelt \u00c4nderungen sofort wider." },
    ],
  },
  fr: {
    hero: {
      badge: "Concierge IA",
      title: "Vos voyageurs re\u00e7oivent des r\u00e9ponses instantan\u00e9es, dans leur langue",
      subtitle: "Chatbot IA qui conna\u00eet votre h\u00e9bergement et r\u00e9pond 24/7 en 4 langues.",
      cta: "Commencer gratuitement",
      demo: "Essayer la d\u00e9mo",
      imgAlt: "Chatbot Concierge IA sur mobile",
    },
    features: {
      badge: "Ce qu'il sait faire",
      title: "Une IA qui conna\u00eet vraiment votre h\u00e9bergement",
      items: [
        { title: "R\u00e9ponses instantan\u00e9es", desc: "Wi-Fi, check-in, parking, bons plans — en secondes." },
        { title: "Multilingue", desc: "EN, IT, DE, FR — d\u00e9tection automatique." },
        { title: "Conna\u00eet l'h\u00e9bergement", desc: "R\u00e8gles, Wi-Fi, recommandations. Aucune r\u00e9ponse g\u00e9n\u00e9rique." },
        { title: "Disponible 24h/24", desc: "Fonctionne pendant que vous dormez." },
        { title: "Suggestions intelligentes", desc: "Extras, restaurants, transport selon le contexte." },
        { title: "Transfert \u00e0 l'h\u00f4te", desc: "Vous notifie quand l'IA ne peut pas aider." },
      ],
    },
    howItWorks: {
      badge: "Pr\u00eat en quelques minutes",
      title: "Configuration en 2 minutes, pas 2 heures",
      steps: [
        { title: "Remplissez votre guide", desc: "Wi-Fi, r\u00e8gles, bons plans, check-in. L'IA apprend." },
        { title: "Partagez avec les voyageurs", desc: "Chaque r\u00e9servation re\u00e7oit un lien unique." },
        { title: "Laissez l'IA g\u00e9rer", desc: "Questions courantes, r\u00e9ponses instantan\u00e9es." },
      ],
    },
    builtFor: {
      badge: "Con\u00e7u pour les h\u00f4tes",
      title: "Aucune formation, aucun co\u00fbt suppl\u00e9mentaire",
      subtitle: "L'IA lit votre guide voyageur et devient experte. Aucun frais par message.",
      items: [
        { title: "Aucune formation.", desc: "L'IA lit votre guide voyageur." },
        { title: "Aucun co\u00fbt suppl\u00e9mentaire.", desc: "Inclus dans Pro et Business." },
        { title: "Aucune hallucination.", desc: "R\u00e9pond uniquement depuis vos donn\u00e9es." },
        { title: "Fonctionne partout.", desc: "Tout appareil, tout navigateur." },
      ],
      imgAlt: "Voyageur utilisant le concierge IA sur son t\u00e9l\u00e9phone",
    },
    cta: {
      title: "Laissez votre co-h\u00f4te IA g\u00e9rer les questions",
      subtitle: "Concierge IA inclus dans les forfaits Pro et Business.",
      cta: "Cr\u00e9er votre guide voyageur",
      secondary: "Voir les tarifs",
    },
    faq: [
      { q: "Comment l'IA conna\u00eet mon h\u00e9bergement ?", a: "Elle lit le guide voyageur — Wi-Fi, r\u00e8gles, bons plans. Ce que vous ajoutez, l'IA peut en parler." },
      { q: "Quelles langues ?", a: "Anglais, italien, allemand et fran\u00e7ais. Langue d\u00e9tect\u00e9e automatiquement." },
      { q: "Les voyageurs peuvent me contacter ?", a: "Oui. Si l'IA ne peut pas r\u00e9pondre, elle vous notifie. Vous intervenez quand vous voulez." },
      { q: "Inclus dans le forfait gratuit ?", a: "Le guide est gratuit. Le chatbot IA est sur Pro et Business. Le plan gratuit affiche un formulaire." },
      { q: "Fonctionne avec WhatsApp ?", a: "Pas encore. Disponible via le guide web. WhatsApp dans la feuille de route." },
      { q: "Puis-je personnaliser les r\u00e9ponses ?", a: "Mettez \u00e0 jour le guide et l'IA refl\u00e8te les modifications imm\u00e9diatement." },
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
