"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Slider } from "@/components/ui/slider";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { FeatureStats } from "@/components/ui/feature-stats";
import { ArrowRight, Check, Copy, Share2, DollarSign, Users, MessageCircle, Globe } from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string };
  calc: { badge: string; title: string; desc: string; referrals: string; mix: string; mixHint: string; monthly: string; annual: string; cta: string };
  who: { badge: string; title: string; personas: string[] };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  stats: { items: { value: string; label: string }[] };
  form: { title: string; desc: string; name: string; namePlaceholder: string; email: string; emailPlaceholder: string; website: string; websiteOptional: string; websitePlaceholder: string; submitting: string; submit: string; error: string };
  success: { title: string; desc: string; linkLabel: string; shareLabel: string; whatsapp: string; emailShare: string; whatsappMsg: string; emailSubject: string; emailBody: string; emailSign: string };
  cta: { title: string; subtitle: string; cta: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "Partner Program",
      title: "Help B&B owners thrive — and earn while you do",
      subtitle: "Refer B&B owners to Bedly and earn 20% recurring commission for 12 months. That's up to €1,044/year with just 10 referrals.",
      cta: "Get your referral link",
    },
    calc: {
      badge: "Earnings calculator",
      title: "See how much you can earn",
      desc: "Adjust the slider to see your potential earnings. Commissions are paid monthly for 12 months per referral.",
      referrals: "Number of referrals",
      mix: "Pro vs Business mix",
      mixHint: "Your referrals may subscribe to Pro (€29/mo) or Business (€59/mo). This slider estimates the split. You earn 20% of each plan.",
      monthly: "Monthly earnings",
      annual: "Annual earnings",
      cta: "Start earning",
    },
    who: {
      badge: "Who is this for",
      title: "Perfect for anyone who knows B&B owners",
      personas: ["Web designers", "Travel bloggers", "Hospitality consultants", "B&B owners", "Marketing agencies", "Real estate agents", "Tourism boards", "Interior designers"],
    },
    howItWorks: {
      badge: "How it works",
      title: "Three steps to earning",
      steps: [
        { title: "Sign up & get your link", desc: "Fill out a quick form. You'll receive your unique referral link by email — no account needed." },
        { title: "Share with B&B owners", desc: "Recommend Bedly via your blog, social media, email, WhatsApp, or in person." },
        { title: "Earn 20% every month", desc: "When a referral subscribes to Pro or Business, you earn 20% of their plan — every month for 12 months." },
      ],
    },
    stats: {
      items: [
        { value: "20%", label: "Recurring commission" },
        { value: "12", label: "Months per referral" },
        { value: "€0", label: "Signup fee" },
        { value: "∞", label: "Referral limit" },
      ],
    },
    form: { title: "Join the Partner Program", desc: "Free to join. No commitments. You could be earning by tomorrow.", name: "Your name *", namePlaceholder: "Maria Rossi", email: "Email *", emailPlaceholder: "you@example.com", website: "Website or social", websiteOptional: "(optional)", websitePlaceholder: "https://yourblog.com", submitting: "Creating your link...", submit: "Get my referral link", error: "Something went wrong" },
    success: { title: "You're in!", desc: "Your referral link is ready. We also sent it to your email.", linkLabel: "Your referral link", shareLabel: "Quick share", whatsapp: "Share on WhatsApp", emailShare: "Share via Email", whatsappMsg: "I've been using Bedly for my B&B — it's great for direct bookings. Try it free:", emailSubject: "Check out Bedly for your B&B", emailBody: "Hi,\n\nI wanted to share Bedly with you — it's a booking system built for small B&Bs. You can set up a booking page in 15 minutes and start getting direct bookings.\n\nTry it free:", emailSign: "\n\nBest regards" },
    cta: { title: "Start earning as a partner.", subtitle: "20% recurring for 12 months. No signup fee.", cta: "Become a partner" },
    faq: [
      { q: "How much can I earn?", a: "20% of the referred B&B's monthly plan, for 12 months. A single Pro referral earns you €69.60 over a year. 10 referrals can earn over €1,000/year." },
      { q: "When do I get paid?", a: "Monthly, by bank transfer, once your balance reaches €50." },
      { q: "Is there a limit on referrals?", a: "No limit. The more you refer, the more you earn." },
      { q: "What if a referral cancels?", a: "Your commission stops when they cancel their subscription." },
      { q: "Do I need a website?", a: "No. You can share your link via WhatsApp, email, social media, or in person." },
      { q: "How do I track my referrals?", a: "You receive a monthly email report with all your referrals, their status, and your total earnings." },
    ],
  },
  it: {
    hero: { badge: "Programma Partner", title: "Aiuta i proprietari di B&B a crescere — e guadagna", subtitle: "Segnala proprietari di B&B a Bedly e guadagna il 20% di commissione ricorrente per 12 mesi. Fino a €1.044/anno con soli 10 referral.", cta: "Ottieni il tuo link referral" },
    calc: { badge: "Calcolatore guadagni", title: "Scopri quanto puoi guadagnare", desc: "Regola il cursore per vedere i tuoi guadagni potenziali. Le commissioni vengono pagate mensilmente per 12 mesi.", referrals: "Numero di referral", mix: "Mix Pro e Business", mixHint: "I tuoi referral possono abbonarsi a Pro (\u20ac29/mese) o Business (\u20ac59/mese). Questo cursore stima la distribuzione. Guadagni il 20% di ogni piano.", monthly: "Guadagno mensile", annual: "Guadagno annuale", cta: "Inizia a guadagnare" },
    who: { badge: "A chi si rivolge", title: "Perfetto per chiunque conosca proprietari di B&B", personas: ["Web designer", "Travel blogger", "Consulenti alberghieri", "Proprietari di B&B", "Agenzie di marketing", "Agenti immobiliari", "Enti del turismo", "Interior designer"] },
    howItWorks: { badge: "Come funziona", title: "Tre passi per guadagnare", steps: [
      { title: "Iscriviti e ottieni il link", desc: "Compila un breve modulo. Riceverai il tuo link referral unico via email." },
      { title: "Condividi con i proprietari di B&B", desc: "Consiglia Bedly tramite il tuo blog, social media, email, WhatsApp o di persona." },
      { title: "Guadagna il 20% ogni mese", desc: "Quando un referral si abbona a Pro o Business, guadagni il 20% del suo piano — ogni mese per 12 mesi." },
    ]},
    stats: { items: [{ value: "20%", label: "Commissione ricorrente" }, { value: "12", label: "Mesi per referral" }, { value: "€0", label: "Costo iscrizione" }, { value: "∞", label: "Limite referral" }] },
    form: { title: "Unisciti al Programma Partner", desc: "Iscrizione gratuita. Nessun impegno.", name: "Il tuo nome *", namePlaceholder: "Maria Rossi", email: "Email *", emailPlaceholder: "tu@esempio.com", website: "Sito web o social", websiteOptional: "(facoltativo)", websitePlaceholder: "https://iltuoblog.com", submitting: "Creazione del link...", submit: "Ottieni il mio link referral", error: "Qualcosa è andato storto" },
    success: { title: "Ci sei!", desc: "Il tuo link referral è pronto. Te lo abbiamo inviato anche via email.", linkLabel: "Il tuo link referral", shareLabel: "Condivisione rapida", whatsapp: "Condividi su WhatsApp", emailShare: "Condividi via Email", whatsappMsg: "Uso Bedly per il mio B&B — perfetto per le prenotazioni dirette. Provalo gratis:", emailSubject: "Scopri Bedly per il tuo B&B", emailBody: "Ciao,\n\nVolevo condividere Bedly con te — un sistema di prenotazione per piccoli B&B.\n\nProvalo gratis:", emailSign: "\n\nA presto" },
    cta: { title: "Inizia a guadagnare come partner.", subtitle: "20% ricorrente per 12 mesi. Nessun costo di iscrizione.", cta: "Diventa partner" },
    faq: [
      { q: "Quanto posso guadagnare?", a: "Il 20% del piano mensile del B&B segnalato, per 12 mesi. Un singolo referral Pro ti fa guadagnare €69,60 in un anno." },
      { q: "Quando vengo pagato?", a: "Mensilmente, tramite bonifico bancario, una volta raggiunto un saldo di €50." },
      { q: "C'è un limite ai referral?", a: "Nessun limite. Più segnali, più guadagni." },
      { q: "Cosa succede se un referral cancella?", a: "La tua commissione si interrompe quando cancellano l'abbonamento." },
      { q: "Ho bisogno di un sito web?", a: "No. Puoi condividere il tuo link via WhatsApp, email, social media o di persona." },
      { q: "Come tengo traccia dei miei referral?", a: "Ricevi un report mensile via email con tutti i tuoi referral e i tuoi guadagni totali." },
    ],
  },
  de: {
    hero: { badge: "Partnerprogramm", title: "Hilf B&B-Besitzern erfolgreich zu sein — und verdiene dabei", subtitle: "Empfiehl B&B-Besitzer an Bedly und verdiene 20% wiederkehrende Provision für 12 Monate. Bis zu €1.044/Jahr mit nur 10 Empfehlungen.", cta: "Empfehlungslink erhalten" },
    calc: { badge: "Verdienstrechner", title: "Sieh, wie viel du verdienen kannst", desc: "Verschiebe den Regler, um deine möglichen Einnahmen zu sehen. Provisionen werden monatlich für 12 Monate ausgezahlt.", referrals: "Anzahl der Empfehlungen", mix: "Pro- und Business-Mix", mixHint: "Ihre Empfehlungen k\u00f6nnen Pro (\u20ac29/Monat) oder Business (\u20ac59/Monat) abonnieren. Dieser Regler sch\u00e4tzt die Verteilung. Sie verdienen 20% von jedem Plan.", monthly: "Monatlicher Verdienst", annual: "Jährlicher Verdienst", cta: "Jetzt verdienen" },
    who: { badge: "Für wen ist das", title: "Perfekt für alle, die B&B-Besitzer kennen", personas: ["Webdesigner", "Reiseblogger", "Gastgewerbe-Berater", "B&B-Besitzer", "Marketingagenturen", "Immobilienmakler", "Tourismusverbände", "Innenarchitekten"] },
    howItWorks: { badge: "So funktioniert's", title: "In drei Schritten zum Verdienst", steps: [
      { title: "Anmelden & Link erhalten", desc: "Fülle ein kurzes Formular aus. Du erhältst deinen persönlichen Empfehlungslink per E-Mail." },
      { title: "Mit B&B-Besitzern teilen", desc: "Empfiehl Bedly über deinen Blog, Social Media, E-Mail, WhatsApp oder persönlich." },
      { title: "20% monatlich verdienen", desc: "Wenn eine Empfehlung Pro oder Business abonniert, verdienst du 20% ihres Plans — jeden Monat für 12 Monate." },
    ]},
    stats: { items: [{ value: "20%", label: "Wiederkehrende Provision" }, { value: "12", label: "Monate pro Empfehlung" }, { value: "€0", label: "Anmeldegebühr" }, { value: "∞", label: "Empfehlungslimit" }] },
    form: { title: "Partnerprogramm beitreten", desc: "Kostenlose Anmeldung. Keine Verpflichtungen.", name: "Dein Name *", namePlaceholder: "Max Müller", email: "E-Mail *", emailPlaceholder: "du@beispiel.de", website: "Website oder Social Media", websiteOptional: "(optional)", websitePlaceholder: "https://deinblog.de", submitting: "Link wird erstellt...", submit: "Empfehlungslink erhalten", error: "Etwas ist schiefgelaufen" },
    success: { title: "Du bist dabei!", desc: "Dein Empfehlungslink ist bereit. Wir haben ihn dir auch per E-Mail gesendet.", linkLabel: "Dein Empfehlungslink", shareLabel: "Schnell teilen", whatsapp: "Auf WhatsApp teilen", emailShare: "Per E-Mail teilen", whatsappMsg: "Ich nutze Bedly für mein B&B — ideal für Direktbuchungen. Probier es kostenlos aus:", emailSubject: "Entdecke Bedly für dein B&B", emailBody: "Hallo,\n\nich wollte Bedly mit dir teilen — ein Buchungssystem für kleine B&Bs.\n\nKostenlos testen:", emailSign: "\n\nViele Grüße" },
    cta: { title: "Starten Sie als Partner.", subtitle: "20% wiederkehrend für 12 Monate. Keine Anmeldegebühr.", cta: "Partner werden" },
    faq: [
      { q: "Wie viel kann ich verdienen?", a: "20% des monatlichen Plans des empfohlenen B&Bs, für 12 Monate." },
      { q: "Wann werde ich bezahlt?", a: "Monatlich per Banküberweisung, sobald dein Guthaben €50 erreicht." },
      { q: "Gibt es ein Limit für Empfehlungen?", a: "Kein Limit. Je mehr du empfiehlst, desto mehr verdienst du." },
      { q: "Was passiert, wenn eine Empfehlung kündigt?", a: "Deine Provision endet, wenn das Abonnement gekündigt wird." },
      { q: "Brauche ich eine Website?", a: "Nein. Du kannst deinen Link per WhatsApp, E-Mail, Social Media oder persönlich teilen." },
      { q: "Wie verfolge ich meine Empfehlungen?", a: "Du erhältst einen monatlichen E-Mail-Bericht mit all deinen Empfehlungen und Einnahmen." },
    ],
  },
  fr: {
    hero: { badge: "Programme Partenaire", title: "Aidez les propriétaires de B&B à prospérer — et gagnez", subtitle: "Recommandez des propriétaires de B&B à Bedly et gagnez 20% de commission récurrente pendant 12 mois. Jusqu'à 1 044 €/an avec seulement 10 parrainages.", cta: "Obtenez votre lien de parrainage" },
    calc: { badge: "Calculateur de revenus", title: "Découvrez combien vous pouvez gagner", desc: "Ajustez le curseur pour voir vos revenus potentiels. Les commissions sont versées mensuellement pendant 12 mois.", referrals: "Nombre de parrainages", mix: "Mix Pro et Business", mixHint: "Vos filleuls peuvent s'abonner \u00e0 Pro (29\u20ac/mois) ou Business (59\u20ac/mois). Ce curseur estime la r\u00e9partition. Vous gagnez 20% de chaque plan.", monthly: "Revenus mensuels", annual: "Revenus annuels", cta: "Commencez à gagner" },
    who: { badge: "À qui s'adresse ce programme", title: "Idéal pour quiconque connaît des propriétaires de B&B", personas: ["Web designers", "Blogueurs voyage", "Consultants hôteliers", "Propriétaires de B&B", "Agences marketing", "Agents immobiliers", "Offices de tourisme", "Architectes d'intérieur"] },
    howItWorks: { badge: "Comment ça marche", title: "Trois étapes pour gagner", steps: [
      { title: "Inscrivez-vous et obtenez votre lien", desc: "Remplissez un court formulaire. Vous recevrez votre lien de parrainage unique par email." },
      { title: "Partagez avec les propriétaires de B&B", desc: "Recommandez Bedly via votre blog, les réseaux sociaux, par email, WhatsApp ou en personne." },
      { title: "Gagnez 20% chaque mois", desc: "Lorsqu'un filleul souscrit à Pro ou Business, vous gagnez 20% de son abonnement — chaque mois pendant 12 mois." },
    ]},
    stats: { items: [{ value: "20%", label: "Commission récurrente" }, { value: "12", label: "Mois par parrainage" }, { value: "0€", label: "Frais d'inscription" }, { value: "∞", label: "Limite de parrainages" }] },
    form: { title: "Rejoignez le Programme Partenaire", desc: "Inscription gratuite. Sans engagement.", name: "Votre nom *", namePlaceholder: "Marie Dupont", email: "Email *", emailPlaceholder: "vous@exemple.fr", website: "Site web ou réseaux sociaux", websiteOptional: "(facultatif)", websitePlaceholder: "https://votreblog.fr", submitting: "Création de votre lien...", submit: "Obtenir mon lien de parrainage", error: "Une erreur est survenue" },
    success: { title: "Vous y êtes !", desc: "Votre lien de parrainage est prêt. Nous vous l'avons aussi envoyé par email.", linkLabel: "Votre lien de parrainage", shareLabel: "Partage rapide", whatsapp: "Partager sur WhatsApp", emailShare: "Partager par Email", whatsappMsg: "J'utilise Bedly pour mon B&B — parfait pour les réservations directes. Essayez gratuitement :", emailSubject: "Découvrez Bedly pour votre B&B", emailBody: "Bonjour,\n\nJe souhaitais vous faire découvrir Bedly — un système de réservation pour petits B&B.\n\nEssayez gratuitement :", emailSign: "\n\nCordialement" },
    cta: { title: "Commencez à gagner en tant que partenaire.", subtitle: "20% récurrent pendant 12 mois. Aucun frais d'inscription.", cta: "Devenir partenaire" },
    faq: [
      { q: "Combien puis-je gagner ?", a: "20% de l'abonnement mensuel du B&B parrainé, pendant 12 mois." },
      { q: "Quand suis-je payé ?", a: "Mensuellement, par virement bancaire, dès que votre solde atteint 50 €." },
      { q: "Y a-t-il une limite de parrainages ?", a: "Aucune limite. Plus vous parrainez, plus vous gagnez." },
      { q: "Que se passe-t-il si un filleul résilie ?", a: "Votre commission s'arrête quand il résilie son abonnement." },
      { q: "Ai-je besoin d'un site web ?", a: "Non. Vous pouvez partager votre lien par WhatsApp, email, réseaux sociaux ou en personne." },
      { q: "Comment suivre mes parrainages ?", a: "Vous recevez un rapport mensuel par email avec tous vos parrainages et vos gains." },
    ],
  },
};

const stepIcons = [
  <Share2 key="s1" size={24} className="text-primary" />,
  <Users key="s2" size={24} className="text-primary" />,
  <DollarSign key="s3" size={24} className="text-primary" />,
];

export function PartnersContent({ locale = "en" }: { locale?: Locale }) {
  const t = translations[locale];

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [refCode, setRefCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [referralCount, setReferralCount] = useState(5);
  const [planMix, setPlanMix] = useState(70);
  const proReferrals = Math.round(referralCount * planMix / 100);
  const bizReferrals = referralCount - proReferrals;
  const monthlyEarnings = proReferrals * 5.80 + bizReferrals * 11.80;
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

      {/* 1. Hero — transparent */}
      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        visual={
          <div className="w-full max-w-xs space-y-3">
            {/* Step 1: Share */}
            <div className="rounded-xl border border-border bg-background p-4 flex items-center gap-3 shadow-sm">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Share2 size={18} className="text-primary" />
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {locale === "it" ? "Hai condiviso il tuo link" : locale === "de" ? "Du hast deinen Link geteilt" : locale === "fr" ? "Vous avez partagé votre lien" : "You shared your link"}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">bedly.io/signup?ref=maria42</div>
              </div>
            </div>

            {/* Connector */}
            <div className="flex justify-center"><div className="w-px h-4 bg-border" /></div>

            {/* Step 2: Signup */}
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 flex items-center gap-3 shadow-sm">
              <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                <Check size={18} className="text-green-600" />
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {locale === "it" ? "Marco Bianchi si è iscritto" : locale === "de" ? "Marco Bianchi hat sich angemeldet" : locale === "fr" ? "Marco Bianchi s'est inscrit" : "Marco Bianchi signed up"}
                </div>
                <div className="text-[11px] text-green-600 mt-0.5">Pro plan · €29/mo</div>
              </div>
            </div>

            {/* Connector */}
            <div className="flex justify-center"><div className="w-px h-4 bg-border" /></div>

            {/* Step 3: Earn */}
            <div className="rounded-xl border-2 border-primary/30 bg-primary/5 p-4 flex items-center gap-3 shadow-sm">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <DollarSign size={18} className="text-primary" />
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {locale === "it" ? "Hai guadagnato questo mese" : locale === "de" ? "Du hast diesen Monat verdient" : locale === "fr" ? "Vous avez gagné ce mois" : "You earned this month"}
                </div>
                <div className="text-lg font-extrabold text-primary mt-0.5">€5.80</div>
              </div>
            </div>

            {/* Recurring hint */}
            <div className="text-center text-[11px] text-muted-foreground pt-1">
              {locale === "it" ? "↻ Ogni mese, per 12 mesi" : locale === "de" ? "↻ Jeden Monat, für 12 Monate" : locale === "fr" ? "↻ Chaque mois, pendant 12 mois" : "↻ Every month, for 12 months"}
            </div>
          </div>
        }
      >
        <Button size="lg" asChild>
          <a href="#join">{t.hero.cta}</a>
        </Button>
      </FeatureHero>

      {/* 2. Earnings calculator — bg-muted/50 */}
      <section id="calculator" className="bg-muted/50 scroll-mt-20">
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
                  <Slider
                    value={[referralCount]}
                    onValueChange={(v) => setReferralCount(v[0])}
                    min={1}
                    max={30}
                    step={1}
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>1</span>
                    <span>30</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>{t.calc.mix}</Label>
                    <span className="text-sm text-muted-foreground">{planMix}% Pro · {100 - planMix}% Business</span>
                  </div>
                  <Slider
                    value={[planMix]}
                    onValueChange={(v) => setPlanMix(v[0])}
                    min={0}
                    max={100}
                    step={10}
                  />
                  <p className="text-xs text-muted-foreground leading-relaxed">{t.calc.mixHint}</p>
                </div>

                <div className="border-t border-border pt-4 space-y-2">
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

      {/* 3. How it works — transparent (FeatureSteps) */}
      <FeatureSteps
        badge={t.howItWorks.badge}
        title={t.howItWorks.title}
        steps={t.howItWorks.steps.map((step, i) => ({
          icon: stepIcons[i],
          title: step.title,
          desc: step.desc,
        }))}
      />

      {/* 4. Stats — bg-muted/50 */}
      <FeatureStats
        badge={t.who.badge}
        title={t.who.title}
        items={t.stats.items}
        bg="muted"
      />

      {/* 5. Who is this for — transparent */}
      <section>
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

      {/* 6. Signup form — bg-muted/50 */}
      <section id="join" className="bg-muted/50 scroll-mt-20">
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
                    <Button variant="outline" className="w-full justify-start" asChild>
                      <a href={`https://wa.me/?text=${encodeURIComponent(`${t.success.whatsappMsg} ${referralLink}`)}`} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={16} /> {t.success.whatsapp}
                      </a>
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full justify-start"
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

      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
