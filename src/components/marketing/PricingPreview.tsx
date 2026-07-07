"use client";

import { Check } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PriceEstimator, type EstimatorLabels } from "./PriceEstimator";
import { MarketingNav } from "./MarketingNav";
import { MarketingFooter } from "./MarketingFooter";

type Locale = "en" | "it" | "de" | "fr";

interface Copy {
  banner: string;
  getStarted: string;
  heroTitle: string;
  heroSub: string;
  plans: {
    free: { name: string; price: string; sub: string; desc: string; cta: string };
    pro: { name: string; price: string; priceNote: string; sub: string; desc: string; cta: string; badge: string };
    enterprise: { name: string; price: string; sub: string; desc: string; cta: string };
  };
  compareTitle: string;
  compareCols: { feature: string; free: string; pro: string; enterprise: string };
  rows: { label: string; free: string; pro: string; enterprise: string }[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  estimator: EstimatorLabels;
}

const COPY: Record<Locale, Copy> = {
  en: {
    banner: "Preview — new pricing model, not active yet.",
    getStarted: "Start with Pro",
    heroTitle: "Pay for your size, never for your bookings",
    heroSub: "One simple plan. Everything included. No commission on bookings, ever.",
    plans: {
      free: { name: "Free", price: "€0", sub: "1 unit · ~15 bookings/mo", desc: "Booking engine + shareable widget.", cta: "Start free" },
      pro: { name: "Bedly Pro", price: "from €27", priceNote: "€19 base + €10/extra property + €8/unit", sub: "up to 5 properties / 30 units", desc: "Everything included — AI, multi-property, compliance.", cta: "Calculate your price", badge: "Most popular" },
      enterprise: { name: "Enterprise", price: "Custom", sub: "5+ properties or 30+ units", desc: "Everything + dedicated support & onboarding.", cta: "Contact us" },
    },
    compareTitle: "What's included",
    compareCols: { feature: "", free: "Free", pro: "Pro", enterprise: "Enterprise" },
    rows: [
      { label: "Bookings / month", free: "~15", pro: "Unlimited", enterprise: "Unlimited" },
      { label: "Multi-property", free: "—", pro: "✓", enterprise: "✓" },
      { label: "AI & concierge", free: "—", pro: "✓", enterprise: "✓" },
      { label: "Guest compliance", free: "—", pro: "✓", enterprise: "✓" },
      { label: "Support", free: "Community", pro: "Priority", enterprise: "Dedicated" },
    ],
    faqTitle: "Questions",
    faq: [
      { q: "How does pricing work?", a: "You pay €19 for your first property + €10 for each additional property + €8 per room/unit — monthly. A room and an apartment cost the same. No commission on bookings." },
      { q: "Is there an annual discount?", a: "Yes — pay 10 months, get 12 (~17% off). Toggle it in the estimator above." },
      { q: "Are there room limits or feature tiers?", a: "No caps and no feature paywall — everything is included in Pro. Above 5 properties or 30 units it becomes Enterprise (custom)." },
      { q: "Switzerland?", a: "The same numbers, billed in CHF." },
    ],
    estimator: {
      heading: "Calculate your price", subtitle: "How many properties and rooms do you run?",
      properties: "Properties", units: "Rooms / units", monthly: "Monthly", annual: "Annual", annualSave: "~17% off",
      perMonth: "/mo", perYear: "/yr", baseLabel: "Base (first property)", extraPropertiesLabel: "Additional properties", unitsLabel: "Rooms / units",
      enterpriseTitle: "You need Enterprise", enterpriseBody: "Above 5 properties or 30 units we tailor a plan for you.", enterpriseCta: "Contact us",
      chfNote: "Same amounts billed in CHF for Switzerland.", decrease: "Decrease", increase: "Increase",
    },
  },
  it: {
    banner: "Anteprima — nuovo modello di prezzo, non ancora attivo.",
    getStarted: "Inizia con Pro",
    heroTitle: "Paghi per la tua dimensione, mai sulle prenotazioni",
    heroSub: "Un solo piano semplice. Tutto incluso. Zero commissioni sulle prenotazioni.",
    plans: {
      free: { name: "Free", price: "€0", sub: "1 unità · ~15 prenotazioni/mese", desc: "Motore di prenotazione + widget condivisibile.", cta: "Inizia gratis" },
      pro: { name: "Bedly Pro", price: "da €27", priceNote: "€19 base + €10/proprietà agg. + €8/unità", sub: "fino a 5 proprietà / 30 unità", desc: "Tutto incluso — AI, multi-proprietà, compliance.", cta: "Calcola il tuo prezzo", badge: "Più scelto" },
      enterprise: { name: "Enterprise", price: "Su misura", sub: "5+ proprietà o 30+ unità", desc: "Tutto + supporto e onboarding dedicati.", cta: "Contattaci" },
    },
    compareTitle: "Cosa è incluso",
    compareCols: { feature: "", free: "Free", pro: "Pro", enterprise: "Enterprise" },
    rows: [
      { label: "Prenotazioni / mese", free: "~15", pro: "Illimitate", enterprise: "Illimitate" },
      { label: "Multi-proprietà", free: "—", pro: "✓", enterprise: "✓" },
      { label: "AI & concierge", free: "—", pro: "✓", enterprise: "✓" },
      { label: "Compliance ospiti", free: "—", pro: "✓", enterprise: "✓" },
      { label: "Supporto", free: "Community", pro: "Prioritario", enterprise: "Dedicato" },
    ],
    faqTitle: "Domande",
    faq: [
      { q: "Come funziona il prezzo?", a: "Paghi €19 per la prima proprietà + €10 per ogni proprietà aggiuntiva + €8 per camera/unità — al mese. Una camera e un appartamento costano uguale. Nessuna commissione sulle prenotazioni." },
      { q: "C'è uno sconto annuale?", a: "Sì — paghi 10 mesi, ne usi 12 (~17% di sconto). Attivalo nell'estimatore qui sopra." },
      { q: "Ci sono limiti di camere o tier di funzioni?", a: "Nessun limite e nessun paywall — tutto è incluso in Pro. Sopra 5 proprietà o 30 unità si passa a Enterprise (su misura)." },
      { q: "Svizzera?", a: "Stessi importi, fatturati in CHF." },
    ],
    estimator: {
      heading: "Calcola il tuo prezzo", subtitle: "Quante proprietà e camere gestisci?",
      properties: "Proprietà", units: "Camere / unità", monthly: "Mensile", annual: "Annuale", annualSave: "~17% di sconto",
      perMonth: "/mese", perYear: "/anno", baseLabel: "Base (prima proprietà)", extraPropertiesLabel: "Proprietà aggiuntive", unitsLabel: "Camere / unità",
      enterpriseTitle: "Ti serve Enterprise", enterpriseBody: "Sopra 5 proprietà o 30 unità creiamo un piano su misura per te.", enterpriseCta: "Contattaci",
      chfNote: "Stessi importi, fatturati in CHF per la Svizzera.", decrease: "Diminuisci", increase: "Aumenta",
    },
  },
  de: {
    banner: "Vorschau — neues Preismodell, noch nicht aktiv.",
    getStarted: "Mit Pro starten",
    heroTitle: "Zahlen Sie für Ihre Größe, nie für Ihre Buchungen",
    heroSub: "Ein einfacher Tarif. Alles inklusive. Keine Buchungsprovision.",
    plans: {
      free: { name: "Free", price: "€0", sub: "1 Einheit · ~15 Buchungen/Mon.", desc: "Buchungs-Engine + teilbares Widget.", cta: "Kostenlos starten" },
      pro: { name: "Bedly Pro", price: "ab €27", priceNote: "€19 Basis + €10/weitere Unterkunft + €8/Einheit", sub: "bis 5 Unterkünfte / 30 Einheiten", desc: "Alles inklusive — KI, Multi-Objekt, Compliance.", cta: "Preis berechnen", badge: "Beliebt" },
      enterprise: { name: "Enterprise", price: "Individuell", sub: "5+ Unterkünfte oder 30+ Einheiten", desc: "Alles + dedizierter Support & Onboarding.", cta: "Kontakt" },
    },
    compareTitle: "Was ist enthalten",
    compareCols: { feature: "", free: "Free", pro: "Pro", enterprise: "Enterprise" },
    rows: [
      { label: "Buchungen / Monat", free: "~15", pro: "Unbegrenzt", enterprise: "Unbegrenzt" },
      { label: "Multi-Objekt", free: "—", pro: "✓", enterprise: "✓" },
      { label: "KI & Concierge", free: "—", pro: "✓", enterprise: "✓" },
      { label: "Gäste-Compliance", free: "—", pro: "✓", enterprise: "✓" },
      { label: "Support", free: "Community", pro: "Priorität", enterprise: "Dediziert" },
    ],
    faqTitle: "Fragen",
    faq: [
      { q: "Wie funktioniert die Preisgestaltung?", a: "€19 für die erste Unterkunft + €10 je weitere Unterkunft + €8 pro Zimmer/Einheit — monatlich. Zimmer und Wohnung kosten gleich. Keine Buchungsprovision." },
      { q: "Gibt es einen Jahresrabatt?", a: "Ja — 10 Monate zahlen, 12 nutzen (~17% Rabatt). Im Rechner oben umschaltbar." },
      { q: "Zimmerlimits oder Feature-Stufen?", a: "Keine Limits, keine Paywall — alles ist in Pro enthalten. Über 5 Unterkünfte oder 30 Einheiten wird es Enterprise." },
      { q: "Schweiz?", a: "Dieselben Beträge, in CHF abgerechnet." },
    ],
    estimator: {
      heading: "Preis berechnen", subtitle: "Wie viele Unterkünfte und Zimmer haben Sie?",
      properties: "Unterkünfte", units: "Zimmer / Einheiten", monthly: "Monatlich", annual: "Jährlich", annualSave: "~17% Rabatt",
      perMonth: "/Mon.", perYear: "/Jahr", baseLabel: "Basis (erste Unterkunft)", extraPropertiesLabel: "Weitere Unterkünfte", unitsLabel: "Zimmer / Einheiten",
      enterpriseTitle: "Sie brauchen Enterprise", enterpriseBody: "Über 5 Unterkünfte oder 30 Einheiten erstellen wir einen individuellen Tarif.", enterpriseCta: "Kontakt",
      chfNote: "Dieselben Beträge, in CHF für die Schweiz.", decrease: "Verringern", increase: "Erhöhen",
    },
  },
  fr: {
    banner: "Aperçu — nouveau modèle de prix, pas encore actif.",
    getStarted: "Démarrer avec Pro",
    heroTitle: "Payez pour votre taille, jamais sur vos réservations",
    heroSub: "Un seul forfait simple. Tout inclus. Aucune commission sur les réservations.",
    plans: {
      free: { name: "Free", price: "€0", sub: "1 unité · ~15 réservations/mois", desc: "Moteur de réservation + widget partageable.", cta: "Commencer gratuitement" },
      pro: { name: "Bedly Pro", price: "dès €27", priceNote: "€19 base + €10/établissement suppl. + €8/unité", sub: "jusqu'à 5 établissements / 30 unités", desc: "Tout inclus — IA, multi-établissement, conformité.", cta: "Calculer mon prix", badge: "Populaire" },
      enterprise: { name: "Enterprise", price: "Sur mesure", sub: "5+ établissements ou 30+ unités", desc: "Tout + support et onboarding dédiés.", cta: "Nous contacter" },
    },
    compareTitle: "Ce qui est inclus",
    compareCols: { feature: "", free: "Free", pro: "Pro", enterprise: "Enterprise" },
    rows: [
      { label: "Réservations / mois", free: "~15", pro: "Illimité", enterprise: "Illimité" },
      { label: "Multi-établissement", free: "—", pro: "✓", enterprise: "✓" },
      { label: "IA & conciergerie", free: "—", pro: "✓", enterprise: "✓" },
      { label: "Conformité clients", free: "—", pro: "✓", enterprise: "✓" },
      { label: "Support", free: "Communauté", pro: "Prioritaire", enterprise: "Dédié" },
    ],
    faqTitle: "Questions",
    faq: [
      { q: "Comment fonctionne le prix ?", a: "€19 pour le premier établissement + €10 par établissement supplémentaire + €8 par chambre/unité — par mois. Une chambre et un appartement coûtent pareil. Aucune commission sur les réservations." },
      { q: "Y a-t-il une remise annuelle ?", a: "Oui — payez 10 mois, profitez-en 12 (~17% de remise). Activez-la dans l'estimateur ci-dessus." },
      { q: "Limites de chambres ou paliers de fonctions ?", a: "Aucune limite, aucun paywall — tout est inclus dans Pro. Au-delà de 5 établissements ou 30 unités, c'est Enterprise." },
      { q: "Suisse ?", a: "Les mêmes montants, facturés en CHF." },
    ],
    estimator: {
      heading: "Calculez votre prix", subtitle: "Combien d'établissements et de chambres gérez-vous ?",
      properties: "Établissements", units: "Chambres / unités", monthly: "Mensuel", annual: "Annuel", annualSave: "~17% de remise",
      perMonth: "/mois", perYear: "/an", baseLabel: "Base (premier établissement)", extraPropertiesLabel: "Établissements supplémentaires", unitsLabel: "Chambres / unités",
      enterpriseTitle: "Vous avez besoin d'Enterprise", enterpriseBody: "Au-delà de 5 établissements ou 30 unités, nous créons un forfait sur mesure.", enterpriseCta: "Nous contacter",
      chfNote: "Les mêmes montants, facturés en CHF pour la Suisse.", decrease: "Diminuer", increase: "Augmenter",
    },
  },
};

export function PricingPreview({ locale = "en", variant = "preview" }: { locale?: Locale; variant?: "preview" | "public" }) {
  const c = COPY[locale] ?? COPY.en;
  const ESTIMATOR_ID = "estimator";

  return (
    <main className="min-h-screen bg-muted/20">
      {variant === "public" && <MarketingNav locale={locale} />}
      {variant !== "public" && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-sm font-medium text-foreground">
          {c.banner}
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 py-12 lg:py-16 space-y-16">
        <div className="text-center max-w-2xl mx-auto">
          <h1 className="text-3xl lg:text-4xl font-extrabold text-foreground">{c.heroTitle}</h1>
          <p className="text-lg text-muted-foreground mt-3">{c.heroSub}</p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <Card>
            <CardContent className="px-6 pb-6 pt-8 flex flex-col h-full">
              <div className="text-lg font-bold">{c.plans.free.name}</div>
              <div className="text-3xl font-extrabold mt-2">{c.plans.free.price}</div>
              <div className="text-sm text-muted-foreground mt-1">{c.plans.free.sub}</div>
              <p className="text-sm text-muted-foreground mt-4 flex-1">{c.plans.free.desc}</p>
              <Button variant="outline" asChild className="mt-4 w-full"><a href="/signup">{c.plans.free.cta}</a></Button>
            </CardContent>
          </Card>

          <Card className="border-primary shadow-md relative">
            <CardContent className="px-6 pb-6 pt-8 flex flex-col h-full">
              <Badge className="absolute -top-3 left-6">{c.plans.pro.badge}</Badge>
              <div className="text-lg font-bold">{c.plans.pro.name}</div>
              <div className="text-3xl font-extrabold mt-2 text-primary">{c.plans.pro.price}<span className="text-base font-medium text-muted-foreground">/mo</span></div>
              <div className="text-xs text-muted-foreground mt-1">{c.plans.pro.priceNote}</div>
              <div className="text-sm text-muted-foreground mt-1">{c.plans.pro.sub}</div>
              <p className="text-sm text-foreground mt-4 flex-1 font-medium">{c.plans.pro.desc}</p>
              <Button asChild className="mt-4 w-full"><a href="/signup?plan=pro">{c.getStarted}</a></Button>
              <a href={`#${ESTIMATOR_ID}`} className="mt-2 text-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">{c.plans.pro.cta}</a>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="px-6 pb-6 pt-8 flex flex-col h-full">
              <div className="text-lg font-bold">{c.plans.enterprise.name}</div>
              <div className="text-3xl font-extrabold mt-2">{c.plans.enterprise.price}</div>
              <div className="text-sm text-muted-foreground mt-1">{c.plans.enterprise.sub}</div>
              <p className="text-sm text-muted-foreground mt-4 flex-1">{c.plans.enterprise.desc}</p>
              <Button variant="outline" asChild className="mt-4 w-full"><a href="mailto:hello@bedly.io">{c.plans.enterprise.cta}</a></Button>
            </CardContent>
          </Card>
        </div>

        <PriceEstimator labels={c.estimator} id={ESTIMATOR_ID} ctaLabel={c.getStarted} ctaHref="/signup?plan=pro" />

        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-6">{c.compareTitle}</h2>
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-4 font-medium text-muted-foreground">{c.compareCols.feature}</th>
                    <th className="p-4 font-semibold">{c.compareCols.free}</th>
                    <th className="p-4 font-semibold text-primary">{c.compareCols.pro}</th>
                    <th className="p-4 font-semibold">{c.compareCols.enterprise}</th>
                  </tr>
                </thead>
                <tbody>
                  {c.rows.map((r) => (
                    <tr key={r.label} className="border-b border-border last:border-0">
                      <td className="p-4 text-muted-foreground">{r.label}</td>
                      <td className="p-4 text-center">{r.free === "✓" ? <Check className="h-4 w-4 mx-auto text-foreground" /> : r.free}</td>
                      <td className="p-4 text-center">{r.pro === "✓" ? <Check className="h-4 w-4 mx-auto text-primary" /> : r.pro}</td>
                      <td className="p-4 text-center">{r.enterprise === "✓" ? <Check className="h-4 w-4 mx-auto text-foreground" /> : r.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>

        <div className="max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-6">{c.faqTitle}</h2>
          <div className="space-y-4">
            {c.faq.map((f) => (
              <div key={f.q} className="border-b border-border pb-4">
                <p className="font-semibold text-foreground">{f.q}</p>
                <p className="text-sm text-muted-foreground mt-1">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      {variant === "public" && <MarketingFooter locale={locale} />}
    </main>
  );
}
