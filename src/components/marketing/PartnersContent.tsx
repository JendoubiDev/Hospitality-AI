"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { FeatureStats } from "@/components/ui/feature-stats";
import { cn } from "@/lib/utils";
import {
  ArrowRight, Check, Copy, Share2, DollarSign, Users,
  MessageCircle, Globe, Building2, Handshake, Calendar,
  Sparkles, Lock,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

/* ─── TRANSLATIONS ─── */
const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; ctaBusiness: string };
  paths: { referral: { tab: string; badge: string; title: string; desc: string; features: string[] }; solution: { tab: string; badge: string; title: string; desc: string; features: string[] }; integration: { badge: string; title: string; desc: string; smartLock: string; cta: string } };
  calc: { badge: string; title: string; desc: string; referrals: string; mix: string; mixHint: string; monthly: string; annual: string; cta: string };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  stats: { items: { value: string; label: string }[] };
  who: { badge: string; title: string; personas: string[] };
  form: { title: string; desc: string; name: string; namePlaceholder: string; email: string; emailPlaceholder: string; website: string; websiteOptional: string; websitePlaceholder: string; submitting: string; submit: string; error: string };
  success: { title: string; desc: string; linkLabel: string; shareLabel: string; whatsapp: string; emailShare: string; whatsappMsg: string; emailSubject: string; emailBody: string; emailSign: string };
  solution: { title: string; desc: string; cta: string; calendly: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "Partner Program",
      title: "Grow with Bedly",
      subtitle: "Whether you're an individual recommending Bedly or a business serving hospitality owners — there's a partnership for you.",
      cta: "Become a referral partner",
      ctaBusiness: "Become a solution partner",
    },
    paths: {
      referral: {
        tab: "Referral Partner",
        badge: "For individuals",
        title: "Share Bedly, earn 20%",
        desc: "Recommend Bedly to B&B owners and earn 20% recurring commission for 12 months on every referral that subscribes.",
        features: [
          "20% recurring commission for 12 months",
          "No limit on referrals",
          "Self-service signup — start in 2 minutes",
          "Monthly earnings reports by email",
          "Share via link, WhatsApp, email, or in person",
          "Free to join, no commitments",
        ],
      },
      solution: {
        tab: "Solution Partner",
        badge: "For businesses",
        title: "Offer Bedly to your clients",
        desc: "You already work with hospitality owners — cleaning companies, accountants, photographers, property managers. Offer them a tool that makes them autonomous.",
        features: [
          "25% recurring commission for 12 months",
          "Bonus €100 after 10 conversions",
          "Dedicated partner code and tracking",
          "Co-branded marketing materials",
          "Priority onboarding for your clients",
          "Dedicated partner manager",
        ],
      },
      integration: {
        badge: "Integration Partner",
        title: "Build on Bedly",
        desc: "Connect your product to Bedly's ecosystem. We're starting with smart lock integrations.",
        smartLock: "Smart lock integration — Beta",
        cta: "Contact us to discuss",
      },
    },
    calc: {
      badge: "Earnings calculator",
      title: "See how much you can earn",
      desc: "Adjust the slider to see your potential earnings. Commissions are paid monthly for 12 months per referral.",
      referrals: "Number of referrals",
      mix: "Pro vs Business mix",
      mixHint: "Your referrals may subscribe to Pro (€59/mo) or Business (€99/mo). This slider estimates the split.",
      monthly: "Monthly earnings",
      annual: "Annual earnings",
      cta: "Start earning",
    },
    howItWorks: {
      badge: "How it works",
      title: "Three steps to earning",
      steps: [
        { title: "Sign up & get your link", desc: "Fill out a quick form. You'll receive your unique referral link by email — no account needed." },
        { title: "Share with B&B owners", desc: "Recommend Bedly via your blog, social media, email, WhatsApp, or in person." },
        { title: "Earn every month", desc: "When a referral subscribes, you earn a commission every month for 12 months." },
      ],
    },
    stats: {
      items: [
        { value: "25%", label: "Max commission" },
        { value: "12", label: "Months per referral" },
        { value: "€0", label: "Signup fee" },
        { value: "∞", label: "Referral limit" },
      ],
    },
    who: { badge: "Who partners with us", title: "Perfect for anyone who works with hospitality owners", personas: ["Cleaning companies", "Property managers", "Accountants", "Photographers", "Web agencies", "Travel bloggers", "Real estate agents", "Interior designers", "Tourism boards", "Hospitality consultants"] },
    form: { title: "Join as Referral Partner", desc: "Free to join. No commitments. You could be earning by tomorrow.", name: "Your name *", namePlaceholder: "Maria Rossi", email: "Email *", emailPlaceholder: "you@example.com", website: "Website or social", websiteOptional: "(optional)", websitePlaceholder: "https://yourblog.com", submitting: "Creating your link...", submit: "Get my referral link", error: "Something went wrong" },
    success: { title: "You're in!", desc: "Your referral link is ready. We also sent it to your email.", linkLabel: "Your referral link", shareLabel: "Quick share", whatsapp: "Share on WhatsApp", emailShare: "Share via Email", whatsappMsg: "I've been using Bedly for my B&B — it's great for direct bookings. Try it free:", emailSubject: "Check out Bedly for your B&B", emailBody: "Hi,\n\nI wanted to share Bedly with you — it's a booking system built for small B&Bs. You can set up a booking page in 15 minutes and start getting direct bookings.\n\nTry it free:", emailSign: "\n\nBest regards" },
    solution: { title: "Become a Solution Partner", desc: "Let's discuss how Bedly can help your clients. Book a 15-minute call.", cta: "Book a call", calendly: "Or email us at hello@bedly.io" },
    faq: [
      { q: "What's the difference between Referral and Solution Partner?", a: "Referral partners share a link and earn 20%. Solution partners work with hospitality businesses and earn 25% + a €100 bonus after 10 conversions. They also get co-branded materials and dedicated support." },
      { q: "How much can I earn?", a: "Referral: 20% recurring for 12 months. A single Pro referral earns €141.60/year. Solution: 25% recurring + €100 bonus after 10 conversions. 10 referrals can earn over €2,100/year." },
      { q: "When do I get paid?", a: "Monthly, by bank transfer, once your balance reaches €50." },
      { q: "Is there a limit on referrals?", a: "No limit for either tier. The more you refer, the more you earn." },
      { q: "What if a referral cancels?", a: "Your commission stops when they cancel their subscription." },
      { q: "Do I need a website?", a: "No. You can share your link via WhatsApp, email, social media, or in person." },
      { q: "What's the Integration Partner program?", a: "For companies that want to connect their product to Bedly via API. We're currently in beta with smart lock integrations. Contact us to discuss." },
    ],
  },
  it: {
    hero: { badge: "Programma Partner", title: "Cresci con Bedly", subtitle: "Che tu sia un individuo che consiglia Bedly o un'azienda che lavora con proprietari di strutture — c'è una partnership per te.", cta: "Diventa referral partner", ctaBusiness: "Diventa solution partner" },
    paths: {
      referral: { tab: "Referral Partner", badge: "Per individui", title: "Condividi Bedly, guadagna il 20%", desc: "Consiglia Bedly ai proprietari di B&B e guadagna il 20% di commissione ricorrente per 12 mesi su ogni referral che si abbona.", features: ["20% commissione ricorrente per 12 mesi", "Nessun limite ai referral", "Iscrizione self-service — inizia in 2 minuti", "Report guadagni mensili via email", "Condividi via link, WhatsApp, email o di persona", "Iscrizione gratuita, nessun impegno"] },
      solution: { tab: "Solution Partner", badge: "Per aziende", title: "Offri Bedly ai tuoi clienti", desc: "Lavori già con proprietari di strutture — imprese di pulizie, commercialisti, fotografi, property manager. Offri loro uno strumento che li rende autonomi.", features: ["25% commissione ricorrente per 12 mesi", "Bonus €100 dopo 10 conversioni", "Codice partner dedicato con tracking", "Materiali marketing co-branded", "Onboarding prioritario per i tuoi clienti", "Partner manager dedicato"] },
      integration: { badge: "Integration Partner", title: "Integra con Bedly", desc: "Collega il tuo prodotto all'ecosistema Bedly. Stiamo iniziando con le integrazioni serrature smart.", smartLock: "Integrazione serratura smart — Beta", cta: "Contattaci per discuterne" },
    },
    calc: { badge: "Calcolatore guadagni", title: "Scopri quanto puoi guadagnare", desc: "Regola il cursore per vedere i tuoi guadagni potenziali. Le commissioni vengono pagate mensilmente per 12 mesi.", referrals: "Numero di referral", mix: "Mix Pro e Business", mixHint: "I tuoi referral possono abbonarsi a Pro (€59/mese) o Business (€99/mese). Questo cursore stima la distribuzione.", monthly: "Guadagno mensile", annual: "Guadagno annuale", cta: "Inizia a guadagnare" },
    howItWorks: { badge: "Come funziona", title: "Tre passi per guadagnare", steps: [{ title: "Iscriviti e ottieni il link", desc: "Compila un breve modulo. Riceverai il tuo link referral unico via email." }, { title: "Condividi con i proprietari", desc: "Consiglia Bedly tramite il tuo blog, social media, email, WhatsApp o di persona." }, { title: "Guadagna ogni mese", desc: "Quando un referral si abbona, guadagni una commissione ogni mese per 12 mesi." }] },
    stats: { items: [{ value: "25%", label: "Commissione massima" }, { value: "12", label: "Mesi per referral" }, { value: "€0", label: "Costo iscrizione" }, { value: "∞", label: "Limite referral" }] },
    who: { badge: "Chi collabora con noi", title: "Perfetto per chi lavora con proprietari di strutture", personas: ["Imprese di pulizie", "Property manager", "Commercialisti", "Fotografi", "Web agency", "Travel blogger", "Agenti immobiliari", "Interior designer", "Enti del turismo", "Consulenti alberghieri"] },
    form: { title: "Iscriviti come Referral Partner", desc: "Iscrizione gratuita. Nessun impegno.", name: "Il tuo nome *", namePlaceholder: "Maria Rossi", email: "Email *", emailPlaceholder: "tu@esempio.com", website: "Sito web o social", websiteOptional: "(facoltativo)", websitePlaceholder: "https://iltuoblog.com", submitting: "Creazione del link...", submit: "Ottieni il mio link referral", error: "Qualcosa è andato storto" },
    success: { title: "Ci sei!", desc: "Il tuo link referral è pronto. Te lo abbiamo inviato anche via email.", linkLabel: "Il tuo link referral", shareLabel: "Condivisione rapida", whatsapp: "Condividi su WhatsApp", emailShare: "Condividi via Email", whatsappMsg: "Uso Bedly per il mio B&B — perfetto per le prenotazioni dirette. Provalo gratis:", emailSubject: "Scopri Bedly per il tuo B&B", emailBody: "Ciao,\n\nVolevo condividere Bedly con te — un sistema di prenotazione per piccoli B&B.\n\nProvalo gratis:", emailSign: "\n\nA presto" },
    solution: { title: "Diventa Solution Partner", desc: "Parliamo di come Bedly può aiutare i tuoi clienti. Prenota una call di 15 minuti.", cta: "Prenota una call", calendly: "Oppure scrivici a hello@bedly.io" },
    faq: [
      { q: "Qual è la differenza tra Referral e Solution Partner?", a: "I referral partner condividono un link e guadagnano il 20%. I solution partner lavorano con aziende dell'ospitalità e guadagnano il 25% + bonus €100 dopo 10 conversioni, con materiali co-branded e supporto dedicato." },
      { q: "Quanto posso guadagnare?", a: "Referral: 20% ricorrente per 12 mesi. Un singolo referral Pro = €141,60/anno. Solution: 25% + bonus €100 dopo 10 conversioni. 10 referral possono generare oltre €2.100/anno." },
      { q: "Quando vengo pagato?", a: "Mensilmente, tramite bonifico, una volta raggiunto un saldo di €50." },
      { q: "C'è un limite ai referral?", a: "Nessun limite per nessun livello. Più segnali, più guadagni." },
      { q: "Cosa succede se un referral cancella?", a: "La tua commissione si interrompe quando cancellano l'abbonamento." },
      { q: "Cos'è l'Integration Partner?", a: "Per aziende che vogliono collegare il loro prodotto a Bedly via API. Siamo in beta con le integrazioni serrature smart." },
    ],
  },
  de: {
    hero: { badge: "Partnerprogramm", title: "Wachse mit Bedly", subtitle: "Ob Sie Einzelperson sind, die Bedly empfiehlt, oder ein Unternehmen, das mit Gastgebern arbeitet — es gibt eine Partnerschaft für Sie.", cta: "Referral-Partner werden", ctaBusiness: "Solution-Partner werden" },
    paths: {
      referral: { tab: "Referral Partner", badge: "Für Einzelpersonen", title: "Bedly teilen, 20% verdienen", desc: "Empfehlen Sie Bedly an B&B-Besitzer und verdienen Sie 20% wiederkehrende Provision für 12 Monate.", features: ["20% wiederkehrende Provision für 12 Monate", "Kein Limit bei Empfehlungen", "Self-Service-Anmeldung — in 2 Minuten starten", "Monatliche Verdienstberichte per E-Mail", "Teilen per Link, WhatsApp, E-Mail oder persönlich", "Kostenlose Anmeldung, keine Verpflichtungen"] },
      solution: { tab: "Solution Partner", badge: "Für Unternehmen", title: "Bieten Sie Ihren Kunden Bedly an", desc: "Sie arbeiten bereits mit Gastgebern — Reinigungsfirmen, Steuerberater, Fotografen, Property Manager. Bieten Sie ihnen ein Tool, das sie selbstständig macht.", features: ["25% wiederkehrende Provision für 12 Monate", "Bonus €100 nach 10 Conversions", "Dedizierter Partner-Code mit Tracking", "Co-branded Marketingmaterialien", "Prioritäts-Onboarding für Ihre Kunden", "Dedizierter Partner-Manager"] },
      integration: { badge: "Integration Partner", title: "Integrieren Sie mit Bedly", desc: "Verbinden Sie Ihr Produkt mit Bedlys Ökosystem. Wir starten mit Smart-Lock-Integrationen.", smartLock: "Smart-Lock-Integration — Beta", cta: "Kontaktieren Sie uns" },
    },
    calc: { badge: "Verdienstrechner", title: "Sehen Sie, wie viel Sie verdienen können", desc: "Verschieben Sie den Regler, um Ihre möglichen Einnahmen zu sehen. Provisionen werden monatlich für 12 Monate ausgezahlt.", referrals: "Anzahl der Empfehlungen", mix: "Pro- und Business-Mix", mixHint: "Ihre Empfehlungen können Pro (€59/Monat) oder Business (€99/Monat) abonnieren. Dieser Regler schätzt die Verteilung.", monthly: "Monatlicher Verdienst", annual: "Jährlicher Verdienst", cta: "Jetzt verdienen" },
    howItWorks: { badge: "So funktioniert's", title: "In drei Schritten zum Verdienst", steps: [{ title: "Anmelden & Link erhalten", desc: "Füllen Sie ein kurzes Formular aus. Sie erhalten Ihren persönlichen Empfehlungslink per E-Mail." }, { title: "Mit Gastgebern teilen", desc: "Empfehlen Sie Bedly über Ihren Blog, Social Media, E-Mail, WhatsApp oder persönlich." }, { title: "Monatlich verdienen", desc: "Wenn eine Empfehlung abonniert, verdienen Sie jeden Monat für 12 Monate." }] },
    stats: { items: [{ value: "25%", label: "Max. Provision" }, { value: "12", label: "Monate pro Empfehlung" }, { value: "€0", label: "Anmeldegebühr" }, { value: "∞", label: "Empfehlungslimit" }] },
    who: { badge: "Wer mit uns zusammenarbeitet", title: "Perfekt für alle, die mit Gastgebern arbeiten", personas: ["Reinigungsfirmen", "Property Manager", "Steuerberater", "Fotografen", "Webagenturen", "Reiseblogger", "Immobilienmakler", "Innenarchitekten", "Tourismusverbände", "Gastgewerbe-Berater"] },
    form: { title: "Als Referral Partner anmelden", desc: "Kostenlose Anmeldung. Keine Verpflichtungen.", name: "Ihr Name *", namePlaceholder: "Max Müller", email: "E-Mail *", emailPlaceholder: "sie@beispiel.de", website: "Website oder Social Media", websiteOptional: "(optional)", websitePlaceholder: "https://ihrblog.de", submitting: "Link wird erstellt...", submit: "Empfehlungslink erhalten", error: "Etwas ist schiefgelaufen" },
    success: { title: "Sie sind dabei!", desc: "Ihr Empfehlungslink ist bereit. Wir haben ihn Ihnen auch per E-Mail gesendet.", linkLabel: "Ihr Empfehlungslink", shareLabel: "Schnell teilen", whatsapp: "Auf WhatsApp teilen", emailShare: "Per E-Mail teilen", whatsappMsg: "Ich nutze Bedly für mein B&B — ideal für Direktbuchungen. Kostenlos testen:", emailSubject: "Entdecke Bedly für dein B&B", emailBody: "Hallo,\n\nich wollte Bedly mit dir teilen — ein Buchungssystem für kleine B&Bs.\n\nKostenlos testen:", emailSign: "\n\nViele Grüße" },
    solution: { title: "Solution Partner werden", desc: "Lassen Sie uns besprechen, wie Bedly Ihren Kunden helfen kann. Buchen Sie ein 15-Minuten-Gespräch.", cta: "Gespräch buchen", calendly: "Oder schreiben Sie uns an hello@bedly.io" },
    faq: [
      { q: "Was ist der Unterschied zwischen Referral und Solution Partner?", a: "Referral Partner teilen einen Link und verdienen 20%. Solution Partner arbeiten mit Gastgewerbe-Unternehmen und verdienen 25% + €100 Bonus nach 10 Conversions, mit Co-branded Materialien und dediziertem Support." },
      { q: "Wie viel kann ich verdienen?", a: "Referral: 20% wiederkehrend für 12 Monate. Solution: 25% + €100 Bonus nach 10 Conversions." },
      { q: "Wann werde ich bezahlt?", a: "Monatlich per Banküberweisung, sobald Ihr Guthaben €50 erreicht." },
      { q: "Gibt es ein Limit?", a: "Kein Limit für beide Stufen." },
      { q: "Was ist das Integration Partner Programm?", a: "Für Unternehmen, die ihr Produkt über API mit Bedly verbinden möchten. Wir sind in der Beta mit Smart-Lock-Integrationen." },
    ],
  },
  fr: {
    hero: { badge: "Programme Partenaire", title: "Grandissez avec Bedly", subtitle: "Que vous soyez un individu recommandant Bedly ou une entreprise travaillant avec des propriétaires — il y a un partenariat pour vous.", cta: "Devenir referral partner", ctaBusiness: "Devenir solution partner" },
    paths: {
      referral: { tab: "Referral Partner", badge: "Pour les individus", title: "Partagez Bedly, gagnez 20%", desc: "Recommandez Bedly aux propriétaires de B&B et gagnez 20% de commission récurrente pendant 12 mois.", features: ["20% commission récurrente pendant 12 mois", "Aucune limite de parrainages", "Inscription self-service — démarrez en 2 minutes", "Rapports de revenus mensuels par email", "Partagez par lien, WhatsApp, email ou en personne", "Gratuit, sans engagement"] },
      solution: { tab: "Solution Partner", badge: "Pour les entreprises", title: "Offrez Bedly à vos clients", desc: "Vous travaillez déjà avec des propriétaires — sociétés de nettoyage, comptables, photographes, gestionnaires. Offrez-leur un outil qui les rend autonomes.", features: ["25% commission récurrente pendant 12 mois", "Bonus 100€ après 10 conversions", "Code partenaire dédié avec suivi", "Matériaux marketing co-brandés", "Onboarding prioritaire pour vos clients", "Manager partenaire dédié"] },
      integration: { badge: "Integration Partner", title: "Intégrez avec Bedly", desc: "Connectez votre produit à l'écosystème Bedly. Nous commençons par les intégrations de serrures connectées.", smartLock: "Intégration serrure connectée — Bêta", cta: "Contactez-nous pour en discuter" },
    },
    calc: { badge: "Calculateur de revenus", title: "Découvrez combien vous pouvez gagner", desc: "Ajustez le curseur pour voir vos revenus potentiels. Les commissions sont versées mensuellement pendant 12 mois.", referrals: "Nombre de parrainages", mix: "Mix Pro et Business", mixHint: "Vos filleuls peuvent s'abonner à Pro (59€/mois) ou Business (99€/mois). Ce curseur estime la répartition.", monthly: "Revenus mensuels", annual: "Revenus annuels", cta: "Commencez à gagner" },
    howItWorks: { badge: "Comment ça marche", title: "Trois étapes pour gagner", steps: [{ title: "Inscrivez-vous et obtenez votre lien", desc: "Remplissez un court formulaire. Vous recevrez votre lien de parrainage unique par email." }, { title: "Partagez avec les propriétaires", desc: "Recommandez Bedly via votre blog, les réseaux sociaux, par email, WhatsApp ou en personne." }, { title: "Gagnez chaque mois", desc: "Lorsqu'un filleul souscrit, vous gagnez une commission chaque mois pendant 12 mois." }] },
    stats: { items: [{ value: "25%", label: "Commission max." }, { value: "12", label: "Mois par parrainage" }, { value: "0€", label: "Frais d'inscription" }, { value: "∞", label: "Limite de parrainages" }] },
    who: { badge: "Qui s'associe avec nous", title: "Idéal pour ceux qui travaillent avec des propriétaires", personas: ["Sociétés de nettoyage", "Gestionnaires", "Comptables", "Photographes", "Agences web", "Blogueurs voyage", "Agents immobiliers", "Architectes d'intérieur", "Offices de tourisme", "Consultants hôteliers"] },
    form: { title: "Devenir Referral Partner", desc: "Inscription gratuite. Sans engagement.", name: "Votre nom *", namePlaceholder: "Marie Dupont", email: "Email *", emailPlaceholder: "vous@exemple.fr", website: "Site web ou réseaux sociaux", websiteOptional: "(facultatif)", websitePlaceholder: "https://votreblog.fr", submitting: "Création de votre lien...", submit: "Obtenir mon lien de parrainage", error: "Une erreur est survenue" },
    success: { title: "Vous y êtes !", desc: "Votre lien de parrainage est prêt. Nous vous l'avons aussi envoyé par email.", linkLabel: "Votre lien de parrainage", shareLabel: "Partage rapide", whatsapp: "Partager sur WhatsApp", emailShare: "Partager par Email", whatsappMsg: "J'utilise Bedly pour mon B&B — parfait pour les réservations directes. Essayez gratuitement :", emailSubject: "Découvrez Bedly pour votre B&B", emailBody: "Bonjour,\n\nJe souhaitais vous faire découvrir Bedly — un système de réservation pour petits B&B.\n\nEssayez gratuitement :", emailSign: "\n\nCordialement" },
    solution: { title: "Devenir Solution Partner", desc: "Discutons de comment Bedly peut aider vos clients. Réservez un appel de 15 minutes.", cta: "Réserver un appel", calendly: "Ou écrivez-nous à hello@bedly.io" },
    faq: [
      { q: "Quelle différence entre Referral et Solution Partner ?", a: "Les referral partners partagent un lien et gagnent 20%. Les solution partners travaillent avec des entreprises hôtelières et gagnent 25% + bonus 100€ après 10 conversions, avec matériaux co-brandés et support dédié." },
      { q: "Combien puis-je gagner ?", a: "Referral : 20% récurrent pendant 12 mois. Solution : 25% + bonus 100€ après 10 conversions." },
      { q: "Quand suis-je payé ?", a: "Mensuellement par virement, dès que votre solde atteint 50€." },
      { q: "Y a-t-il une limite ?", a: "Aucune limite pour les deux niveaux." },
      { q: "Qu'est-ce que l'Integration Partner ?", a: "Pour les entreprises qui veulent connecter leur produit à Bedly via API. Nous sommes en bêta avec les serrures connectées." },
    ],
  },
};

const STEP_ICONS = [
  <Share2 key="s1" size={24} className="text-primary" />,
  <Users key="s2" size={24} className="text-primary" />,
  <DollarSign key="s3" size={24} className="text-primary" />,
];

const CALENDLY_URL = "https://calendly.com/giuseppe-galati84";

export function PartnersContent({ locale = "en" }: { locale?: Locale }) {
  const t = translations[locale];

  // Referral form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [refCode, setRefCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Calculator state
  const [referralCount, setReferralCount] = useState(5);
  const [planMix, setPlanMix] = useState(70);
  const proReferrals = Math.round(referralCount * planMix / 100);
  const bizReferrals = referralCount - proReferrals;
  const monthlyEarnings = proReferrals * 11.80 + bizReferrals * 19.80;
  const annualEarnings = monthlyEarnings * 12;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/partners/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, website }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRefCode(data.refCode);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.form.error);
    } finally {
      setLoading(false);
    }
  };

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://bedly.io";
  const referralLink = `${baseUrl}/signup?ref=${refCode}`;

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
      <MarketingNav locale={locale} />

      {/* 1. Hero */}
      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        image="/images/builtfor-team.jpg"
        imageAlt="Team collaborating"
      >
        <Button size="lg" asChild>
          <a href="#join">{t.hero.cta}</a>
        </Button>
        <Button size="lg" variant="outline" asChild>
          <a href="#solution">{t.hero.ctaBusiness} <ArrowRight size={16} /></a>
        </Button>
      </FeatureHero>

      {/* 2. Two paths — Tabs */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <Tabs defaultValue="referral">
            <TabsList className="mb-8">
              <TabsTrigger value="referral">{t.paths.referral.tab}</TabsTrigger>
              <TabsTrigger value="solution">{t.paths.solution.tab}</TabsTrigger>
            </TabsList>

            <TabsContent value="referral">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
                <div>
                  <Badge variant="secondary" className="mb-4">{t.paths.referral.badge}</Badge>
                  <h2 className="text-3xl font-extrabold text-foreground tracking-tight mb-4">{t.paths.referral.title}</h2>
                  <p className="text-base text-muted-foreground leading-relaxed">{t.paths.referral.desc}</p>
                </div>
                <Card>
                  <CardContent className="p-6">
                    <ul className="space-y-3">
                      {t.paths.referral.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm">
                          <Check size={16} className="text-primary shrink-0 mt-0.5" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    <Button className="w-full mt-6" asChild>
                      <a href="#join">{t.hero.cta} <ArrowRight size={16} /></a>
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="solution">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
                <div>
                  <Badge className="mb-4">{t.paths.solution.badge}</Badge>
                  <h2 className="text-3xl font-extrabold text-foreground tracking-tight mb-4">{t.paths.solution.title}</h2>
                  <p className="text-base text-muted-foreground leading-relaxed">{t.paths.solution.desc}</p>
                </div>
                <Card className="border-primary">
                  <CardContent className="p-6">
                    <ul className="space-y-3">
                      {t.paths.solution.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm">
                          <Check size={16} className="text-primary shrink-0 mt-0.5" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    <Button className="w-full mt-6" asChild>
                      <a href="#solution">{t.hero.ctaBusiness} <ArrowRight size={16} /></a>
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>

          {/* Integration Partner — compact mention */}
          <div className="mt-12 rounded-xl border border-border bg-card p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <Lock size={20} className="text-primary" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-bold text-sm">{t.paths.integration.title}</h3>
                <Badge variant="secondary" className="text-xs">{t.paths.integration.smartLock}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{t.paths.integration.desc}</p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <a href="mailto:hello@bedly.io?subject=Integration%20Partner">{t.paths.integration.cta}</a>
            </Button>
          </div>
        </div>
      </section>

      {/* 3. Stats */}
      <FeatureStats
        badge={t.who.badge}
        title={t.who.title}
        items={t.stats.items}
      />

      {/* 4. Who is this for — persona badges */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-4xl px-6 py-16 lg:py-20 text-center">
          <div className="flex flex-wrap gap-3 justify-center">
            {t.who.personas.map((persona) => (
              <Badge key={persona} variant="secondary" className="text-sm px-4 py-2">
                {persona}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Calculator */}
      <section id="calculator" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary mb-3">{t.calc.badge}</span>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-6">{t.calc.title}</h2>
              <p className="text-base text-muted-foreground leading-relaxed">{t.calc.desc}</p>
            </div>

            <Card>
              <CardContent className="p-6 space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>{t.calc.referrals}</Label>
                    <span className="text-lg font-bold text-foreground">{referralCount}</span>
                  </div>
                  <Slider value={[referralCount]} onValueChange={(v) => setReferralCount(v[0])} min={1} max={30} step={1} />
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>{t.calc.mix}</Label>
                    <span className="text-sm text-muted-foreground">{planMix}% Pro · {100 - planMix}% Business</span>
                  </div>
                  <Slider value={[planMix]} onValueChange={(v) => setPlanMix(v[0])} min={0} max={100} step={10} />
                  <p className="text-xs text-muted-foreground leading-relaxed">{t.calc.mixHint}</p>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{t.calc.monthly}</span>
                    <span className="font-semibold text-foreground">€{monthlyEarnings.toFixed(0)}/mo</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t.calc.annual}</span>
                    <span className="text-2xl font-extrabold text-primary">€{annualEarnings.toFixed(0)}/year</span>
                  </div>
                </div>

                <Button className="w-full" asChild>
                  <a href="#join">{t.calc.cta} <ArrowRight size={16} /></a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* 6. How it works */}
      <FeatureSteps
        badge={t.howItWorks.badge}
        title={t.howItWorks.title}
        steps={t.howItWorks.steps.map((step, i) => ({
          icon: STEP_ICONS[i],
          title: step.title,
          desc: step.desc,
        }))}
        className="bg-muted/50"
      />

      {/* 7. Referral signup form */}
      <section id="join" className="scroll-mt-20">
        <div className="mx-auto max-w-xl px-6 py-20 lg:py-28">
          {success ? (
            <div className="text-center space-y-6">
              <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                <Check size={32} className="text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">{t.success.title}</h2>
              <p className="text-muted-foreground">{t.success.desc}</p>

              <Card>
                <CardContent className="p-4">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">{t.success.linkLabel}</Label>
                  <div className="flex gap-2 mt-2">
                    <Input value={referralLink} readOnly className="font-mono text-sm" />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => { navigator.clipboard.writeText(referralLink); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                    >
                      {copied ? <Check size={16} /> : <Copy size={16} />}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 space-y-3">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">{t.success.shareLabel}</Label>
                  <div className="space-y-2">
                    <Button variant="outline" className="w-full justify-start gap-2" asChild>
                      <a href={`https://wa.me/?text=${encodeURIComponent(`${t.success.whatsappMsg} ${referralLink}`)}`} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={16} /> {t.success.whatsapp}
                      </a>
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full justify-start gap-2"
                      onClick={() => {
                        const subject = encodeURIComponent(t.success.emailSubject);
                        const body = encodeURIComponent(`${t.success.emailBody} ${referralLink}${t.success.emailSign}`);
                        window.open(`mailto:?subject=${subject}&body=${body}`);
                      }}
                    >
                      <Globe size={16} /> {t.success.emailShare}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <>
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-foreground">{t.form.title}</h2>
                <p className="text-muted-foreground mt-2">{t.form.desc}</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>{t.form.name}</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.form.namePlaceholder} required />
                </div>
                <div className="space-y-2">
                  <Label>{t.form.email}</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.form.emailPlaceholder} required />
                </div>
                <div className="space-y-2">
                  <Label>{t.form.website} <span className="text-muted-foreground font-normal">{t.form.websiteOptional}</span></Label>
                  <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder={t.form.websitePlaceholder} />
                </div>

                {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? t.form.submitting : t.form.submit}
                </Button>
              </form>
            </>
          )}
        </div>
      </section>

      {/* 8. Solution Partner CTA — Calendly */}
      <section id="solution" className="bg-muted/50 scroll-mt-20">
        <div className="mx-auto max-w-xl px-6 py-20 lg:py-28 text-center">
          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
            <Handshake size={24} className="text-primary" />
          </div>
          <h2 className="text-2xl font-bold text-foreground">{t.solution.title}</h2>
          <p className="text-muted-foreground mt-2 mb-8">{t.solution.desc}</p>
          <Button size="lg" asChild>
            <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer">
              <Calendar size={18} /> {t.solution.cta}
            </a>
          </Button>
          <p className="text-sm text-muted-foreground mt-4">{t.solution.calendly}</p>
        </div>
      </section>

      {/* 9. FAQ */}
      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
