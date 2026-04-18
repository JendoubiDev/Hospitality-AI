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
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureSteps } from "@/components/ui/feature-steps";

import {
  ArrowRight, Check, Copy, Share2, DollarSign, Users,
  MessageCircle, Globe, Handshake, Calendar, Link2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getCurrency, formatPrice, type Currency } from "@/lib/geo-pricing";

type Locale = "en" | "it" | "de" | "fr";

/* ─── TRANSLATIONS ─── */
const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; ctaBusiness: string };
  paths: { badge: string; title: string; referral: { badge: string; title: string; desc: string; commission: string; commissionLabel: string; features: string[]; cta: string }; solution: { badge: string; title: string; desc: string; commission: string; commissionLabel: string; features: string[]; cta: string }; integration: { title: string; desc: string; cta: string } };
  calc: { badge: string; title: string; desc: string; referrals: string; tier: string; referralTier: string; solutionTier: string; monthly: string; annual: string; perMonth: string; perYear: string; cta: string };
  howItWorks: { badge: string; title: string; referralSteps: { title: string; desc: string }[]; solutionSteps: { title: string; desc: string }[] };
  stats: { badge: string; items: { value: string; label: string }[] };
  who: { personas: string[] };
  form: { badge: string; title: string; desc: string; name: string; namePlaceholder: string; email: string; emailPlaceholder: string; website: string; websiteOptional: string; websitePlaceholder: string; submitting: string; submit: string; error: string };
  success: { title: string; desc: string; linkLabel: string; shareLabel: string; whatsapp: string; emailShare: string; whatsappMsg: string; emailSubject: string; emailBody: string; emailSign: string };
  solution: { badge: string; title: string; desc: string; steps: string[]; cta: string; calendly: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "Partner Program",
      title: "Grow with Bedly",
      subtitle: "Recommend Bedly or serve hospitality owners — earn recurring commissions.",
      cta: "Become a referral partner",
      ctaBusiness: "Become a solution partner",
    },
    paths: {
      badge: "Partnership tiers",
      title: "Choose your path",
      referral: {
        badge: "For individuals",
        title: "Referral Partner",
        desc: "Share your link, earn 20% recurring for 12 months.",
        commission: "20%",
        commissionLabel: "recurring",
        features: [
          "20% recurring for 12 months",
          "Unlimited referrals",
          "Start in 2 minutes",
          "Monthly earnings reports",
          "Share via link, WhatsApp, email",
          "Free, no commitments",
        ],
        cta: "Get your referral link",
      },
      solution: {
        badge: "For businesses",
        title: "Solution Partner",
        desc: "Offer Bedly to your hospitality clients.",
        commission: "25%",
        commissionLabel: "recurring + bonus",
        features: [
          "25% recurring for 12 months",
          "€100 bonus after 10 conversions",
          "Dedicated partner code + tracking",
          "Co-branded materials",
          "Priority client onboarding",
          "Dedicated partner manager",
        ],
        cta: "Book a call",
      },
      integration: {
        title: "Integration Partner",
        desc: "Connect your product to Bedly via API. Beta with smart locks.",
        cta: "Contact us",
      },
    },
    calc: {
      badge: "Earnings calculator",
      title: "See how much you can earn",
      desc: "Commissions paid monthly for 12 months per referral.",
      referrals: "Number of referrals",
      tier: "Partner tier",
      referralTier: "Referral (20%)",
      solutionTier: "Solution (25%)",
      monthly: "Monthly earnings",
      annual: "Annual earnings",
      perMonth: "/mo",
      perYear: "/year",
      cta: "Start earning",
    },
    howItWorks: {
      badge: "How it works",
      title: "Three steps to earning",
      referralSteps: [
        { title: "Sign up & get your link", desc: "Quick form, referral link by email." },
        { title: "Share with B&B owners", desc: "Blog, social, email, WhatsApp, in person." },
        { title: "Earn 20% every month", desc: "For 12 months per referral." },
      ],
      solutionSteps: [
        { title: "Book a 15-min call", desc: "Tell us about your business and clients." },
        { title: "Get your partner account", desc: "Dedicated code, materials, tracking." },
        { title: "Earn 25% + bonus", desc: "€100 bonus after 10 conversions." },
      ],
    },
    stats: {
      badge: "By the numbers",
      items: [
        { value: "25%", label: "Max commission" },
        { value: "12", label: "Months per referral" },
        { value: "€0", label: "Signup fee" },
        { value: "∞", label: "Referral limit" },
      ],
    },
    who: { personas: ["Cleaning companies", "Property managers", "Accountants", "Photographers", "Web agencies", "Travel bloggers", "Real estate agents", "Interior designers", "Tourism boards", "Hospitality consultants"] },
    form: { badge: "Referral Partner", title: "Get your referral link", desc: "Free. No commitments. Start earning tomorrow.", name: "Your name *", namePlaceholder: "Maria Rossi", email: "Email *", emailPlaceholder: "you@example.com", website: "Website or social", websiteOptional: "(optional)", websitePlaceholder: "https://yourblog.com", submitting: "Creating your link...", submit: "Get my referral link", error: "Something went wrong" },
    success: { title: "You're in!", desc: "Your referral link is ready. We also sent it to your email.", linkLabel: "Your referral link", shareLabel: "Quick share", whatsapp: "Share on WhatsApp", emailShare: "Share via Email", whatsappMsg: "I've been using Bedly for my B&B — it's great for direct bookings. Try it free:", emailSubject: "Check out Bedly for your B&B", emailBody: "Hi,\n\nI wanted to share Bedly with you — it's a booking system built for small B&Bs.\n\nTry it free:", emailSign: "\n\nBest regards" },
    solution: { badge: "Solution Partner", title: "Let's talk", desc: "Tell us about your business. We set up everything.", steps: ["15-min intro call", "We create your partner account", "You receive code + materials", "Start referring — earn 25%"], cta: "Book a 15-min call", calendly: "Or email us at hello@bedly.io" },
    faq: [
      { q: "What's the difference between Referral and Solution Partner?", a: "Referral: share a link, earn 20%. Solution: work with hospitality businesses, earn 25% + €100 bonus after 10 conversions." },
      { q: "How much can I earn?", a: "One Pro referral = €141.60/year. 10 referrals can earn over €2,100/year." },
      { q: "When do I get paid?", a: "Monthly by bank transfer, once you reach €50." },
      { q: "Is there a limit on referrals?", a: "No limit. The more you refer, the more you earn." },
      { q: "What if a referral cancels?", a: "Commission stops when they cancel." },
      { q: "Do I need a website?", a: "No. Share via WhatsApp, email, social, or in person." },
      { q: "What's the Integration Partner program?", a: "For companies connecting via API. Currently in beta with smart locks." },
    ],
  },
  it: {
    hero: { badge: "Programma Partner", title: "Cresci con Bedly", subtitle: "Consiglia Bedly o lavora con proprietari di strutture — guadagna commissioni ricorrenti.", cta: "Diventa referral partner", ctaBusiness: "Diventa solution partner" },
    paths: {
      badge: "Livelli partnership",
      title: "Scegli il tuo percorso",
      referral: { badge: "Per individui", title: "Referral Partner", desc: "Condividi il link, guadagna il 20% ricorrente per 12 mesi.", commission: "20%", commissionLabel: "ricorrente", features: ["20% ricorrente per 12 mesi", "Referral illimitati", "Inizia in 2 minuti", "Report guadagni mensili", "Condividi via link, WhatsApp, email", "Gratuito, nessun impegno"], cta: "Ottieni il tuo link" },
      solution: { badge: "Per aziende", title: "Solution Partner", desc: "Offri Bedly ai tuoi clienti nell'ospitalità.", commission: "25%", commissionLabel: "ricorrente + bonus", features: ["25% ricorrente per 12 mesi", "€100 bonus dopo 10 conversioni", "Codice partner + tracking", "Materiali co-branded", "Onboarding prioritario clienti", "Partner manager dedicato"], cta: "Prenota una call" },
      integration: { title: "Integration Partner", desc: "Collega il tuo prodotto via API. Beta con serrature smart.", cta: "Contattaci" },
    },
    calc: { badge: "Calcolatore guadagni", title: "Scopri quanto puoi guadagnare", desc: "Commissioni pagate mensilmente per 12 mesi per referral.", referrals: "Numero di referral", tier: "Livello partner", referralTier: "Referral (20%)", solutionTier: "Solution (25%)", monthly: "Guadagno mensile", annual: "Guadagno annuale", perMonth: "/mese", perYear: "/anno", cta: "Inizia a guadagnare" },
    howItWorks: { badge: "Come funziona", title: "Tre passi per guadagnare", referralSteps: [{ title: "Iscriviti e ottieni il link", desc: "Modulo rapido, link via email." }, { title: "Condividi con i proprietari", desc: "Blog, social, email, WhatsApp, di persona." }, { title: "Guadagna il 20% ogni mese", desc: "Per 12 mesi per referral." }], solutionSteps: [{ title: "Prenota una call di 15 min", desc: "Raccontaci della tua azienda e clienti." }, { title: "Ricevi il tuo account partner", desc: "Codice dedicato, materiali, tracking." }, { title: "Guadagna il 25% + bonus", desc: "€100 bonus dopo 10 conversioni." }] },
    stats: { badge: "I numeri", items: [{ value: "25%", label: "Commissione massima" }, { value: "12", label: "Mesi per referral" }, { value: "€0", label: "Costo iscrizione" }, { value: "∞", label: "Limite referral" }] },
    who: { personas: ["Imprese di pulizie", "Property manager", "Commercialisti", "Fotografi", "Web agency", "Travel blogger", "Agenti immobiliari", "Interior designer", "Enti del turismo", "Consulenti alberghieri"] },
    form: { badge: "Referral Partner", title: "Ottieni il tuo link referral", desc: "Gratuito. Nessun impegno. Guadagna da domani.", name: "Il tuo nome *", namePlaceholder: "Maria Rossi", email: "Email *", emailPlaceholder: "tu@esempio.com", website: "Sito web o social", websiteOptional: "(facoltativo)", websitePlaceholder: "https://iltuoblog.com", submitting: "Creazione del link...", submit: "Ottieni il mio link referral", error: "Qualcosa è andato storto" },
    success: { title: "Ci sei!", desc: "Il tuo link referral è pronto. Te lo abbiamo inviato anche via email.", linkLabel: "Il tuo link referral", shareLabel: "Condivisione rapida", whatsapp: "Condividi su WhatsApp", emailShare: "Condividi via Email", whatsappMsg: "Uso Bedly per il mio B&B — perfetto per le prenotazioni dirette. Provalo gratis:", emailSubject: "Scopri Bedly per il tuo B&B", emailBody: "Ciao,\n\nVolevo condividere Bedly con te — un sistema di prenotazione per piccoli B&B.\n\nProvalo gratis:", emailSign: "\n\nA presto" },
    solution: { badge: "Solution Partner", title: "Parliamone", desc: "Raccontaci della tua azienda. Configuriamo tutto noi.", steps: ["Call intro di 15 min", "Creiamo il tuo account partner", "Ricevi codice + materiali", "Inizia a segnalare — guadagna il 25%"], cta: "Prenota una call di 15 min", calendly: "Oppure scrivici a hello@bedly.io" },
    faq: [
      { q: "Qual è la differenza tra Referral e Solution Partner?", a: "Referral: link + 20%. Solution: lavori con aziende dell'ospitalità, 25% + €100 bonus dopo 10 conversioni." },
      { q: "Quanto posso guadagnare?", a: "Un referral Pro = €141,60/anno. 10 referral possono generare oltre €2.100/anno." },
      { q: "Quando vengo pagato?", a: "Mensilmente tramite bonifico, da €50 di saldo." },
      { q: "C'è un limite ai referral?", a: "Nessun limite. Più segnali, più guadagni." },
      { q: "Cosa succede se un referral cancella?", a: "La commissione si interrompe alla cancellazione." },
      { q: "Cos'è l'Integration Partner?", a: "Per aziende che integrano via API. In beta con serrature smart." },
    ],
  },
  de: {
    hero: { badge: "Partnerprogramm", title: "Wachse mit Bedly", subtitle: "Empfehlen Sie Bedly oder arbeiten Sie mit Gastgebern — verdienen Sie wiederkehrende Provisionen.", cta: "Referral-Partner werden", ctaBusiness: "Solution-Partner werden" },
    paths: {
      badge: "Partnerschaftsstufen",
      title: "Wählen Sie Ihren Weg",
      referral: { badge: "Für Einzelpersonen", title: "Referral Partner", desc: "Link teilen, 20% wiederkehrend für 12 Monate.", commission: "20%", commissionLabel: "wiederkehrend", features: ["20% wiederkehrend für 12 Monate", "Unbegrenzte Empfehlungen", "In 2 Minuten starten", "Monatliche Verdienstberichte", "Per Link, WhatsApp, E-Mail teilen", "Kostenlos, keine Verpflichtungen"], cta: "Empfehlungslink erhalten" },
      solution: { badge: "Für Unternehmen", title: "Solution Partner", desc: "Bieten Sie Ihren Gastgewerbe-Kunden Bedly an.", commission: "25%", commissionLabel: "wiederkehrend + Bonus", features: ["25% wiederkehrend für 12 Monate", "€100 Bonus nach 10 Conversions", "Partner-Code + Tracking", "Co-branded Materialien", "Prioritäts-Onboarding Kunden", "Dedizierter Partner-Manager"], cta: "Gespräch buchen" },
      integration: { title: "Integration Partner", desc: "Produkt via API verbinden. Beta mit Smart Locks.", cta: "Kontaktieren Sie uns" },
    },
    calc: { badge: "Verdienstrechner", title: "Sehen Sie, wie viel Sie verdienen können", desc: "Provisionen monatlich für 12 Monate pro Empfehlung.", referrals: "Anzahl der Empfehlungen", tier: "Partner-Stufe", referralTier: "Referral (20%)", solutionTier: "Solution (25%)", monthly: "Monatlicher Verdienst", annual: "Jährlicher Verdienst", perMonth: "/Monat", perYear: "/Jahr", cta: "Jetzt verdienen" },
    howItWorks: { badge: "So funktioniert's", title: "In drei Schritten zum Verdienst", referralSteps: [{ title: "Anmelden & Link erhalten", desc: "Kurzes Formular, Link per E-Mail." }, { title: "Mit Gastgebern teilen", desc: "Blog, Social, E-Mail, WhatsApp, persönlich." }, { title: "20% monatlich verdienen", desc: "Für 12 Monate pro Empfehlung." }], solutionSteps: [{ title: "15-Min-Gespräch buchen", desc: "Erzählen Sie von Ihrem Unternehmen." }, { title: "Partner-Konto erhalten", desc: "Code, Materialien, Tracking." }, { title: "25% + Bonus verdienen", desc: "€100 Bonus nach 10 Conversions." }] },
    stats: { badge: "In Zahlen", items: [{ value: "25%", label: "Max. Provision" }, { value: "12", label: "Monate pro Empfehlung" }, { value: "€0", label: "Anmeldegebühr" }, { value: "∞", label: "Empfehlungslimit" }] },
    who: { personas: ["Reinigungsfirmen", "Property Manager", "Steuerberater", "Fotografen", "Webagenturen", "Reiseblogger", "Immobilienmakler", "Innenarchitekten", "Tourismusverbände", "Gastgewerbe-Berater"] },
    form: { badge: "Referral Partner", title: "Empfehlungslink erhalten", desc: "Kostenlos. Keine Verpflichtungen. Morgen schon verdienen.", name: "Ihr Name *", namePlaceholder: "Max Müller", email: "E-Mail *", emailPlaceholder: "sie@beispiel.de", website: "Website oder Social Media", websiteOptional: "(optional)", websitePlaceholder: "https://ihrblog.de", submitting: "Link wird erstellt...", submit: "Empfehlungslink erhalten", error: "Etwas ist schiefgelaufen" },
    success: { title: "Sie sind dabei!", desc: "Ihr Empfehlungslink ist bereit.", linkLabel: "Ihr Empfehlungslink", shareLabel: "Schnell teilen", whatsapp: "Auf WhatsApp teilen", emailShare: "Per E-Mail teilen", whatsappMsg: "Ich nutze Bedly für mein B&B — kostenlos testen:", emailSubject: "Entdecke Bedly für dein B&B", emailBody: "Hallo,\n\nich wollte Bedly mit dir teilen.\n\nKostenlos testen:", emailSign: "\n\nViele Grüße" },
    solution: { badge: "Solution Partner", title: "Lassen Sie uns sprechen", desc: "Erzählen Sie uns von Ihrem Unternehmen. Wir richten alles ein.", steps: ["15-Min-Intro-Gespräch", "Wir erstellen Ihr Partner-Konto", "Sie erhalten Code + Materialien", "Empfehlen Sie los — 25% verdienen"], cta: "15-Min-Gespräch buchen", calendly: "Oder schreiben Sie an hello@bedly.io" },
    faq: [
      { q: "Unterschied zwischen Referral und Solution Partner?", a: "Referral Partner teilen einen Link und verdienen 20%. Solution Partner verdienen 25% + €100 Bonus nach 10 Conversions, mit Co-branded Materialien." },
      { q: "Wie viel kann ich verdienen?", a: "Referral: 20% wiederkehrend für 12 Monate. Solution: 25% + €100 Bonus nach 10 Conversions." },
      { q: "Wann werde ich bezahlt?", a: "Monatlich per Banküberweisung, ab €50 Guthaben." },
      { q: "Gibt es ein Limit?", a: "Kein Limit für beide Stufen." },
      { q: "Was ist Integration Partner?", a: "Für Unternehmen, die via API integrieren möchten. Beta mit Smart-Lock." },
    ],
  },
  fr: {
    hero: { badge: "Programme Partenaire", title: "Grandissez avec Bedly", subtitle: "Recommandez Bedly ou travaillez avec des propriétaires — gagnez des commissions récurrentes.", cta: "Devenir referral partner", ctaBusiness: "Devenir solution partner" },
    paths: {
      badge: "Niveaux de partenariat",
      title: "Choisissez votre voie",
      referral: { badge: "Pour les individus", title: "Referral Partner", desc: "Partagez votre lien, gagnez 20% récurrent pendant 12 mois.", commission: "20%", commissionLabel: "récurrent", features: ["20% récurrent pendant 12 mois", "Parrainages illimités", "Démarrez en 2 minutes", "Rapports de revenus mensuels", "Partagez par lien, WhatsApp, email", "Gratuit, sans engagement"], cta: "Obtenir votre lien" },
      solution: { badge: "Pour les entreprises", title: "Solution Partner", desc: "Offrez Bedly à vos clients hôteliers.", commission: "25%", commissionLabel: "récurrent + bonus", features: ["25% récurrent pendant 12 mois", "100€ bonus après 10 conversions", "Code partenaire + suivi", "Matériaux co-brandés", "Onboarding prioritaire clients", "Manager partenaire dédié"], cta: "Réserver un appel" },
      integration: { title: "Integration Partner", desc: "Connectez votre produit via API. Bêta avec serrures connectées.", cta: "Contactez-nous" },
    },
    calc: { badge: "Calculateur de revenus", title: "Découvrez combien vous pouvez gagner", desc: "Commissions versées mensuellement pendant 12 mois par filleul.", referrals: "Nombre de parrainages", tier: "Niveau partenaire", referralTier: "Referral (20%)", solutionTier: "Solution (25%)", monthly: "Revenus mensuels", annual: "Revenus annuels", perMonth: "/mois", perYear: "/an", cta: "Commencez à gagner" },
    howItWorks: { badge: "Comment ça marche", title: "Trois étapes pour gagner", referralSteps: [{ title: "Inscrivez-vous", desc: "Formulaire rapide, lien par email." }, { title: "Partagez", desc: "Blog, réseaux, email, WhatsApp, en personne." }, { title: "Gagnez 20% chaque mois", desc: "Pendant 12 mois par filleul." }], solutionSteps: [{ title: "Réservez un appel de 15 min", desc: "Parlez-nous de votre entreprise." }, { title: "Recevez votre compte partner", desc: "Code, matériaux, suivi dédié." }, { title: "Gagnez 25% + bonus", desc: "100€ bonus après 10 conversions." }] },
    stats: { badge: "En chiffres", items: [{ value: "25%", label: "Commission max." }, { value: "12", label: "Mois par parrainage" }, { value: "0€", label: "Frais d'inscription" }, { value: "∞", label: "Limite" }] },
    who: { personas: ["Sociétés de nettoyage", "Gestionnaires", "Comptables", "Photographes", "Agences web", "Blogueurs voyage", "Agents immobiliers", "Architectes d'intérieur", "Offices de tourisme", "Consultants hôteliers"] },
    form: { badge: "Referral Partner", title: "Obtenez votre lien", desc: "Gratuit. Sans engagement.", name: "Votre nom *", namePlaceholder: "Marie Dupont", email: "Email *", emailPlaceholder: "vous@exemple.fr", website: "Site web ou réseaux", websiteOptional: "(facultatif)", websitePlaceholder: "https://votreblog.fr", submitting: "Création...", submit: "Obtenir mon lien", error: "Une erreur est survenue" },
    success: { title: "Vous y êtes !", desc: "Votre lien est prêt.", linkLabel: "Votre lien", shareLabel: "Partage rapide", whatsapp: "WhatsApp", emailShare: "Email", whatsappMsg: "J'utilise Bedly — essayez gratuitement :", emailSubject: "Découvrez Bedly", emailBody: "Bonjour,\n\nDécouvrez Bedly :\n\n", emailSign: "\n\nCordialement" },
    solution: { badge: "Solution Partner", title: "Parlons-en", desc: "Parlez-nous de votre entreprise. On configure tout.", steps: ["Appel intro de 15 min", "Nous créons votre compte partenaire", "Vous recevez code + matériaux", "Commencez à référer — gagnez 25%"], cta: "Réserver un appel de 15 min", calendly: "Ou écrivez-nous à hello@bedly.io" },
    faq: [
      { q: "Différence entre Referral et Solution ?", a: "Referral : lien + 20%. Solution : 25% + bonus 100€ après 10 conversions, avec matériaux co-brandés et support dédié." },
      { q: "Combien puis-je gagner ?", a: "Referral : 20% récurrent 12 mois. Solution : 25% + bonus 100€ après 10 conversions." },
      { q: "Quand suis-je payé ?", a: "Mensuellement par virement, dès 50€ de solde." },
      { q: "Y a-t-il une limite ?", a: "Aucune limite pour les deux niveaux." },
      { q: "Integration Partner ?", a: "Pour les entreprises qui veulent intégrer via API. Bêta avec serrures connectées." },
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
  const [currency] = useState<Currency>(() => getCurrency());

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
  const [calcTier, setCalcTier] = useState<"referral" | "solution">("referral");
  const [selectedStep, setSelectedStep] = useState<"referral" | "solution">("referral");
  const commissionRate = calcTier === "referral" ? 0.20 : 0.25;
  // Assume 50/50 Pro/Business mix for simplicity
  const avgPlanPrice = (49 + 149) / 2;
  const monthlyEarnings = referralCount * avgPlanPrice * commissionRate;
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
        image="/images/builtfor-host.jpg"
        imageAlt="B&B host managing property"
      >
        <Button size="lg" asChild>
          <a href="#join">{t.hero.cta}</a>
        </Button>
        <Button size="lg" variant="outline" asChild>
          <a href="#solution">{t.hero.ctaBusiness} <ArrowRight size={16} /></a>
        </Button>
      </FeatureHero>

      {/* 2. Two paths — side by side cards */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{t.paths.badge}</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-12 max-w-lg">{t.paths.title}</h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Referral Partner */}
            <Card>
              <CardContent className="p-6 flex flex-col h-full">
                <Badge variant="secondary" className="self-start mb-4">{t.paths.referral.badge}</Badge>
                <h3 className="text-xl font-bold mb-1">{t.paths.referral.title}</h3>
                <p className="text-3xl font-extrabold text-primary mb-3">{t.paths.referral.commission} <span className="text-sm font-medium text-muted-foreground">{t.paths.referral.commissionLabel}</span></p>
                <p className="text-sm text-muted-foreground mb-6">{t.paths.referral.desc}</p>
                <ul className="space-y-3 flex-1">
                  {t.paths.referral.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm">
                      <Check size={16} className="text-primary shrink-0 mt-0.5" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button variant="outline" className="w-full mt-8" asChild>
                  <a href="#join">{t.paths.referral.cta} <ArrowRight size={16} /></a>
                </Button>
              </CardContent>
            </Card>

            {/* Solution Partner */}
            <Card>
              <CardContent className="p-6 flex flex-col h-full">
                <Badge variant="secondary" className="self-start mb-4">{t.paths.solution.badge}</Badge>
                <h3 className="text-xl font-bold mb-1">{t.paths.solution.title}</h3>
                <p className="text-3xl font-extrabold text-primary mb-3">{t.paths.solution.commission} <span className="text-sm font-medium text-muted-foreground">{t.paths.solution.commissionLabel}</span></p>
                <p className="text-sm text-muted-foreground mb-6">{t.paths.solution.desc}</p>
                <ul className="space-y-3 flex-1">
                  {t.paths.solution.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm">
                      <Check size={16} className="text-primary shrink-0 mt-0.5" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button className="w-full mt-8" asChild>
                  <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer">
                    <Calendar size={16} /> {t.paths.solution.cta}
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Integration Partner — compact mention */}
          <div className="mt-8 rounded-xl border border-border bg-card p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <Link2 size={20} className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm">{t.paths.integration.title}</h3>
              <p className="text-sm text-muted-foreground mt-0.5">{t.paths.integration.desc}</p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <a href="mailto:hello@bedly.io?subject=Integration%20Partner">{t.paths.integration.cta}</a>
            </Button>
          </div>

          {/* Stats inline */}
          <div className="mt-16 grid grid-cols-2 sm:grid-cols-4 gap-8 text-center">
            {t.stats.items.map((item, i) => (
              <div key={i} className="space-y-1">
                <div className="text-3xl font-bold text-primary">{item.value}</div>
                <div className="text-sm text-muted-foreground">{item.label}</div>
              </div>
            ))}
          </div>

          {/* Personas */}
          <div className="mt-10 flex flex-wrap gap-2 justify-center">
            {t.who.personas.map((persona) => (
              <Badge key={persona} variant="secondary" className="text-sm px-3 py-1.5">
                {persona}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Calculator */}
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

                <div className="space-y-3">
                  <Label>{t.calc.tier}</Label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCalcTier("referral")}
                      className={cn(
                        "flex-1 rounded-lg py-2 text-sm font-medium transition-colors",
                        calcTier === "referral"
                          ? "bg-foreground text-background"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t.calc.referralTier}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalcTier("solution")}
                      className={cn(
                        "flex-1 rounded-lg py-2 text-sm font-medium transition-colors",
                        calcTier === "solution"
                          ? "bg-foreground text-background"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t.calc.solutionTier}
                    </button>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{t.calc.monthly}</span>
                    <span className="font-semibold text-foreground">{formatPrice(Math.round(monthlyEarnings), currency)}{t.calc.perMonth}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t.calc.annual}</span>
                    <span className="text-2xl font-extrabold text-primary">{formatPrice(Math.round(annualEarnings), currency)}{t.calc.perYear}</span>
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

      {/* 4. How it works — with referral/solution toggle */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{t.howItWorks.badge}</p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-16">
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">{t.howItWorks.title}</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedStep("referral")}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  selectedStep === "referral"
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                Referral
              </button>
              <button
                type="button"
                onClick={() => setSelectedStep("solution")}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  selectedStep === "solution"
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                Solution
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {(selectedStep === "referral" ? t.howItWorks.referralSteps : t.howItWorks.solutionSteps).map((step, i) => (
              <div key={`${selectedStep}-${i}`}>
                <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  {STEP_ICONS[i]}
                </div>
                <h3 className="text-xl font-bold text-foreground mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Referral form + Solution CTA side by side */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Referral form card */}
            <Card id="join" className="scroll-mt-20">
              <CardContent className="p-6">
                {success ? (
                  <div className="text-center space-y-6">
                    <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                      <Check size={28} className="text-primary" />
                    </div>
                    <h3 className="text-xl font-bold text-foreground">{t.success.title}</h3>
                    <p className="text-sm text-muted-foreground">{t.success.desc}</p>

                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground uppercase tracking-wider">{t.success.linkLabel}</Label>
                      <div className="flex gap-2">
                        <Input value={referralLink} readOnly className="font-mono text-sm" />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => { navigator.clipboard.writeText(referralLink); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                        >
                          {copied ? <Check size={16} /> : <Copy size={16} />}
                        </Button>
                      </div>
                    </div>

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
                  </div>
                ) : (
                  <>
                    <Badge variant="secondary" className="mb-4">{t.form.badge}</Badge>
                    <h3 className="text-xl font-bold text-foreground mb-1">{t.form.title}</h3>
                    <p className="text-sm text-muted-foreground mb-6">{t.form.desc}</p>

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
              </CardContent>
            </Card>

            {/* Solution Partner CTA card */}
            <Card id="solution" className="border-primary scroll-mt-20">
              <CardContent className="p-6 flex flex-col h-full">
                <Badge variant="secondary" className="self-start mb-4">{t.solution.badge}</Badge>
                <h3 className="text-xl font-bold text-foreground mb-1">{t.solution.title}</h3>
                <p className="text-sm text-muted-foreground mb-6">{t.solution.desc}</p>

                <ol className="space-y-4 flex-1 mb-8">
                  {t.solution.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                        {i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>

                <Button size="lg" className="w-full" asChild>
                  <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer">
                    <Calendar size={18} /> {t.solution.cta}
                  </a>
                </Button>
                <p className="text-xs text-muted-foreground text-center mt-3">{t.solution.calendly}</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
