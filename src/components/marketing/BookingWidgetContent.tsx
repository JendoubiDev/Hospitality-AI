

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
    heroSubtitle: "A beautiful, mobile-first booking page your guests will love. No account needed, no friction — just select dates, choose a room, and pay. Try it yourself.",
    heroCta: "Get your booking page",
    iframeTitle: "Try the Bedly booking widget",
    featuresEyebrow: "Why guests love it",
    featuresTitle: "Built for conversion, not complexity",
    features: [
      { title: "90-second booking", desc: "From landing to confirmed booking in under 90 seconds. No account creation, no friction." },
      { title: "Mobile-first", desc: "Designed for phones first. Responsive on all devices. Touch-optimized interactions." },
      { title: "Apple Pay & Google Pay", desc: "Guests pay with their preferred method. Cards, Apple Pay, Google Pay — all via Stripe." },
      { title: "Share anywhere", desc: "One beautiful link. Share it on Instagram, WhatsApp, your website, email, or a QR code." },
      { title: "Real-time availability", desc: "Rooms update instantly. No double bookings. Guests only see what's actually available." },
      { title: "Your brand, your look", desc: "Custom logo, colors, and tagline. The widget feels like part of your own website." },
    ],
    hostEyebrow: "For you, the host",
    hostTitle: "Set up once, receive bookings forever",
    hostSteps: [
      { title: "Add your rooms", desc: "Name, photos, price, amenities. Takes 5 minutes. AI writes descriptions if you want." },
      { title: "Share your link", desc: "Copy your unique booking URL. Paste it anywhere — Instagram, WhatsApp, your website." },
      { title: "Get paid directly", desc: "Stripe handles payments. Money goes to your bank. Zero commissions on Pro and Business." },
    ],
    guestEyebrow: "Guest experience",
    guestTitle: "5 steps, 90 seconds, no account needed",
    guestSubtitle: "Your guests go from selecting dates to confirmed booking in under 90 seconds. Every step is designed to be fast and frictionless.",
    guestSteps: [
      { title: "Select dates.", desc: "Pick check-in and check-out on a clean calendar." },
      { title: "Choose a room.", desc: "Browse with photos, prices, and amenities." },
      { title: "Add extras.", desc: "Breakfast, parking, transfer — one tap to add." },
      { title: "Enter details.", desc: "Name, email, phone. No account needed." },
      { title: "Pay & confirm.", desc: "Card, Apple Pay, or Google Pay via Stripe." },
    ],
    guestImageAlt: "Guest browsing their phone to book a stay",
    ctaTitle: "Ready to start receiving direct bookings?",
    ctaSubtitle: "Set up your booking page in 15 minutes. Free forever for 1 room. No credit card required.",
    ctaLabel: "Create your booking page",
    ctaSecondaryLabel: "See pricing",
    faq: [
      { q: "How long does it take a guest to book?", a: "About 90 seconds. Select dates, choose a room, add extras, enter basic info, and pay — all in one smooth flow. No account required." },
      { q: "What payment methods are supported?", a: "Credit/debit cards (Visa, Mastercard, Amex), Apple Pay, and Google Pay — all powered by Stripe. Funds go directly to your bank account." },
      { q: "Can I embed the widget on my website?", a: "Yes. You get a shareable link and an iframe embed code. Just paste it into your website, Instagram bio, or WhatsApp status." },
      { q: "Does it work on mobile?", a: "Yes. The widget is mobile-first — designed for phones first, then scales up for tablets and desktop. Your guests can book from anywhere." },
      { q: "Can I customize the look?", a: "On Pro and Business plans you can add your logo, brand colors, and tagline. The widget matches your brand automatically." },
      { q: "What happens when a guest books?", a: "You receive an instant notification (email + Slack). The booking appears in your dashboard. The guest gets a confirmation email with all the details." },
    ],
  },
  it: {
    eyebrow: "Widget di prenotazione",
    heroTitle: "I tuoi ospiti prenotano in 90 secondi",
    heroSubtitle: "Una pagina di prenotazione bella e mobile-first che i tuoi ospiti ameranno. Nessun account necessario, zero frizioni — basta selezionare le date, scegliere una camera e pagare. Provalo tu stesso.",
    heroCta: "Ottieni la tua pagina di prenotazione",
    iframeTitle: "Prova il widget di prenotazione Bedly",
    featuresEyebrow: "Perch\u00e9 gli ospiti lo adorano",
    featuresTitle: "Progettato per convertire, non per complicare",
    features: [
      { title: "Prenotazione in 90 secondi", desc: "Dall'arrivo alla prenotazione confermata in meno di 90 secondi. Nessuna registrazione, zero frizioni." },
      { title: "Mobile-first", desc: "Progettato prima per smartphone. Responsive su tutti i dispositivi. Interazioni ottimizzate per il touch." },
      { title: "Apple Pay e Google Pay", desc: "Gli ospiti pagano con il metodo preferito. Carte, Apple Pay, Google Pay — tutto tramite Stripe." },
      { title: "Condividi ovunque", desc: "Un unico link. Condividilo su Instagram, WhatsApp, il tuo sito web, email o un codice QR." },
      { title: "Disponibilit\u00e0 in tempo reale", desc: "Le camere si aggiornano istantaneamente. Nessuna doppia prenotazione. Gli ospiti vedono solo ci\u00f2 che \u00e8 realmente disponibile." },
      { title: "Il tuo brand, il tuo stile", desc: "Logo, colori e tagline personalizzati. Il widget sembra parte del tuo sito web." },
    ],
    hostEyebrow: "Per te, l'host",
    hostTitle: "Configura una volta, ricevi prenotazioni per sempre",
    hostSteps: [
      { title: "Aggiungi le tue camere", desc: "Nome, foto, prezzo, servizi. Bastano 5 minuti. L'IA scrive le descrizioni se vuoi." },
      { title: "Condividi il tuo link", desc: "Copia il tuo URL di prenotazione unico. Incollalo ovunque — Instagram, WhatsApp, il tuo sito." },
      { title: "Ricevi pagamenti diretti", desc: "Stripe gestisce i pagamenti. I soldi vanno sul tuo conto. Zero commissioni su Pro e Business." },
    ],
    guestEyebrow: "Esperienza dell'ospite",
    guestTitle: "5 passaggi, 90 secondi, nessun account necessario",
    guestSubtitle: "I tuoi ospiti passano dalla selezione delle date alla prenotazione confermata in meno di 90 secondi. Ogni passaggio \u00e8 pensato per essere veloce e senza frizioni.",
    guestSteps: [
      { title: "Seleziona le date.", desc: "Scegli check-in e check-out su un calendario pulito." },
      { title: "Scegli una camera.", desc: "Sfoglia con foto, prezzi e servizi." },
      { title: "Aggiungi extra.", desc: "Colazione, parcheggio, transfer — un tocco per aggiungere." },
      { title: "Inserisci i dati.", desc: "Nome, email, telefono. Nessun account necessario." },
      { title: "Paga e conferma.", desc: "Carta, Apple Pay o Google Pay tramite Stripe." },
    ],
    guestImageAlt: "Ospite che naviga sul telefono per prenotare un soggiorno",
    ctaTitle: "Pronto a ricevere prenotazioni dirette?",
    ctaSubtitle: "Configura la tua pagina di prenotazione in 15 minuti. Gratis per sempre per 1 camera. Nessuna carta di credito richiesta.",
    ctaLabel: "Crea la tua pagina di prenotazione",
    ctaSecondaryLabel: "Vedi i prezzi",
    faq: [
      { q: "Quanto tempo serve a un ospite per prenotare?", a: "Circa 90 secondi. Seleziona le date, scegli una camera, aggiungi extra, inserisci le informazioni di base e paga — tutto in un unico flusso fluido. Nessun account richiesto." },
      { q: "Quali metodi di pagamento sono supportati?", a: "Carte di credito/debito (Visa, Mastercard, Amex), Apple Pay e Google Pay — tutto tramite Stripe. I fondi vanno direttamente sul tuo conto bancario." },
      { q: "Posso integrare il widget nel mio sito web?", a: "S\u00ec. Ricevi un link condivisibile e un codice iframe. Basta incollarlo nel tuo sito, nella bio di Instagram o nello stato di WhatsApp." },
      { q: "Funziona su mobile?", a: "S\u00ec. Il widget \u00e8 mobile-first — progettato prima per smartphone, poi si adatta a tablet e desktop. I tuoi ospiti possono prenotare ovunque." },
      { q: "Posso personalizzare l'aspetto?", a: "Con i piani Pro e Business puoi aggiungere il tuo logo, i colori del brand e la tagline. Il widget si adatta automaticamente al tuo brand." },
      { q: "Cosa succede quando un ospite prenota?", a: "Ricevi una notifica istantanea (email + Slack). La prenotazione appare nella tua dashboard. L'ospite riceve un'email di conferma con tutti i dettagli." },
    ],
  },
  de: {
    eyebrow: "Buchungs-Widget",
    heroTitle: "Ihre G\u00e4ste buchen in 90 Sekunden",
    heroSubtitle: "Eine sch\u00f6ne, mobile-first Buchungsseite, die Ihre G\u00e4ste lieben werden. Kein Konto n\u00f6tig, keine H\u00fcrden — einfach Daten w\u00e4hlen, Zimmer aussuchen und bezahlen. Probieren Sie es selbst aus.",
    heroCta: "Ihre Buchungsseite erstellen",
    iframeTitle: "Testen Sie das Bedly Buchungs-Widget",
    featuresEyebrow: "Warum G\u00e4ste es lieben",
    featuresTitle: "Gebaut f\u00fcr Konversion, nicht Komplexit\u00e4t",
    features: [
      { title: "Buchung in 90 Sekunden", desc: "Vom Seitenaufruf zur best\u00e4tigten Buchung in unter 90 Sekunden. Keine Registrierung, keine H\u00fcrden." },
      { title: "Mobile-first", desc: "Zuerst f\u00fcr Smartphones entwickelt. Responsive auf allen Ger\u00e4ten. Touch-optimierte Interaktionen." },
      { title: "Apple Pay & Google Pay", desc: "G\u00e4ste bezahlen mit ihrer bevorzugten Methode. Karten, Apple Pay, Google Pay — alles \u00fcber Stripe." },
      { title: "\u00dcberall teilen", desc: "Ein einziger sch\u00f6ner Link. Teilen Sie ihn auf Instagram, WhatsApp, Ihrer Website, per E-Mail oder als QR-Code." },
      { title: "Echtzeit-Verf\u00fcgbarkeit", desc: "Zimmer werden sofort aktualisiert. Keine Doppelbuchungen. G\u00e4ste sehen nur, was tats\u00e4chlich verf\u00fcgbar ist." },
      { title: "Ihre Marke, Ihr Look", desc: "Eigenes Logo, Farben und Tagline. Das Widget f\u00fcgt sich nahtlos in Ihre eigene Website ein." },
    ],
    hostEyebrow: "F\u00fcr Sie als Gastgeber",
    hostTitle: "Einmal einrichten, f\u00fcr immer Buchungen erhalten",
    hostSteps: [
      { title: "Zimmer hinzuf\u00fcgen", desc: "Name, Fotos, Preis, Ausstattung. Dauert 5 Minuten. KI schreibt Beschreibungen auf Wunsch." },
      { title: "Link teilen", desc: "Kopieren Sie Ihre einzigartige Buchungs-URL. F\u00fcgen Sie sie \u00fcberall ein — Instagram, WhatsApp, Ihre Website." },
      { title: "Direkt bezahlt werden", desc: "Stripe wickelt Zahlungen ab. Geld geht auf Ihr Konto. Null Provisionen bei Pro und Business." },
    ],
    guestEyebrow: "G\u00e4steerlebnis",
    guestTitle: "5 Schritte, 90 Sekunden, kein Konto n\u00f6tig",
    guestSubtitle: "Ihre G\u00e4ste gelangen von der Datumsauswahl zur best\u00e4tigten Buchung in unter 90 Sekunden. Jeder Schritt ist auf Schnelligkeit und Einfachheit ausgelegt.",
    guestSteps: [
      { title: "Daten w\u00e4hlen.", desc: "Check-in und Check-out auf einem \u00fcbersichtlichen Kalender ausw\u00e4hlen." },
      { title: "Zimmer w\u00e4hlen.", desc: "Mit Fotos, Preisen und Ausstattung durchsuchen." },
      { title: "Extras hinzuf\u00fcgen.", desc: "Fr\u00fchst\u00fcck, Parkplatz, Transfer — ein Tipp zum Hinzuf\u00fcgen." },
      { title: "Daten eingeben.", desc: "Name, E-Mail, Telefon. Kein Konto n\u00f6tig." },
      { title: "Bezahlen & best\u00e4tigen.", desc: "Karte, Apple Pay oder Google Pay \u00fcber Stripe." },
    ],
    guestImageAlt: "Gast, der auf dem Smartphone einen Aufenthalt bucht",
    ctaTitle: "Bereit, Direktbuchungen zu erhalten?",
    ctaSubtitle: "Richten Sie Ihre Buchungsseite in 15 Minuten ein. F\u00fcr immer kostenlos f\u00fcr 1 Zimmer. Keine Kreditkarte erforderlich.",
    ctaLabel: "Buchungsseite erstellen",
    ctaSecondaryLabel: "Preise ansehen",
    faq: [
      { q: "Wie lange braucht ein Gast zum Buchen?", a: "Etwa 90 Sekunden. Daten w\u00e4hlen, Zimmer aussuchen, Extras hinzuf\u00fcgen, Grunddaten eingeben und bezahlen — alles in einem fl\u00fcssigen Ablauf. Kein Konto erforderlich." },
      { q: "Welche Zahlungsmethoden werden unterst\u00fctzt?", a: "Kredit-/Debitkarten (Visa, Mastercard, Amex), Apple Pay und Google Pay — alles \u00fcber Stripe. Die Gelder gehen direkt auf Ihr Bankkonto." },
      { q: "Kann ich das Widget auf meiner Website einbetten?", a: "Ja. Sie erhalten einen teilbaren Link und einen Iframe-Einbettungscode. Einfach auf Ihrer Website, in der Instagram-Bio oder im WhatsApp-Status einf\u00fcgen." },
      { q: "Funktioniert es auf dem Handy?", a: "Ja. Das Widget ist mobile-first — zuerst f\u00fcr Smartphones konzipiert, dann f\u00fcr Tablets und Desktop skaliert. Ihre G\u00e4ste k\u00f6nnen von \u00fcberall buchen." },
      { q: "Kann ich das Aussehen anpassen?", a: "Mit den Pl\u00e4nen Pro und Business k\u00f6nnen Sie Ihr Logo, Ihre Markenfarben und Ihre Tagline hinzuf\u00fcgen. Das Widget passt sich automatisch an Ihre Marke an." },
      { q: "Was passiert, wenn ein Gast bucht?", a: "Sie erhalten eine sofortige Benachrichtigung (E-Mail + Slack). Die Buchung erscheint in Ihrem Dashboard. Der Gast erh\u00e4lt eine Best\u00e4tigungs-E-Mail mit allen Details." },
    ],
  },
  fr: {
    eyebrow: "Widget de r\u00e9servation",
    heroTitle: "Vos clients r\u00e9servent en 90 secondes",
    heroSubtitle: "Une belle page de r\u00e9servation mobile-first que vos clients adoreront. Aucun compte n\u00e9cessaire, z\u00e9ro friction — il suffit de choisir les dates, s\u00e9lectionner une chambre et payer. Essayez par vous-m\u00eame.",
    heroCta: "Obtenir votre page de r\u00e9servation",
    iframeTitle: "Essayez le widget de r\u00e9servation Bedly",
    featuresEyebrow: "Pourquoi les clients l'adorent",
    featuresTitle: "Con\u00e7u pour convertir, pas pour compliquer",
    features: [
      { title: "R\u00e9servation en 90 secondes", desc: "De l'arriv\u00e9e sur la page \u00e0 la r\u00e9servation confirm\u00e9e en moins de 90 secondes. Aucune inscription, z\u00e9ro friction." },
      { title: "Mobile-first", desc: "Con\u00e7u d'abord pour les smartphones. Responsive sur tous les appareils. Interactions optimis\u00e9es pour le tactile." },
      { title: "Apple Pay et Google Pay", desc: "Les clients paient avec leur m\u00e9thode pr\u00e9f\u00e9r\u00e9e. Cartes, Apple Pay, Google Pay — le tout via Stripe." },
      { title: "Partagez partout", desc: "Un seul beau lien. Partagez-le sur Instagram, WhatsApp, votre site web, par email ou en QR code." },
      { title: "Disponibilit\u00e9 en temps r\u00e9el", desc: "Les chambres se mettent \u00e0 jour instantan\u00e9ment. Aucune double r\u00e9servation. Les clients ne voient que ce qui est r\u00e9ellement disponible." },
      { title: "Votre marque, votre style", desc: "Logo, couleurs et slogan personnalis\u00e9s. Le widget s'int\u00e8gre naturellement \u00e0 votre propre site web." },
    ],
    hostEyebrow: "Pour vous, l'h\u00f4te",
    hostTitle: "Configurez une fois, recevez des r\u00e9servations pour toujours",
    hostSteps: [
      { title: "Ajoutez vos chambres", desc: "Nom, photos, prix, \u00e9quipements. 5 minutes suffisent. L'IA r\u00e9dige les descriptions si vous le souhaitez." },
      { title: "Partagez votre lien", desc: "Copiez votre URL de r\u00e9servation unique. Collez-la partout — Instagram, WhatsApp, votre site web." },
      { title: "Soyez pay\u00e9 directement", desc: "Stripe g\u00e8re les paiements. L'argent va sur votre compte. Z\u00e9ro commission sur Pro et Business." },
    ],
    guestEyebrow: "Exp\u00e9rience client",
    guestTitle: "5 \u00e9tapes, 90 secondes, aucun compte n\u00e9cessaire",
    guestSubtitle: "Vos clients passent de la s\u00e9lection des dates \u00e0 la r\u00e9servation confirm\u00e9e en moins de 90 secondes. Chaque \u00e9tape est con\u00e7ue pour \u00eatre rapide et sans friction.",
    guestSteps: [
      { title: "Choisir les dates.", desc: "S\u00e9lectionnez l'arriv\u00e9e et le d\u00e9part sur un calendrier \u00e9pur\u00e9." },
      { title: "Choisir une chambre.", desc: "Parcourez avec photos, prix et \u00e9quipements." },
      { title: "Ajouter des extras.", desc: "Petit-d\u00e9jeuner, parking, transfert — un geste pour ajouter." },
      { title: "Saisir vos coordonn\u00e9es.", desc: "Nom, email, t\u00e9l\u00e9phone. Aucun compte n\u00e9cessaire." },
      { title: "Payer et confirmer.", desc: "Carte, Apple Pay ou Google Pay via Stripe." },
    ],
    guestImageAlt: "Client parcourant son t\u00e9l\u00e9phone pour r\u00e9server un s\u00e9jour",
    ctaTitle: "Pr\u00eat \u00e0 recevoir des r\u00e9servations directes ?",
    ctaSubtitle: "Configurez votre page de r\u00e9servation en 15 minutes. Gratuit pour toujours pour 1 chambre. Aucune carte de cr\u00e9dit requise.",
    ctaLabel: "Cr\u00e9er votre page de r\u00e9servation",
    ctaSecondaryLabel: "Voir les tarifs",
    faq: [
      { q: "Combien de temps faut-il \u00e0 un client pour r\u00e9server ?", a: "Environ 90 secondes. Choisir les dates, s\u00e9lectionner une chambre, ajouter des extras, saisir les informations de base et payer — le tout en un seul flux fluide. Aucun compte requis." },
      { q: "Quels moyens de paiement sont accept\u00e9s ?", a: "Cartes de cr\u00e9dit/d\u00e9bit (Visa, Mastercard, Amex), Apple Pay et Google Pay — le tout via Stripe. Les fonds sont vers\u00e9s directement sur votre compte bancaire." },
      { q: "Puis-je int\u00e9grer le widget sur mon site web ?", a: "Oui. Vous recevez un lien partageable et un code iframe. Il suffit de le coller sur votre site, dans votre bio Instagram ou votre statut WhatsApp." },
      { q: "Fonctionne-t-il sur mobile ?", a: "Oui. Le widget est mobile-first — con\u00e7u d'abord pour les smartphones, puis adapt\u00e9 aux tablettes et au bureau. Vos clients peuvent r\u00e9server de n'importe o\u00f9." },
      { q: "Puis-je personnaliser l'apparence ?", a: "Avec les plans Pro et Business, vous pouvez ajouter votre logo, vos couleurs de marque et votre slogan. Le widget s'adapte automatiquement \u00e0 votre marque." },
      { q: "Que se passe-t-il quand un client r\u00e9serve ?", a: "Vous recevez une notification instantan\u00e9e (email + Slack). La r\u00e9servation appara\u00eet dans votre tableau de bord. Le client re\u00e7oit un email de confirmation avec tous les d\u00e9tails." },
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
