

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
import { Smartphone, Zap, CreditCard, Globe, Clock, Palette } from "lucide-react";
import type { MarketingLocale } from "@/lib/i18n/marketing-translations";

const t: Record<MarketingLocale, {
  eyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  iframeTitle: string;
  featuresEyebrow: string;
  featuresTitle: string;
  features: { title: string; desc: string }[];
  hostEyebrow: string;
  hostTitle: string;
  hostSteps: { title: string; desc: string }[];
  guestEyebrow: string;
  guestTitle: string;
  guestSubtitle: string;
  guestSteps: { title: string; desc: string }[];
  guestImageAlt: string;
  ctaTitle: string;
  ctaSubtitle: string;
  ctaLabel: string;
  ctaSecondaryLabel: string;
  faq: { q: string; a: string }[];
}> = {
  en: {
    eyebrow: "Booking widget",
    heroTitle: "Your guests book in 90 seconds",
    heroSubtitle: "A mobile-first booking page — no account, no friction, just book and pay.",
    heroCta: "Get your booking page",
    iframeTitle: "Try the Bedly booking widget",
    featuresEyebrow: "Why guests love it",
    featuresTitle: "Built for conversion, not complexity",
    features: [
      { title: "90-second booking", desc: "Landing to confirmed in under 90 seconds." },
      { title: "Mobile-first", desc: "Designed for phones, responsive everywhere." },
      { title: "Apple Pay & Google Pay", desc: "Cards, Apple Pay, Google Pay via Stripe." },
      { title: "Share anywhere", desc: "One link for Instagram, WhatsApp, QR." },
      { title: "Real-time availability", desc: "Instant updates, no double bookings." },
      { title: "Your brand, your look", desc: "Custom logo, colors, and tagline." },
    ],
    hostEyebrow: "For you, the host",
    hostTitle: "Set up once, receive bookings forever",
    hostSteps: [
      { title: "Add your rooms", desc: "Photos, price, amenities. AI writes descriptions." },
      { title: "Share your link", desc: "Paste your booking URL anywhere." },
      { title: "Get paid directly", desc: "Stripe to your bank. Zero commissions." },
    ],
    guestEyebrow: "Guest experience",
    guestTitle: "5 steps, 90 seconds, no account needed",
    guestSubtitle: "From selecting dates to confirmed booking in 90 seconds — fast and frictionless.",
    guestSteps: [
      { title: "Select dates.", desc: "Pick check-in and check-out." },
      { title: "Choose a room.", desc: "Photos, prices, and amenities." },
      { title: "Add extras.", desc: "Breakfast, parking, transfer." },
      { title: "Enter details.", desc: "Name, email, phone." },
      { title: "Pay & confirm.", desc: "Card, Apple Pay, or Google Pay." },
    ],
    guestImageAlt: "Guest browsing their phone to book a stay",
    ctaTitle: "Ready to start receiving direct bookings?",
    ctaSubtitle: "Free forever for 1 room. No credit card required.",
    ctaLabel: "Create your booking page",
    ctaSecondaryLabel: "See pricing",
    faq: [
      { q: "How long does it take a guest to book?", a: "About 90 seconds. Select dates, pick a room, pay. No account needed." },
      { q: "What payment methods are supported?", a: "Visa, Mastercard, Amex, Apple Pay, and Google Pay via Stripe. Funds go directly to your bank." },
      { q: "Can I embed the widget on my website?", a: "Yes. You get a shareable link and an iframe embed code." },
      { q: "Does it work on mobile?", a: "Yes. Mobile-first design that scales to tablets and desktop." },
      { q: "Can I customize the look?", a: "Pro and Business plans include your logo, brand colors, and tagline." },
      { q: "What happens when a guest books?", a: "Instant notification via email + Slack. The guest gets a confirmation email." },
    ],
  },
  it: {
    eyebrow: "Widget di prenotazione",
    heroTitle: "I tuoi ospiti prenotano in 90 secondi",
    heroSubtitle: "Pagina di prenotazione mobile-first — nessun account, zero frizioni, prenota e paga.",
    heroCta: "Ottieni la tua pagina di prenotazione",
    iframeTitle: "Prova il widget di prenotazione Bedly",
    featuresEyebrow: "Perch\u00e9 gli ospiti lo adorano",
    featuresTitle: "Progettato per convertire, non complicare",
    features: [
      { title: "Prenotazione in 90 secondi", desc: "Dalla pagina alla conferma in 90 secondi." },
      { title: "Mobile-first", desc: "Pensato per smartphone, responsive ovunque." },
      { title: "Apple Pay e Google Pay", desc: "Carte, Apple Pay, Google Pay via Stripe." },
      { title: "Condividi ovunque", desc: "Un link per Instagram, WhatsApp, QR." },
      { title: "Disponibilit\u00e0 in tempo reale", desc: "Aggiornamento istantaneo, nessuna doppia prenotazione." },
      { title: "Il tuo brand, il tuo stile", desc: "Logo, colori e tagline personalizzati." },
    ],
    hostEyebrow: "Per te, l'host",
    hostTitle: "Configura una volta, ricevi prenotazioni per sempre",
    hostSteps: [
      { title: "Aggiungi le tue camere", desc: "Foto, prezzo, servizi. L'IA scrive le descrizioni." },
      { title: "Condividi il tuo link", desc: "Incolla il tuo URL ovunque." },
      { title: "Ricevi pagamenti diretti", desc: "Stripe sul tuo conto. Zero commissioni." },
    ],
    guestEyebrow: "Esperienza dell'ospite",
    guestTitle: "5 passaggi, 90 secondi, nessun account",
    guestSubtitle: "Dalla scelta delle date alla conferma in 90 secondi — veloce e senza frizioni.",
    guestSteps: [
      { title: "Seleziona le date.", desc: "Scegli check-in e check-out." },
      { title: "Scegli una camera.", desc: "Foto, prezzi e servizi." },
      { title: "Aggiungi extra.", desc: "Colazione, parcheggio, transfer." },
      { title: "Inserisci i dati.", desc: "Nome, email, telefono." },
      { title: "Paga e conferma.", desc: "Carta, Apple Pay o Google Pay." },
    ],
    guestImageAlt: "Ospite che prenota dal telefono",
    ctaTitle: "Pronto a ricevere prenotazioni dirette?",
    ctaSubtitle: "Gratis per sempre per 1 camera. Nessuna carta di credito.",
    ctaLabel: "Crea la tua pagina di prenotazione",
    ctaSecondaryLabel: "Vedi i prezzi",
    faq: [
      { q: "Quanto tempo serve per prenotare?", a: "Circa 90 secondi. Scegli date, camera, paga. Nessun account." },
      { q: "Quali metodi di pagamento sono supportati?", a: "Visa, Mastercard, Amex, Apple Pay e Google Pay via Stripe. Fondi diretti sul tuo conto." },
      { q: "Posso integrare il widget nel mio sito?", a: "S\u00ec. Ricevi un link condivisibile e un codice iframe." },
      { q: "Funziona su mobile?", a: "S\u00ec. Design mobile-first che si adatta a tablet e desktop." },
      { q: "Posso personalizzare l'aspetto?", a: "I piani Pro e Business includono logo, colori e tagline." },
      { q: "Cosa succede quando un ospite prenota?", a: "Notifica istantanea via email + Slack. L'ospite riceve la conferma." },
    ],
  },
  de: {
    eyebrow: "Buchungs-Widget",
    heroTitle: "Ihre G\u00e4ste buchen in 90 Sekunden",
    heroSubtitle: "Mobile-first Buchungsseite — kein Konto, keine H\u00fcrden, einfach buchen und bezahlen.",
    heroCta: "Ihre Buchungsseite erstellen",
    iframeTitle: "Testen Sie das Bedly Buchungs-Widget",
    featuresEyebrow: "Warum G\u00e4ste es lieben",
    featuresTitle: "Gebaut f\u00fcr Konversion, nicht Komplexit\u00e4t",
    features: [
      { title: "Buchung in 90 Sekunden", desc: "Vom Seitenaufruf zur Best\u00e4tigung in 90 Sekunden." },
      { title: "Mobile-first", desc: "F\u00fcr Smartphones gemacht, \u00fcberall responsive." },
      { title: "Apple Pay & Google Pay", desc: "Karten, Apple Pay, Google Pay via Stripe." },
      { title: "\u00dcberall teilen", desc: "Ein Link f\u00fcr Instagram, WhatsApp, QR." },
      { title: "Echtzeit-Verf\u00fcgbarkeit", desc: "Sofortige Updates, keine Doppelbuchungen." },
      { title: "Ihre Marke, Ihr Look", desc: "Eigenes Logo, Farben und Tagline." },
    ],
    hostEyebrow: "F\u00fcr Sie als Gastgeber",
    hostTitle: "Einmal einrichten, f\u00fcr immer Buchungen erhalten",
    hostSteps: [
      { title: "Zimmer hinzuf\u00fcgen", desc: "Fotos, Preis, Ausstattung. KI schreibt Beschreibungen." },
      { title: "Link teilen", desc: "Buchungs-URL \u00fcberall einf\u00fcgen." },
      { title: "Direkt bezahlt werden", desc: "Stripe auf Ihr Konto. Null Provisionen." },
    ],
    guestEyebrow: "G\u00e4steerlebnis",
    guestTitle: "5 Schritte, 90 Sekunden, kein Konto n\u00f6tig",
    guestSubtitle: "Von der Datumsauswahl zur Best\u00e4tigung in 90 Sekunden — schnell und reibungslos.",
    guestSteps: [
      { title: "Daten w\u00e4hlen.", desc: "Check-in und Check-out w\u00e4hlen." },
      { title: "Zimmer w\u00e4hlen.", desc: "Fotos, Preise, Ausstattung." },
      { title: "Extras hinzuf\u00fcgen.", desc: "Fr\u00fchst\u00fcck, Parkplatz, Transfer." },
      { title: "Daten eingeben.", desc: "Name, E-Mail, Telefon." },
      { title: "Bezahlen & best\u00e4tigen.", desc: "Karte, Apple Pay oder Google Pay." },
    ],
    guestImageAlt: "Gast bucht auf dem Smartphone",
    ctaTitle: "Bereit f\u00fcr Direktbuchungen?",
    ctaSubtitle: "F\u00fcr immer kostenlos f\u00fcr 1 Zimmer. Keine Kreditkarte erforderlich.",
    ctaLabel: "Buchungsseite erstellen",
    ctaSecondaryLabel: "Preise ansehen",
    faq: [
      { q: "Wie lange braucht ein Gast zum Buchen?", a: "Etwa 90 Sekunden. Daten, Zimmer, bezahlen. Kein Konto n\u00f6tig." },
      { q: "Welche Zahlungsmethoden werden unterst\u00fctzt?", a: "Visa, Mastercard, Amex, Apple Pay und Google Pay via Stripe. Direkt auf Ihr Konto." },
      { q: "Kann ich das Widget einbetten?", a: "Ja. Sie erhalten einen Link und einen Iframe-Code." },
      { q: "Funktioniert es auf dem Handy?", a: "Ja. Mobile-first Design, skaliert f\u00fcr Tablets und Desktop." },
      { q: "Kann ich das Aussehen anpassen?", a: "Pro und Business enthalten Logo, Markenfarben und Tagline." },
      { q: "Was passiert, wenn ein Gast bucht?", a: "Sofortige Benachrichtigung per E-Mail + Slack. Der Gast erh\u00e4lt eine Best\u00e4tigung." },
    ],
  },
  fr: {
    eyebrow: "Widget de r\u00e9servation",
    heroTitle: "Vos clients r\u00e9servent en 90 secondes",
    heroSubtitle: "Page de r\u00e9servation mobile-first — aucun compte, z\u00e9ro friction, r\u00e9servez et payez.",
    heroCta: "Obtenir votre page de r\u00e9servation",
    iframeTitle: "Essayez le widget de r\u00e9servation Bedly",
    featuresEyebrow: "Pourquoi les clients l'adorent",
    featuresTitle: "Con\u00e7u pour convertir, pas compliquer",
    features: [
      { title: "R\u00e9servation en 90 secondes", desc: "De la page \u00e0 la confirmation en 90 secondes." },
      { title: "Mobile-first", desc: "Con\u00e7u pour smartphones, responsive partout." },
      { title: "Apple Pay et Google Pay", desc: "Cartes, Apple Pay, Google Pay via Stripe." },
      { title: "Partagez partout", desc: "Un lien pour Instagram, WhatsApp, QR." },
      { title: "Disponibilit\u00e9 en temps r\u00e9el", desc: "Mises \u00e0 jour instantan\u00e9es, aucune double r\u00e9servation." },
      { title: "Votre marque, votre style", desc: "Logo, couleurs et slogan personnalis\u00e9s." },
    ],
    hostEyebrow: "Pour vous, l'h\u00f4te",
    hostTitle: "Configurez une fois, recevez des r\u00e9servations pour toujours",
    hostSteps: [
      { title: "Ajoutez vos chambres", desc: "Photos, prix, \u00e9quipements. L'IA r\u00e9dige les descriptions." },
      { title: "Partagez votre lien", desc: "Collez votre URL partout." },
      { title: "Soyez pay\u00e9 directement", desc: "Stripe sur votre compte. Z\u00e9ro commission." },
    ],
    guestEyebrow: "Exp\u00e9rience client",
    guestTitle: "5 \u00e9tapes, 90 secondes, aucun compte",
    guestSubtitle: "Du choix des dates \u00e0 la confirmation en 90 secondes — rapide et sans friction.",
    guestSteps: [
      { title: "Choisir les dates.", desc: "Arriv\u00e9e et d\u00e9part." },
      { title: "Choisir une chambre.", desc: "Photos, prix, \u00e9quipements." },
      { title: "Ajouter des extras.", desc: "Petit-d\u00e9jeuner, parking, transfert." },
      { title: "Saisir vos coordonn\u00e9es.", desc: "Nom, email, t\u00e9l\u00e9phone." },
      { title: "Payer et confirmer.", desc: "Carte, Apple Pay ou Google Pay." },
    ],
    guestImageAlt: "Client r\u00e9servant depuis son t\u00e9l\u00e9phone",
    ctaTitle: "Pr\u00eat \u00e0 recevoir des r\u00e9servations directes ?",
    ctaSubtitle: "Gratuit pour toujours pour 1 chambre. Aucune carte de cr\u00e9dit requise.",
    ctaLabel: "Cr\u00e9er votre page de r\u00e9servation",
    ctaSecondaryLabel: "Voir les tarifs",
    faq: [
      { q: "Combien de temps pour r\u00e9server ?", a: "Environ 90 secondes. Dates, chambre, paiement. Aucun compte requis." },
      { q: "Quels moyens de paiement ?", a: "Visa, Mastercard, Amex, Apple Pay et Google Pay via Stripe. Fonds directs sur votre compte." },
      { q: "Puis-je int\u00e9grer le widget sur mon site ?", a: "Oui. Vous recevez un lien partageable et un code iframe." },
      { q: "Fonctionne-t-il sur mobile ?", a: "Oui. Design mobile-first, adapt\u00e9 aux tablettes et desktop." },
      { q: "Puis-je personnaliser l'apparence ?", a: "Pro et Business incluent logo, couleurs et slogan." },
      { q: "Que se passe-t-il quand un client r\u00e9serve ?", a: "Notification instantan\u00e9e par email + Slack. Le client re\u00e7oit une confirmation." },
    ],
  },
};

const featureIcons = [
  <Clock key="clock" size={20} className="text-primary" />,
  <Smartphone key="phone" size={20} className="text-primary" />,
  <CreditCard key="card" size={20} className="text-primary" />,
  <Globe key="globe" size={20} className="text-primary" />,
  <Zap key="zap" size={20} className="text-primary" />,
  <Palette key="palette" size={20} className="text-primary" />,
];

const hostStepIcons = [
  <Zap key="zap" size={24} className="text-primary" />,
  <Globe key="globe" size={24} className="text-primary" />,
  <CreditCard key="card" size={24} className="text-primary" />,
];

const guestStepIcons = [
  <Clock key="clock" size={18} />,
  <Smartphone key="phone" size={18} />,
  <Zap key="zap" size={18} />,
  <Globe key="globe" size={18} />,
  <CreditCard key="card" size={18} />,
];

export function BookingWidgetContent({ locale = "en" }: { locale?: MarketingLocale }) {
  const s = t[locale];

  return (
    <main className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: s.faq.map((item: { q: string; a: string }) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          }),
        }}
      />
      <BreadcrumbSchema items={[{ name: "Home", href: "/" }, { name: "Features", href: "/features" }, { name: "Booking Widget", href: "/features/booking-widget" }]} />
      <FeatureSchema name="Booking Widget" description="Beautiful booking page for B&Bs. Guests book in 3 taps." featureList="Direct bookings, Date selection, Room selection, Extras, Payment via Stripe" />
      <MarketingNav locale={locale} />

      {/* 1. Hero with live widget iframe — transparent */}
      <FeatureHero
        badge={s.eyebrow}
        title={s.heroTitle}
        subtitle={s.heroSubtitle}
        visual={
          <div className="rounded-2xl border border-border shadow-2xl overflow-hidden bg-card w-full max-w-sm">
            <div className="h-[520px] overflow-hidden">
              <iframe
                src="/book/00000000-0000-0000-0000-000000000001?demo=true"
                className="w-full h-full border-0"
                title={s.iframeTitle}
              />
            </div>
          </div>
        }
      >
        <Button size="lg" asChild>
          <a href="/signup">{s.heroCta}</a>
        </Button>
      </FeatureHero>

      {/* 2. FeatureGrid — bg-muted/50 (built-in) */}
      <FeatureGrid
        badge={s.featuresEyebrow}
        title={s.featuresTitle}
        items={s.features.map((item, i) => ({
          icon: featureIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
      />

      {/* 3. FeatureSteps — transparent */}
      <FeatureSteps
        badge={s.hostEyebrow}
        title={s.hostTitle}
        steps={s.hostSteps.map((step, i) => ({
          icon: hostStepIcons[i],
          title: step.title,
          desc: step.desc,
        }))}
      />

      {/* 4. Stats — bg-muted/50 */}
      <FeatureStats
        items={[
          { value: "90s", label: locale === "it" ? "Tempo di prenotazione" : locale === "de" ? "Buchungszeit" : locale === "fr" ? "Temps de r\u00e9servation" : "Booking time" },
          { value: "0%", label: locale === "it" ? "Commissioni" : locale === "de" ? "Provisionen" : locale === "fr" ? "Commissions" : "Commission fees" },
          { value: "0", label: locale === "it" ? "Account richiesti" : locale === "de" ? "Konten erforderlich" : locale === "fr" ? "Comptes requis" : "Accounts required" },
        ]}
        bg="muted"
      />

      {/* 5. BuiltFor — transparent */}
      <FeatureBuiltFor
        badge={s.guestEyebrow}
        title={s.guestTitle}
        subtitle={s.guestSubtitle}
        image="/images/builtfor-host.jpg"
        imageAlt={s.guestImageAlt}
        items={s.guestSteps.map((item, i) => ({
          icon: guestStepIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
        className="bg-transparent"
      />

      <CTASection
        title={s.ctaTitle}
        subtitle={s.ctaSubtitle}
        cta={{ label: s.ctaLabel, href: "/signup" }}
      />

      <MarketingFaq items={s.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
