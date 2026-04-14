"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FadeIn } from "@/components/marketing/FadeIn";
import { HeroSplit } from "@/components/marketing/HeroSplit";
import { ArrowRight, Check, Copy, Share2, DollarSign, Users, Globe, MessageCircle } from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const t = {
  en: {
    heroTitle: "Help B&B owners thrive — and earn while you do",
    heroSubtitle: "Know someone who runs a B&B? Refer them to Bedly and earn <strong class='text-foreground'>20% recurring commission</strong> for 12 months. That's up to €1,044/year with just 10 referrals.",
    heroCta: "Get your referral link",
    heroSecondaryCta: "See how much you can earn",
    heroImageAlt: "Two people collaborating on a partnership opportunity",
    calcLabel: "Earnings calculator",
    calcTitle: "See how much you can earn",
    calcDesc: "Adjust the slider to see your potential earnings. Commissions are paid monthly for 12 months per referral.",
    calcReferrals: "Number of referrals",
    calcMix: "Pro vs Business mix",
    calcMonthly: "Monthly earnings",
    calcAnnual: "Annual earnings",
    calcCta: "Start earning",
    whoLabel: "Who is this for",
    whoTitle: "Perfect for anyone who knows B&B owners",
    personas: ["Web designers", "Travel bloggers", "Hospitality consultants", "B&B owners", "Marketing agencies", "Real estate agents", "Tourism boards", "Interior designers"],
    howLabel: "How it works",
    howTitle: "Three steps to earning",
    steps: [
      { title: "Sign up & get your link", desc: "Fill out a quick form. You'll receive your unique referral link by email — no account needed." },
      { title: "Share with B&B owners", desc: "Recommend Bedly via your blog, social media, email, WhatsApp, or in person." },
      { title: "Earn 20% every month", desc: "When a referral subscribes to Pro or Business, you earn 20% of their plan — every month for 12 months." },
    ],
    successTitle: "You're in!",
    successDesc: "Your referral link is ready. We also sent it to your email.",
    successLinkLabel: "Your referral link",
    successShareLabel: "Quick share",
    shareWhatsApp: "Share on WhatsApp",
    shareEmail: "Share via Email",
    whatsAppMsg: "I've been using Bedly for my B&B — it's great for direct bookings. Try it free:",
    emailSubject: "Check out Bedly for your B&B",
    emailBody: "Hi,\n\nI wanted to share Bedly with you — it's a booking system built for small B&Bs. You can set up a booking page in 15 minutes and start getting direct bookings.\n\nTry it free:",
    emailSign: "\n\nBest regards",
    formTitle: "Join the Partner Program",
    formDesc: "Free to join. No commitments. You could be earning by tomorrow.",
    formName: "Your name *",
    formNamePlaceholder: "Maria Rossi",
    formEmail: "Email *",
    formEmailPlaceholder: "you@example.com",
    formWebsite: "Website or social",
    formWebsiteOptional: "(optional)",
    formWebsitePlaceholder: "https://yourblog.com",
    formSubmitting: "Creating your link...",
    formSubmit: "Get my referral link",
    formError: "Something went wrong",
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
    heroTitle: "Aiuta i proprietari di B&B a crescere — e guadagna mentre lo fai",
    heroSubtitle: "Conosci qualcuno che gestisce un B&B? Segnalalo a Bedly e guadagna una <strong class='text-foreground'>commissione ricorrente del 20%</strong> per 12 mesi. Fino a €1.044/anno con soli 10 referral.",
    heroCta: "Ottieni il tuo link referral",
    heroSecondaryCta: "Scopri quanto puoi guadagnare",
    heroImageAlt: "Due persone che collaborano su un'opportunità di partnership",
    calcLabel: "Calcolatore guadagni",
    calcTitle: "Scopri quanto puoi guadagnare",
    calcDesc: "Regola il cursore per vedere i tuoi guadagni potenziali. Le commissioni vengono pagate mensilmente per 12 mesi per ogni referral.",
    calcReferrals: "Numero di referral",
    calcMix: "Mix Pro e Business",
    calcMonthly: "Guadagno mensile",
    calcAnnual: "Guadagno annuale",
    calcCta: "Inizia a guadagnare",
    whoLabel: "A chi si rivolge",
    whoTitle: "Perfetto per chiunque conosca proprietari di B&B",
    personas: ["Web designer", "Travel blogger", "Consulenti alberghieri", "Proprietari di B&B", "Agenzie di marketing", "Agenti immobiliari", "Enti del turismo", "Interior designer"],
    howLabel: "Come funziona",
    howTitle: "Tre passi per guadagnare",
    steps: [
      { title: "Iscriviti e ottieni il link", desc: "Compila un breve modulo. Riceverai il tuo link referral unico via email — nessun account necessario." },
      { title: "Condividi con i proprietari di B&B", desc: "Consiglia Bedly tramite il tuo blog, social media, email, WhatsApp o di persona." },
      { title: "Guadagna il 20% ogni mese", desc: "Quando un referral si abbona a Pro o Business, guadagni il 20% del suo piano — ogni mese per 12 mesi." },
    ],
    successTitle: "Ci sei!",
    successDesc: "Il tuo link referral è pronto. Te lo abbiamo inviato anche via email.",
    successLinkLabel: "Il tuo link referral",
    successShareLabel: "Condivisione rapida",
    shareWhatsApp: "Condividi su WhatsApp",
    shareEmail: "Condividi via Email",
    whatsAppMsg: "Uso Bedly per il mio B&B — è perfetto per le prenotazioni dirette. Provalo gratis:",
    emailSubject: "Scopri Bedly per il tuo B&B",
    emailBody: "Ciao,\n\nVolevo condividere Bedly con te — è un sistema di prenotazione pensato per piccoli B&B. Puoi creare una pagina di prenotazione in 15 minuti e iniziare a ricevere prenotazioni dirette.\n\nProvalo gratis:",
    emailSign: "\n\nA presto",
    formTitle: "Unisciti al Programma Partner",
    formDesc: "Iscrizione gratuita. Nessun impegno. Potresti iniziare a guadagnare da domani.",
    formName: "Il tuo nome *",
    formNamePlaceholder: "Maria Rossi",
    formEmail: "Email *",
    formEmailPlaceholder: "tu@esempio.com",
    formWebsite: "Sito web o social",
    formWebsiteOptional: "(facoltativo)",
    formWebsitePlaceholder: "https://iltuoblog.com",
    formSubmitting: "Creazione del link...",
    formSubmit: "Ottieni il mio link referral",
    formError: "Qualcosa è andato storto",
    faq: [
      { q: "Quanto posso guadagnare?", a: "Il 20% del piano mensile del B&B segnalato, per 12 mesi. Un singolo referral Pro ti fa guadagnare €69,60 in un anno. 10 referral possono fruttare oltre €1.000/anno." },
      { q: "Quando vengo pagato?", a: "Mensilmente, tramite bonifico bancario, una volta raggiunto un saldo di €50." },
      { q: "C'è un limite ai referral?", a: "Nessun limite. Più segnali, più guadagni." },
      { q: "Cosa succede se un referral cancella?", a: "La tua commissione si interrompe quando cancellano l'abbonamento." },
      { q: "Ho bisogno di un sito web?", a: "No. Puoi condividere il tuo link via WhatsApp, email, social media o di persona." },
      { q: "Come tengo traccia dei miei referral?", a: "Ricevi un report mensile via email con tutti i tuoi referral, il loro stato e i tuoi guadagni totali." },
    ],
  },
  de: {
    heroTitle: "Hilf B&B-Besitzern erfolgreich zu sein — und verdiene dabei",
    heroSubtitle: "Kennst du jemanden, der ein B&B betreibt? Empfiehl Bedly und verdiene eine <strong class='text-foreground'>wiederkehrende Provision von 20%</strong> für 12 Monate. Das sind bis zu €1.044/Jahr mit nur 10 Empfehlungen.",
    heroCta: "Hol dir deinen Empfehlungslink",
    heroSecondaryCta: "Sieh, wie viel du verdienen kannst",
    heroImageAlt: "Zwei Personen arbeiten an einer Partnerschaftsmöglichkeit zusammen",
    calcLabel: "Verdienstrechner",
    calcTitle: "Sieh, wie viel du verdienen kannst",
    calcDesc: "Verschiebe den Regler, um deine möglichen Einnahmen zu sehen. Provisionen werden monatlich für 12 Monate pro Empfehlung ausgezahlt.",
    calcReferrals: "Anzahl der Empfehlungen",
    calcMix: "Pro- und Business-Mix",
    calcMonthly: "Monatlicher Verdienst",
    calcAnnual: "Jährlicher Verdienst",
    calcCta: "Jetzt verdienen",
    whoLabel: "Für wen ist das",
    whoTitle: "Perfekt für alle, die B&B-Besitzer kennen",
    personas: ["Webdesigner", "Reiseblogger", "Gastgewerbe-Berater", "B&B-Besitzer", "Marketingagenturen", "Immobilienmakler", "Tourismusverbände", "Innenarchitekten"],
    howLabel: "So funktioniert's",
    howTitle: "In drei Schritten zum Verdienst",
    steps: [
      { title: "Anmelden & Link erhalten", desc: "Fülle ein kurzes Formular aus. Du erhältst deinen persönlichen Empfehlungslink per E-Mail — kein Konto nötig." },
      { title: "Mit B&B-Besitzern teilen", desc: "Empfiehl Bedly über deinen Blog, Social Media, E-Mail, WhatsApp oder persönlich." },
      { title: "20% monatlich verdienen", desc: "Wenn eine Empfehlung Pro oder Business abonniert, verdienst du 20% ihres Plans — jeden Monat für 12 Monate." },
    ],
    successTitle: "Du bist dabei!",
    successDesc: "Dein Empfehlungslink ist bereit. Wir haben ihn dir auch per E-Mail gesendet.",
    successLinkLabel: "Dein Empfehlungslink",
    successShareLabel: "Schnell teilen",
    shareWhatsApp: "Auf WhatsApp teilen",
    shareEmail: "Per E-Mail teilen",
    whatsAppMsg: "Ich nutze Bedly für mein B&B — ideal für Direktbuchungen. Probier es kostenlos aus:",
    emailSubject: "Entdecke Bedly für dein B&B",
    emailBody: "Hallo,\n\nich wollte Bedly mit dir teilen — ein Buchungssystem speziell für kleine B&Bs. Du kannst in 15 Minuten eine Buchungsseite erstellen und Direktbuchungen erhalten.\n\nKostenlos testen:",
    emailSign: "\n\nViele Grüße",
    formTitle: "Partnerprogramm beitreten",
    formDesc: "Kostenlose Anmeldung. Keine Verpflichtungen. Du könntest morgen schon verdienen.",
    formName: "Dein Name *",
    formNamePlaceholder: "Max Müller",
    formEmail: "E-Mail *",
    formEmailPlaceholder: "du@beispiel.de",
    formWebsite: "Website oder Social Media",
    formWebsiteOptional: "(optional)",
    formWebsitePlaceholder: "https://deinblog.de",
    formSubmitting: "Link wird erstellt...",
    formSubmit: "Empfehlungslink erhalten",
    formError: "Etwas ist schiefgelaufen",
    faq: [
      { q: "Wie viel kann ich verdienen?", a: "20% des monatlichen Plans des empfohlenen B&Bs, für 12 Monate. Eine einzelne Pro-Empfehlung bringt dir €69,60 im Jahr. 10 Empfehlungen können über €1.000/Jahr einbringen." },
      { q: "Wann werde ich bezahlt?", a: "Monatlich per Banküberweisung, sobald dein Guthaben €50 erreicht." },
      { q: "Gibt es ein Limit für Empfehlungen?", a: "Kein Limit. Je mehr du empfiehlst, desto mehr verdienst du." },
      { q: "Was passiert, wenn eine Empfehlung kündigt?", a: "Deine Provision endet, wenn das Abonnement gekündigt wird." },
      { q: "Brauche ich eine Website?", a: "Nein. Du kannst deinen Link per WhatsApp, E-Mail, Social Media oder persönlich teilen." },
      { q: "Wie verfolge ich meine Empfehlungen?", a: "Du erhältst einen monatlichen E-Mail-Bericht mit all deinen Empfehlungen, deren Status und deinen Gesamteinnahmen." },
    ],
  },
  fr: {
    heroTitle: "Aidez les propriétaires de B&B à prospérer — et gagnez en même temps",
    heroSubtitle: "Vous connaissez quelqu'un qui gère un B&B ? Recommandez Bedly et gagnez une <strong class='text-foreground'>commission récurrente de 20%</strong> pendant 12 mois. Jusqu'à 1 044 €/an avec seulement 10 parrainages.",
    heroCta: "Obtenez votre lien de parrainage",
    heroSecondaryCta: "Découvrez combien vous pouvez gagner",
    heroImageAlt: "Deux personnes collaborant sur une opportunité de partenariat",
    calcLabel: "Calculateur de revenus",
    calcTitle: "Découvrez combien vous pouvez gagner",
    calcDesc: "Ajustez le curseur pour voir vos revenus potentiels. Les commissions sont versées mensuellement pendant 12 mois par parrainage.",
    calcReferrals: "Nombre de parrainages",
    calcMix: "Mix Pro et Business",
    calcMonthly: "Revenus mensuels",
    calcAnnual: "Revenus annuels",
    calcCta: "Commencez à gagner",
    whoLabel: "À qui s'adresse ce programme",
    whoTitle: "Idéal pour quiconque connaît des propriétaires de B&B",
    personas: ["Web designers", "Blogueurs voyage", "Consultants hôteliers", "Propriétaires de B&B", "Agences marketing", "Agents immobiliers", "Offices de tourisme", "Architectes d'intérieur"],
    howLabel: "Comment ça marche",
    howTitle: "Trois étapes pour gagner",
    steps: [
      { title: "Inscrivez-vous et obtenez votre lien", desc: "Remplissez un court formulaire. Vous recevrez votre lien de parrainage unique par email — aucun compte nécessaire." },
      { title: "Partagez avec les propriétaires de B&B", desc: "Recommandez Bedly via votre blog, les réseaux sociaux, par email, WhatsApp ou en personne." },
      { title: "Gagnez 20% chaque mois", desc: "Lorsqu'un filleul souscrit à Pro ou Business, vous gagnez 20% de son abonnement — chaque mois pendant 12 mois." },
    ],
    successTitle: "Vous y êtes !",
    successDesc: "Votre lien de parrainage est prêt. Nous vous l'avons aussi envoyé par email.",
    successLinkLabel: "Votre lien de parrainage",
    successShareLabel: "Partage rapide",
    shareWhatsApp: "Partager sur WhatsApp",
    shareEmail: "Partager par Email",
    whatsAppMsg: "J'utilise Bedly pour mon B&B — c'est parfait pour les réservations directes. Essayez-le gratuitement :",
    emailSubject: "Découvrez Bedly pour votre B&B",
    emailBody: "Bonjour,\n\nJe souhaitais vous faire découvrir Bedly — un système de réservation conçu pour les petits B&B. Vous pouvez créer une page de réservation en 15 minutes et commencer à recevoir des réservations directes.\n\nEssayez gratuitement :",
    emailSign: "\n\nCordialement",
    formTitle: "Rejoignez le Programme Partenaire",
    formDesc: "Inscription gratuite. Sans engagement. Vous pourriez gagner dès demain.",
    formName: "Votre nom *",
    formNamePlaceholder: "Marie Dupont",
    formEmail: "Email *",
    formEmailPlaceholder: "vous@exemple.fr",
    formWebsite: "Site web ou réseaux sociaux",
    formWebsiteOptional: "(facultatif)",
    formWebsitePlaceholder: "https://votreblog.fr",
    formSubmitting: "Création de votre lien...",
    formSubmit: "Obtenir mon lien de parrainage",
    formError: "Une erreur est survenue",
    faq: [
      { q: "Combien puis-je gagner ?", a: "20% de l'abonnement mensuel du B&B parrainé, pendant 12 mois. Un seul parrainage Pro vous rapporte 69,60 € sur un an. 10 parrainages peuvent rapporter plus de 1 000 €/an." },
      { q: "Quand suis-je payé ?", a: "Mensuellement, par virement bancaire, dès que votre solde atteint 50 €." },
      { q: "Y a-t-il une limite de parrainages ?", a: "Aucune limite. Plus vous parrainez, plus vous gagnez." },
      { q: "Que se passe-t-il si un filleul résilie ?", a: "Votre commission s'arrête quand il résilie son abonnement." },
      { q: "Ai-je besoin d'un site web ?", a: "Non. Vous pouvez partager votre lien par WhatsApp, email, réseaux sociaux ou en personne." },
      { q: "Comment suivre mes parrainages ?", a: "Vous recevez un rapport mensuel par email avec tous vos parrainages, leur statut et vos gains totaux." },
    ],
  },
};

const STEP_ICONS = [Share2, Users, DollarSign];

export function PartnersContent({ locale = "en" }: { locale?: Locale }) {
  const l = t[locale];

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
      setError(err instanceof Error ? err.message : l.formError);
    } finally {
      setLoading(false);
    }
  };

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://bedly.io";
  const referralLink = `${baseUrl}/signup?ref=${refCode}`;

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: l.faq.map((item: { q: string; a: string }) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          }),
        }}
      />
      <MarketingNav locale={locale} />

      <HeroSplit
        title={l.heroTitle}
        subtitle={l.heroSubtitle}
        cta={{ label: l.heroCta, href: "#join" }}
        secondaryCta={{ label: l.heroSecondaryCta, href: "#calculator" }}
        image={{
          src: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=800&q=80&auto=format&fit=crop",
          alt: l.heroImageAlt,
        }}
      />

      {/* Earnings calculator */}
      <section id="calculator" className="bg-muted/50 scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <FadeIn>
              <p className="text-sm font-semibold text-primary mb-3">{l.calcLabel}</p>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-6">
                {l.calcTitle}
              </h2>
              <p className="text-base text-muted-foreground leading-relaxed">
                {l.calcDesc}
              </p>
            </FadeIn>

            <FadeIn delay={200}>
              <Card>
                <CardContent className="p-6 space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label>{l.calcReferrals}</Label>
                      <span className="text-lg font-bold text-foreground">{referralCount}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={30}
                      value={referralCount}
                      onChange={(e) => setReferralCount(Number(e.target.value))}
                      className="w-full accent-primary"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>1</span>
                      <span>30</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label>{l.calcMix}</Label>
                      <span className="text-sm text-muted-foreground">{planMix}% Pro · {100 - planMix}% Business</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={10}
                      value={planMix}
                      onChange={(e) => setPlanMix(Number(e.target.value))}
                      className="w-full accent-primary"
                    />
                  </div>

                  <div className="border-t border-border pt-4 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{l.calcMonthly}</span>
                      <span className="font-semibold text-foreground">&euro;{monthlyEarnings.toFixed(0)}/mo</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">{l.calcAnnual}</span>
                      <span className="text-2xl font-extrabold text-primary">&euro;{annualEarnings.toFixed(0)}/year</span>
                    </div>
                  </div>

                  <Button className="w-full" asChild>
                    <a href="#join">{l.calcCta} <ArrowRight size={16} /></a>
                  </Button>
                </CardContent>
              </Card>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Who is this for */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <FadeIn>
            <p className="text-sm font-semibold text-primary mb-3">{l.whoLabel}</p>
            <h2 className="text-2xl lg:text-3xl font-extrabold text-foreground tracking-tight mb-8">
              {l.whoTitle}
            </h2>
            <div className="flex flex-wrap gap-3">
              {l.personas.map((persona, i) => (
                <FadeIn key={persona} delay={i * 50}>
                  <Badge variant="secondary" className="text-sm px-4 py-2">
                    {persona}
                  </Badge>
                </FadeIn>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-muted/50 scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{l.howLabel}</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16">
            {l.howTitle}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {l.steps.map((s, i) => {
              const Icon = STEP_ICONS[i];
              return (
                <FadeIn key={s.title} delay={i * 150}>
                  <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <Icon size={24} className="text-primary" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{s.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* Signup form */}
      <section id="join" className="scroll-mt-20">
        <div className="mx-auto max-w-xl px-6 py-20 lg:py-28">
          {success ? (
            <FadeIn>
              <div className="text-center space-y-6">
                <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                  <Check size={32} className="text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-foreground">{l.successTitle}</h2>
                <p className="text-muted-foreground">
                  {l.successDesc}
                </p>

                <Card>
                  <CardContent className="p-4">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">{l.successLinkLabel}</Label>
                    <div className="flex gap-2 mt-2">
                      <Input value={referralLink} readOnly className="font-mono text-sm" />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          navigator.clipboard.writeText(referralLink);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                      >
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4 space-y-3">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">{l.successShareLabel}</Label>
                    <div className="space-y-2">
                      <Button variant="outline" className="w-full justify-start" asChild>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(`${l.whatsAppMsg} ${referralLink}`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle size={16} /> {l.shareWhatsApp}
                        </a>
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => {
                          const subject = encodeURIComponent(l.emailSubject);
                          const body = encodeURIComponent(`${l.emailBody} ${referralLink}${l.emailSign}`);
                          window.open(`mailto:?subject=${subject}&body=${body}`);
                        }}
                      >
                        <Globe size={16} /> {l.shareEmail}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </FadeIn>
          ) : (
            <>
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-foreground">{l.formTitle}</h2>
                <p className="text-muted-foreground mt-2">{l.formDesc}</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>{l.formName}</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={l.formNamePlaceholder} required />
                </div>
                <div className="space-y-2">
                  <Label>{l.formEmail}</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={l.formEmailPlaceholder} required />
                </div>
                <div className="space-y-2">
                  <Label>{l.formWebsite} <span className="text-muted-foreground font-normal">{l.formWebsiteOptional}</span></Label>
                  <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder={l.formWebsitePlaceholder} />
                </div>

                {error && (
                  <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
                )}

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? l.formSubmitting : l.formSubmit}
                </Button>
              </form>
            </>
          )}
        </div>
      </section>

      {/* FAQ */}
      <MarketingFaq items={l.faq} dark />

      <CTASection
        title={locale === "it" ? "Inizia a guadagnare come partner." : locale === "de" ? "Starten Sie als Partner." : locale === "fr" ? "Commencez \u00e0 gagner en tant que partenaire." : "Start earning as a partner."}
        subtitle={locale === "it" ? "20% ricorrente per 12 mesi. Nessun costo di iscrizione." : locale === "de" ? "20% wiederkehrend f\u00fcr 12 Monate. Keine Anmeldegeb\u00fchr." : locale === "fr" ? "20% r\u00e9current pendant 12 mois. Aucun frais d\u2019inscription." : "20% recurring for 12 months. No signup fee."}
        cta={{ label: locale === "it" ? "Diventa partner" : locale === "de" ? "Partner werden" : locale === "fr" ? "Devenir partenaire" : "Become a partner", href: "/partners#join" }}
      />

      <MarketingFooter locale={locale} />
    </div>
  );
}
