"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FadeIn } from "@/components/marketing/FadeIn";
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
    featuresEyebrow: "Perché gli ospiti lo adorano",
    featuresTitle: "Progettato per convertire, non per complicare",
    features: [
      { title: "Prenotazione in 90 secondi", desc: "Dall'arrivo alla prenotazione confermata in meno di 90 secondi. Nessuna registrazione, zero frizioni." },
      { title: "Mobile-first", desc: "Progettato prima per smartphone. Responsive su tutti i dispositivi. Interazioni ottimizzate per il touch." },
      { title: "Apple Pay e Google Pay", desc: "Gli ospiti pagano con il metodo preferito. Carte, Apple Pay, Google Pay — tutto tramite Stripe." },
      { title: "Condividi ovunque", desc: "Un unico link. Condividilo su Instagram, WhatsApp, il tuo sito web, email o un codice QR." },
      { title: "Disponibilità in tempo reale", desc: "Le camere si aggiornano istantaneamente. Nessuna doppia prenotazione. Gli ospiti vedono solo ciò che è realmente disponibile." },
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
    guestSubtitle: "I tuoi ospiti passano dalla selezione delle date alla prenotazione confermata in meno di 90 secondi. Ogni passaggio è pensato per essere veloce e senza frizioni.",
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
      { q: "Posso integrare il widget nel mio sito web?", a: "Sì. Ricevi un link condivisibile e un codice iframe. Basta incollarlo nel tuo sito, nella bio di Instagram o nello stato di WhatsApp." },
      { q: "Funziona su mobile?", a: "Sì. Il widget è mobile-first — progettato prima per smartphone, poi si adatta a tablet e desktop. I tuoi ospiti possono prenotare ovunque." },
      { q: "Posso personalizzare l'aspetto?", a: "Con i piani Pro e Business puoi aggiungere il tuo logo, i colori del brand e la tagline. Il widget si adatta automaticamente al tuo brand." },
      { q: "Cosa succede quando un ospite prenota?", a: "Ricevi una notifica istantanea (email + Slack). La prenotazione appare nella tua dashboard. L'ospite riceve un'email di conferma con tutti i dettagli." },
    ],
  },
  de: {
    eyebrow: "Buchungs-Widget",
    heroTitle: "Ihre Gäste buchen in 90 Sekunden",
    heroSubtitle: "Eine schöne, mobile-first Buchungsseite, die Ihre Gäste lieben werden. Kein Konto nötig, keine Hürden — einfach Daten wählen, Zimmer aussuchen und bezahlen. Probieren Sie es selbst aus.",
    heroCta: "Ihre Buchungsseite erstellen",
    iframeTitle: "Testen Sie das Bedly Buchungs-Widget",
    featuresEyebrow: "Warum Gäste es lieben",
    featuresTitle: "Gebaut für Konversion, nicht Komplexität",
    features: [
      { title: "Buchung in 90 Sekunden", desc: "Vom Seitenaufruf zur bestätigten Buchung in unter 90 Sekunden. Keine Registrierung, keine Hürden." },
      { title: "Mobile-first", desc: "Zuerst für Smartphones entwickelt. Responsive auf allen Geräten. Touch-optimierte Interaktionen." },
      { title: "Apple Pay & Google Pay", desc: "Gäste bezahlen mit ihrer bevorzugten Methode. Karten, Apple Pay, Google Pay — alles über Stripe." },
      { title: "Überall teilen", desc: "Ein einziger schöner Link. Teilen Sie ihn auf Instagram, WhatsApp, Ihrer Website, per E-Mail oder als QR-Code." },
      { title: "Echtzeit-Verfügbarkeit", desc: "Zimmer werden sofort aktualisiert. Keine Doppelbuchungen. Gäste sehen nur, was tatsächlich verfügbar ist." },
      { title: "Ihre Marke, Ihr Look", desc: "Eigenes Logo, Farben und Tagline. Das Widget fügt sich nahtlos in Ihre eigene Website ein." },
    ],
    hostEyebrow: "Für Sie als Gastgeber",
    hostTitle: "Einmal einrichten, für immer Buchungen erhalten",
    hostSteps: [
      { title: "Zimmer hinzufügen", desc: "Name, Fotos, Preis, Ausstattung. Dauert 5 Minuten. KI schreibt Beschreibungen auf Wunsch." },
      { title: "Link teilen", desc: "Kopieren Sie Ihre einzigartige Buchungs-URL. Fügen Sie sie überall ein — Instagram, WhatsApp, Ihre Website." },
      { title: "Direkt bezahlt werden", desc: "Stripe wickelt Zahlungen ab. Geld geht auf Ihr Konto. Null Provisionen bei Pro und Business." },
    ],
    guestEyebrow: "Gästeerlebnis",
    guestTitle: "5 Schritte, 90 Sekunden, kein Konto nötig",
    guestSubtitle: "Ihre Gäste gelangen von der Datumsauswahl zur bestätigten Buchung in unter 90 Sekunden. Jeder Schritt ist auf Schnelligkeit und Einfachheit ausgelegt.",
    guestSteps: [
      { title: "Daten wählen.", desc: "Check-in und Check-out auf einem übersichtlichen Kalender auswählen." },
      { title: "Zimmer wählen.", desc: "Mit Fotos, Preisen und Ausstattung durchsuchen." },
      { title: "Extras hinzufügen.", desc: "Frühstück, Parkplatz, Transfer — ein Tipp zum Hinzufügen." },
      { title: "Daten eingeben.", desc: "Name, E-Mail, Telefon. Kein Konto nötig." },
      { title: "Bezahlen & bestätigen.", desc: "Karte, Apple Pay oder Google Pay über Stripe." },
    ],
    guestImageAlt: "Gast, der auf dem Smartphone einen Aufenthalt bucht",
    ctaTitle: "Bereit, Direktbuchungen zu erhalten?",
    ctaSubtitle: "Richten Sie Ihre Buchungsseite in 15 Minuten ein. Für immer kostenlos für 1 Zimmer. Keine Kreditkarte erforderlich.",
    ctaLabel: "Buchungsseite erstellen",
    ctaSecondaryLabel: "Preise ansehen",
    faq: [
      { q: "Wie lange braucht ein Gast zum Buchen?", a: "Etwa 90 Sekunden. Daten wählen, Zimmer aussuchen, Extras hinzufügen, Grunddaten eingeben und bezahlen — alles in einem flüssigen Ablauf. Kein Konto erforderlich." },
      { q: "Welche Zahlungsmethoden werden unterstützt?", a: "Kredit-/Debitkarten (Visa, Mastercard, Amex), Apple Pay und Google Pay — alles über Stripe. Die Gelder gehen direkt auf Ihr Bankkonto." },
      { q: "Kann ich das Widget auf meiner Website einbetten?", a: "Ja. Sie erhalten einen teilbaren Link und einen Iframe-Einbettungscode. Einfach auf Ihrer Website, in der Instagram-Bio oder im WhatsApp-Status einfügen." },
      { q: "Funktioniert es auf dem Handy?", a: "Ja. Das Widget ist mobile-first — zuerst für Smartphones konzipiert, dann für Tablets und Desktop skaliert. Ihre Gäste können von überall buchen." },
      { q: "Kann ich das Aussehen anpassen?", a: "Mit den Plänen Pro und Business können Sie Ihr Logo, Ihre Markenfarben und Ihre Tagline hinzufügen. Das Widget passt sich automatisch an Ihre Marke an." },
      { q: "Was passiert, wenn ein Gast bucht?", a: "Sie erhalten eine sofortige Benachrichtigung (E-Mail + Slack). Die Buchung erscheint in Ihrem Dashboard. Der Gast erhält eine Bestätigungs-E-Mail mit allen Details." },
    ],
  },
  fr: {
    eyebrow: "Widget de réservation",
    heroTitle: "Vos clients réservent en 90 secondes",
    heroSubtitle: "Une belle page de réservation mobile-first que vos clients adoreront. Aucun compte nécessaire, zéro friction — il suffit de choisir les dates, sélectionner une chambre et payer. Essayez par vous-même.",
    heroCta: "Obtenir votre page de réservation",
    iframeTitle: "Essayez le widget de réservation Bedly",
    featuresEyebrow: "Pourquoi les clients l'adorent",
    featuresTitle: "Conçu pour convertir, pas pour compliquer",
    features: [
      { title: "Réservation en 90 secondes", desc: "De l'arrivée sur la page à la réservation confirmée en moins de 90 secondes. Aucune inscription, zéro friction." },
      { title: "Mobile-first", desc: "Conçu d'abord pour les smartphones. Responsive sur tous les appareils. Interactions optimisées pour le tactile." },
      { title: "Apple Pay et Google Pay", desc: "Les clients paient avec leur méthode préférée. Cartes, Apple Pay, Google Pay — le tout via Stripe." },
      { title: "Partagez partout", desc: "Un seul beau lien. Partagez-le sur Instagram, WhatsApp, votre site web, par email ou en QR code." },
      { title: "Disponibilité en temps réel", desc: "Les chambres se mettent à jour instantanément. Aucune double réservation. Les clients ne voient que ce qui est réellement disponible." },
      { title: "Votre marque, votre style", desc: "Logo, couleurs et slogan personnalisés. Le widget s'intègre naturellement à votre propre site web." },
    ],
    hostEyebrow: "Pour vous, l'hôte",
    hostTitle: "Configurez une fois, recevez des réservations pour toujours",
    hostSteps: [
      { title: "Ajoutez vos chambres", desc: "Nom, photos, prix, équipements. 5 minutes suffisent. L'IA rédige les descriptions si vous le souhaitez." },
      { title: "Partagez votre lien", desc: "Copiez votre URL de réservation unique. Collez-la partout — Instagram, WhatsApp, votre site web." },
      { title: "Soyez payé directement", desc: "Stripe gère les paiements. L'argent va sur votre compte. Zéro commission sur Pro et Business." },
    ],
    guestEyebrow: "Expérience client",
    guestTitle: "5 étapes, 90 secondes, aucun compte nécessaire",
    guestSubtitle: "Vos clients passent de la sélection des dates à la réservation confirmée en moins de 90 secondes. Chaque étape est conçue pour être rapide et sans friction.",
    guestSteps: [
      { title: "Choisir les dates.", desc: "Sélectionnez l'arrivée et le départ sur un calendrier épuré." },
      { title: "Choisir une chambre.", desc: "Parcourez avec photos, prix et équipements." },
      { title: "Ajouter des extras.", desc: "Petit-déjeuner, parking, transfert — un geste pour ajouter." },
      { title: "Saisir vos coordonnées.", desc: "Nom, email, téléphone. Aucun compte nécessaire." },
      { title: "Payer et confirmer.", desc: "Carte, Apple Pay ou Google Pay via Stripe." },
    ],
    guestImageAlt: "Client parcourant son téléphone pour réserver un séjour",
    ctaTitle: "Prêt à recevoir des réservations directes ?",
    ctaSubtitle: "Configurez votre page de réservation en 15 minutes. Gratuit pour toujours pour 1 chambre. Aucune carte de crédit requise.",
    ctaLabel: "Créer votre page de réservation",
    ctaSecondaryLabel: "Voir les tarifs",
    faq: [
      { q: "Combien de temps faut-il à un client pour réserver ?", a: "Environ 90 secondes. Choisir les dates, sélectionner une chambre, ajouter des extras, saisir les informations de base et payer — le tout en un seul flux fluide. Aucun compte requis." },
      { q: "Quels moyens de paiement sont acceptés ?", a: "Cartes de crédit/débit (Visa, Mastercard, Amex), Apple Pay et Google Pay — le tout via Stripe. Les fonds sont versés directement sur votre compte bancaire." },
      { q: "Puis-je intégrer le widget sur mon site web ?", a: "Oui. Vous recevez un lien partageable et un code iframe. Il suffit de le coller sur votre site, dans votre bio Instagram ou votre statut WhatsApp." },
      { q: "Fonctionne-t-il sur mobile ?", a: "Oui. Le widget est mobile-first — conçu d'abord pour les smartphones, puis adapté aux tablettes et au bureau. Vos clients peuvent réserver de n'importe où." },
      { q: "Puis-je personnaliser l'apparence ?", a: "Avec les plans Pro et Business, vous pouvez ajouter votre logo, vos couleurs de marque et votre slogan. Le widget s'adapte automatiquement à votre marque." },
      { q: "Que se passe-t-il quand un client réserve ?", a: "Vous recevez une notification instantanée (email + Slack). La réservation apparaît dans votre tableau de bord. Le client reçoit un email de confirmation avec tous les détails." },
    ],
  },
};

const ICONS = [Clock, Smartphone, CreditCard, Globe, Zap, Palette] as const;
const HOST_ICONS = [Zap, Globe, CreditCard] as const;
const STEP_ICONS = [Clock, Smartphone, Zap, Globe, CreditCard] as const;

export function BookingWidgetContent({ locale = "en" }: { locale?: MarketingLocale }) {
  const s = t[locale];

  return (
    <div className="min-h-screen bg-background">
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
      <MarketingNav locale={locale} />

      {/* Hero — split with interactive widget */}
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <FadeIn>
            <p className="text-sm font-semibold text-primary mb-3">{s.eyebrow}</p>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
              {s.heroTitle}
            </h1>
            <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-lg">
              {s.heroSubtitle}
            </p>
            <div className="mt-10 flex items-center gap-4">
              <Button size="lg" asChild>
                <a href="/signup">{s.heroCta}</a>
              </Button>
            </div>
          </FadeIn>

          {/* Interactive widget embed */}
          <FadeIn delay={200}>
            <div className="rounded-2xl border border-border shadow-2xl overflow-hidden bg-card">
              <div className="h-[560px] overflow-hidden">
                <iframe
                  src="/book/00000000-0000-0000-0000-000000000001?demo=true"
                  className="w-full h-full border-0"
                  title={s.iframeTitle}
                />
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Features grid */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{s.featuresEyebrow}</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
            {s.featuresTitle}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {s.features.map((f, i) => {
              const Icon = ICONS[i];
              return (
                <FadeIn key={f.title} delay={i * 100} className="h-full">
                  <Card className="h-full">
                    <CardContent className="p-6 space-y-3 h-full">
                      <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Icon size={20} className="text-primary" />
                      </div>
                      <h3 className="font-bold text-foreground">{f.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                    </CardContent>
                  </Card>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works for the host */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{s.hostEyebrow}</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
            {s.hostTitle}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {s.hostSteps.map((step, i) => {
              const Icon = HOST_ICONS[i];
              return (
                <FadeIn key={step.title} delay={i * 150}>
                  <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <Icon size={24} className="text-primary" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{step.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guest booking flow */}
      <section className="overflow-hidden bg-muted/50 py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-x-8 gap-y-16 lg:grid-cols-2 lg:gap-y-20">
            <div className="lg:pt-4 lg:pr-8">
              <div className="lg:max-w-lg">
                <p className="text-sm font-semibold text-primary mb-3">{s.guestEyebrow}</p>
                <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
                  {s.guestTitle}
                </h2>
                <p className="mt-6 text-base text-muted-foreground leading-relaxed">
                  {s.guestSubtitle}
                </p>

                <div className="mt-10 space-y-6">
                  {s.guestSteps.map((f, i) => {
                    const Icon = STEP_ICONS[i];
                    return (
                      <div key={f.title} className="relative pl-9">
                        <Icon size={18} className="absolute top-1 left-0 text-primary" aria-hidden="true" />
                        <span className="font-semibold text-foreground">{f.title}</span>{" "}
                        <span className="text-muted-foreground">{f.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <img
              src="/images/guest-experience.jpg"
              alt={s.guestImageAlt}
              className="w-full max-w-none rounded-xl shadow-xl ring-1 ring-border lg:-ml-0 object-cover h-[500px]"
            />
          </div>
        </div>
      </section>

      <CTASection
        title={s.ctaTitle}
        subtitle={s.ctaSubtitle}
        cta={{ label: s.ctaLabel, href: "/signup" }}
      />

      <MarketingFaq items={s.faq} dark />

      <MarketingFooter locale={locale} />
    </div>
  );
}
