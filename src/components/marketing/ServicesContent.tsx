"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureGrid } from "@/components/ui/feature-grid";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { BrowserMockup } from "@/components/ui/device-mockup";
import { cn } from "@/lib/utils";
import { Check, Globe, Paintbrush, Rocket, Zap, Image, FileCode, Send } from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const t = {
  en: {
    hero: {
      title: "Let your property shine online",
      subtitle: "Our design team builds a stunning, mobile-first website for your B&B — delivered in 5 days. Your Bedly booking widget is embedded automatically.",
      cta: "Get your website — from €299",
    },
    problem: [
      { title: "No website = invisible", desc: "Without a website, you're invisible to guests searching Google. You rely 100% on OTAs and their commissions." },
      { title: "Designers are expensive", desc: "A custom website costs €2,000-5,000 and takes months. Too much for a small B&B with 1-5 rooms." },
      { title: "We already have your data", desc: "Your rooms, photos, and descriptions are in Bedly. We generate your website from that — in 5 days, not months." },
    ],
    packagesLabel: "Packages",
    packagesTitle: "Choose your package",
    mostPopular: "Most popular",
    oneTime: "one-time",
    select: "Select",
    allInclude: "All packages include",
    proFreeMonths: "3 months of Bedly Pro free",
    proFreeWorth: "(worth €87)",
    packages: [
      {
        name: "Starter",
        desc: "Perfect for getting online fast",
        features: [
          "1-page scrollable website",
          "Hero with property photos",
          "Room cards with pricing",
          "Booking widget embedded",
          "Contact section",
          "Mobile responsive",
          "SEO basics",
          "1 round of revisions",
        ],
      },
      {
        name: "Professional",
        desc: "For B&Bs that want to stand out",
        features: [
          "3-4 page website",
          "Custom colors + branding",
          "Photo gallery with lightbox",
          "Google Maps integration",
          "Booking widget on every page",
          "SEO optimized",
          "2 rounds of revisions",
          "30 days free support",
        ],
      },
      {
        name: "Premium",
        desc: "The complete package",
        features: [
          "5+ page website",
          "Full custom branding",
          "Multi-language (2 languages)",
          "Blog/news section",
          "15-min onboarding call",
          "Unlimited revisions",
          "Domain setup assistance",
          "60 days free support",
        ],
      },
    ],
    howItWorksLabel: "How it works",
    howItWorksTitle: "From brief to launch in 4 steps",
    steps: [
      { title: "Brief", desc: "Tell us your style preferences. We pull your property data from Bedly." },
      { title: "Design", desc: "We create a mockup and share it with you for feedback (Day 1-2)." },
      { title: "Build", desc: "We develop your website — fast, mobile-first, SEO-ready (Day 3-5)." },
      { title: "Launch", desc: "You review, approve, and we deploy to your domain (Day 6-7)." },
    ],
    orderTitle: "Let\u2019s build your website",
    orderSelected: "Selected:",
    orderDelivery: "Delivered in 5-7 days",
    formName: "Your name *",
    formNamePlaceholder: "Maria Rossi",
    formEmail: "Email *",
    formEmailPlaceholder: "you@example.com",
    formProperty: "Property name",
    formPropertyPlaceholder: "Casa Galati",
    formDomain: "Domain",
    formDomainPlaceholder: "casagalati.com",
    formOptional: "(optional)",
    formStyle: "Style preferences",
    formStylePlaceholder: "E.g., warm tones, rustic feel, lots of photos, minimal and clean...",
    formProcessing: "Processing...",
    formSubmit: "Start my website",
    formPay: "Pay",
    formSecure: "Secure payment via Stripe. You\u2019ll receive a confirmation email with your timeline.",
    formError: "Something went wrong",
    faq: [
      { q: "How long does it take?", a: "5-7 business days from payment to launch. We'll keep you updated at every step via email." },
      { q: "Do I need to provide content?", a: "No, we use the data already in your Bedly dashboard — rooms, photos, descriptions. Just tell us your style preferences." },
      { q: "Can I use my own domain?", a: "Yes. We help you connect it (Professional + Premium). If you don't have one, we can help you buy one." },
      { q: "What technology do you use?", a: "Next.js with our design system. Sites are fast, mobile-first, and score 90+ on Google Lighthouse." },
      { q: "Is hosting included?", a: "Yes, hosted on Vercel for free. No monthly hosting fees." },
      { q: "Will the booking widget work?", a: "Yes, your Bedly booking widget is automatically embedded — guests can book directly from your website." },
    ],
    cta: { title: "Your professional website is waiting.", subtitle: "Custom design, mobile-optimized, ready in 5 days.", cta: "Order now" },
  },
  it: {
    hero: {
      title: "Fai brillare la tua struttura online",
      subtitle: "Il nostro team di design crea un sito web straordinario e mobile-first per il tuo B&B — consegnato in 5 giorni. Il widget di prenotazione Bedly viene integrato automaticamente.",
      cta: "Ottieni il tuo sito — da €299",
    },
    problem: [
      { title: "Nessun sito = invisibile", desc: "Senza un sito web, sei invisibile per gli ospiti che cercano su Google. Dipendi al 100% dalle OTA e dalle loro commissioni." },
      { title: "I designer costano troppo", desc: "Un sito personalizzato costa €2.000-5.000 e richiede mesi. Troppo per un piccolo B&B con 1-5 camere." },
      { title: "Abbiamo già i tuoi dati", desc: "Le tue camere, foto e descrizioni sono già su Bedly. Generiamo il tuo sito da quelli — in 5 giorni, non mesi." },
    ],
    packagesLabel: "Pacchetti",
    packagesTitle: "Scegli il tuo pacchetto",
    mostPopular: "Più popolare",
    oneTime: "una tantum",
    select: "Seleziona",
    allInclude: "Tutti i pacchetti includono",
    proFreeMonths: "3 mesi di Bedly Pro gratis",
    proFreeWorth: "(valore €87)",
    packages: [
      {
        name: "Starter",
        desc: "Perfetto per andare online velocemente",
        features: [
          "Sito web a pagina singola",
          "Hero con foto della struttura",
          "Schede camere con prezzi",
          "Widget di prenotazione integrato",
          "Sezione contatti",
          "Design responsive per mobile",
          "SEO di base",
          "1 ciclo di revisioni",
        ],
      },
      {
        name: "Professional",
        desc: "Per B&B che vogliono distinguersi",
        features: [
          "Sito web da 3-4 pagine",
          "Colori e branding personalizzati",
          "Galleria fotografica con lightbox",
          "Integrazione Google Maps",
          "Widget di prenotazione su ogni pagina",
          "Ottimizzato per il SEO",
          "2 cicli di revisioni",
          "30 giorni di supporto gratuito",
        ],
      },
      {
        name: "Premium",
        desc: "Il pacchetto completo",
        features: [
          "Sito web da 5+ pagine",
          "Branding completamente personalizzato",
          "Multilingua (2 lingue)",
          "Sezione blog/news",
          "Chiamata di onboarding di 15 min",
          "Revisioni illimitate",
          "Assistenza configurazione dominio",
          "60 giorni di supporto gratuito",
        ],
      },
    ],
    howItWorksLabel: "Come funziona",
    howItWorksTitle: "Dal brief al lancio in 4 passaggi",
    steps: [
      { title: "Brief", desc: "Dicci le tue preferenze di stile. Prendiamo i dati della tua struttura da Bedly." },
      { title: "Design", desc: "Creiamo un mockup e lo condividiamo con te per un feedback (Giorno 1-2)." },
      { title: "Sviluppo", desc: "Sviluppiamo il tuo sito — veloce, mobile-first, pronto per il SEO (Giorno 3-5)." },
      { title: "Lancio", desc: "Revisioni, approvazione e deploy sul tuo dominio (Giorno 6-7)." },
    ],
    orderTitle: "Costruiamo il tuo sito web",
    orderSelected: "Selezionato:",
    orderDelivery: "Consegna in 5-7 giorni",
    formName: "Il tuo nome *",
    formNamePlaceholder: "Maria Rossi",
    formEmail: "Email *",
    formEmailPlaceholder: "tu@esempio.com",
    formProperty: "Nome della struttura",
    formPropertyPlaceholder: "Casa Galati",
    formDomain: "Dominio",
    formDomainPlaceholder: "casagalati.com",
    formOptional: "(opzionale)",
    formStyle: "Preferenze di stile",
    formStylePlaceholder: "Es. toni caldi, stile rustico, tante foto, minimal e pulito...",
    formProcessing: "Elaborazione...",
    formSubmit: "Inizia il mio sito",
    formPay: "Paga",
    formSecure: "Pagamento sicuro tramite Stripe. Riceverai un\u2019email di conferma con la tua timeline.",
    formError: "Qualcosa è andato storto",
    faq: [
      { q: "Quanto tempo ci vuole?", a: "5-7 giorni lavorativi dal pagamento al lancio. Ti teniamo aggiornato ad ogni passaggio via email." },
      { q: "Devo fornire i contenuti?", a: "No, utilizziamo i dati già presenti nella tua dashboard Bedly — camere, foto, descrizioni. Basta comunicarci le tue preferenze di stile." },
      { q: "Posso usare il mio dominio?", a: "Sì. Ti aiutiamo a collegarlo (Professional + Premium). Se non ne hai uno, possiamo aiutarti ad acquistarlo." },
      { q: "Che tecnologia usate?", a: "Next.js con il nostro design system. I siti sono veloci, mobile-first e ottengono 90+ su Google Lighthouse." },
      { q: "L'hosting è incluso?", a: "Sì, ospitato su Vercel gratuitamente. Nessun costo mensile di hosting." },
      { q: "Il widget di prenotazione funzionerà?", a: "Sì, il widget di prenotazione Bedly viene integrato automaticamente — gli ospiti possono prenotare direttamente dal tuo sito." },
    ],
    cta: { title: "Il tuo sito web professionale ti aspetta.", subtitle: "Design personalizzato, ottimizzato per mobile, pronto in 5 giorni.", cta: "Ordina ora" },
  },
  de: {
    hero: {
      title: "Lass deine Unterkunft online strahlen",
      subtitle: "Unser Designteam erstellt eine beeindruckende, mobile-first Website für dein B&B — geliefert in 5 Tagen. Dein Bedly-Buchungswidget wird automatisch eingebettet.",
      cta: "Deine Website — ab €299",
    },
    problem: [
      { title: "Keine Website = unsichtbar", desc: "Ohne Website bist du für Gäste, die bei Google suchen, unsichtbar. Du bist zu 100 % von OTAs und deren Provisionen abhängig." },
      { title: "Designer sind teuer", desc: "Eine individuelle Website kostet €2.000-5.000 und dauert Monate. Zu viel für ein kleines B&B mit 1-5 Zimmern." },
      { title: "Wir haben deine Daten bereits", desc: "Deine Zimmer, Fotos und Beschreibungen sind in Bedly. Wir generieren deine Website daraus — in 5 Tagen, nicht Monaten." },
    ],
    packagesLabel: "Pakete",
    packagesTitle: "Wähle dein Paket",
    mostPopular: "Am beliebtesten",
    oneTime: "einmalig",
    select: "Auswählen",
    allInclude: "Alle Pakete beinhalten",
    proFreeMonths: "3 Monate Bedly Pro kostenlos",
    proFreeWorth: "(im Wert von €87)",
    packages: [
      {
        name: "Starter",
        desc: "Perfekt, um schnell online zu gehen",
        features: [
          "Einseitige scrollbare Website",
          "Hero mit Fotos deiner Unterkunft",
          "Zimmerkarten mit Preisen",
          "Buchungswidget integriert",
          "Kontaktbereich",
          "Mobilfreundliches Design",
          "SEO-Grundlagen",
          "1 Überarbeitungsrunde",
        ],
      },
      {
        name: "Professional",
        desc: "Für B&Bs, die sich abheben möchten",
        features: [
          "Website mit 3-4 Seiten",
          "Individuelle Farben + Branding",
          "Fotogalerie mit Lightbox",
          "Google Maps Integration",
          "Buchungswidget auf jeder Seite",
          "SEO-optimiert",
          "2 Überarbeitungsrunden",
          "30 Tage kostenloser Support",
        ],
      },
      {
        name: "Premium",
        desc: "Das Komplettpaket",
        features: [
          "Website mit 5+ Seiten",
          "Vollständig individuelles Branding",
          "Mehrsprachig (2 Sprachen)",
          "Blog-/Nachrichtenbereich",
          "15-minütiges Onboarding-Gespräch",
          "Unbegrenzte Überarbeitungen",
          "Unterstützung bei Domain-Einrichtung",
          "60 Tage kostenloser Support",
        ],
      },
    ],
    howItWorksLabel: "So funktioniert's",
    howItWorksTitle: "Vom Briefing zum Launch in 4 Schritten",
    steps: [
      { title: "Briefing", desc: "Teile uns deine Stilpräferenzen mit. Wir holen deine Daten aus Bedly." },
      { title: "Design", desc: "Wir erstellen einen Entwurf und teilen ihn dir für Feedback mit (Tag 1-2)." },
      { title: "Entwicklung", desc: "Wir entwickeln deine Website — schnell, mobile-first, SEO-bereit (Tag 3-5)." },
      { title: "Launch", desc: "Du prüfst, genehmigst und wir deployen auf deine Domain (Tag 6-7)." },
    ],
    orderTitle: "Lass uns deine Website bauen",
    orderSelected: "Ausgewählt:",
    orderDelivery: "Lieferung in 5-7 Tagen",
    formName: "Dein Name *",
    formNamePlaceholder: "Maria Rossi",
    formEmail: "E-Mail *",
    formEmailPlaceholder: "du@beispiel.de",
    formProperty: "Name der Unterkunft",
    formPropertyPlaceholder: "Casa Galati",
    formDomain: "Domain",
    formDomainPlaceholder: "casagalati.com",
    formOptional: "(optional)",
    formStyle: "Stilpräferenzen",
    formStylePlaceholder: "Z.B. warme Töne, rustikaler Stil, viele Fotos, minimalistisch und clean...",
    formProcessing: "Wird verarbeitet...",
    formSubmit: "Meine Website starten",
    formPay: "Bezahlen",
    formSecure: "Sichere Zahlung über Stripe. Du erhältst eine Bestätigungs-E-Mail mit deinem Zeitplan.",
    formError: "Etwas ist schiefgelaufen",
    faq: [
      { q: "Wie lange dauert es?", a: "5-7 Werktage von der Zahlung bis zum Launch. Wir halten dich bei jedem Schritt per E-Mail auf dem Laufenden." },
      { q: "Muss ich Inhalte liefern?", a: "Nein, wir verwenden die Daten, die bereits in deinem Bedly-Dashboard sind — Zimmer, Fotos, Beschreibungen. Teile uns einfach deine Stilpräferenzen mit." },
      { q: "Kann ich meine eigene Domain verwenden?", a: "Ja. Wir helfen dir, sie zu verbinden (Professional + Premium). Falls du keine hast, können wir dir beim Kauf helfen." },
      { q: "Welche Technologie verwendet ihr?", a: "Next.js mit unserem Design System. Die Seiten sind schnell, mobile-first und erzielen 90+ bei Google Lighthouse." },
      { q: "Ist Hosting inklusive?", a: "Ja, kostenlos auf Vercel gehostet. Keine monatlichen Hosting-Kosten." },
      { q: "Funktioniert das Buchungswidget?", a: "Ja, dein Bedly-Buchungswidget wird automatisch eingebettet — Gäste können direkt über deine Website buchen." },
    ],
    cta: { title: "Ihre professionelle Website wartet.", subtitle: "Individuelles Design, mobiloptimiert, in 5 Tagen fertig.", cta: "Jetzt bestellen" },
  },
  fr: {
    hero: {
      title: "Faites briller votre établissement en ligne",
      subtitle: "Notre équipe de design crée un site web élégant et mobile-first pour votre B&B — livré en 5 jours. Votre widget de réservation Bedly est intégré automatiquement.",
      cta: "Votre site web — à partir de €299",
    },
    problem: [
      { title: "Pas de site = invisible", desc: "Sans site web, vous êtes invisible pour les voyageurs qui cherchent sur Google. Vous dépendez à 100 % des OTA et de leurs commissions." },
      { title: "Les designers coûtent cher", desc: "Un site personnalisé coûte €2 000-5 000 et prend des mois. Trop pour un petit B&B avec 1-5 chambres." },
      { title: "Nous avons déjà vos données", desc: "Vos chambres, photos et descriptions sont dans Bedly. Nous générons votre site à partir de celles-ci — en 5 jours, pas des mois." },
    ],
    packagesLabel: "Forfaits",
    packagesTitle: "Choisissez votre forfait",
    mostPopular: "Le plus populaire",
    oneTime: "paiement unique",
    select: "Sélectionner",
    allInclude: "Tous les forfaits incluent",
    proFreeMonths: "3 mois de Bedly Pro offerts",
    proFreeWorth: "(valeur €87)",
    packages: [
      {
        name: "Starter",
        desc: "Parfait pour être en ligne rapidement",
        features: [
          "Site web d'une seule page",
          "Hero avec photos de l'établissement",
          "Fiches chambres avec tarifs",
          "Widget de réservation intégré",
          "Section contact",
          "Design responsive mobile",
          "SEO de base",
          "1 cycle de révisions",
        ],
      },
      {
        name: "Professional",
        desc: "Pour les B&B qui veulent se démarquer",
        features: [
          "Site web de 3-4 pages",
          "Couleurs et branding personnalisés",
          "Galerie photo avec lightbox",
          "Intégration Google Maps",
          "Widget de réservation sur chaque page",
          "Optimisé pour le SEO",
          "2 cycles de révisions",
          "30 jours de support gratuit",
        ],
      },
      {
        name: "Premium",
        desc: "Le forfait complet",
        features: [
          "Site web de 5+ pages",
          "Branding entièrement personnalisé",
          "Multilingue (2 langues)",
          "Section blog/actualités",
          "Appel d'onboarding de 15 min",
          "Révisions illimitées",
          "Assistance configuration du domaine",
          "60 jours de support gratuit",
        ],
      },
    ],
    howItWorksLabel: "Comment ça marche",
    howItWorksTitle: "Du brief au lancement en 4 étapes",
    steps: [
      { title: "Brief", desc: "Dites-nous vos préférences de style. Nous récupérons les données de votre établissement depuis Bedly." },
      { title: "Design", desc: "Nous créons une maquette et la partageons avec vous pour vos retours (Jour 1-2)." },
      { title: "Développement", desc: "Nous développons votre site — rapide, mobile-first, prêt pour le SEO (Jour 3-5)." },
      { title: "Lancement", desc: "Vous vérifiez, approuvez, et nous déployons sur votre domaine (Jour 6-7)." },
    ],
    orderTitle: "Construisons votre site web",
    orderSelected: "Sélectionné :",
    orderDelivery: "Livraison en 5-7 jours",
    formName: "Votre nom *",
    formNamePlaceholder: "Maria Rossi",
    formEmail: "E-mail *",
    formEmailPlaceholder: "vous@exemple.fr",
    formProperty: "Nom de l'établissement",
    formPropertyPlaceholder: "Casa Galati",
    formDomain: "Domaine",
    formDomainPlaceholder: "casagalati.com",
    formOptional: "(facultatif)",
    formStyle: "Préférences de style",
    formStylePlaceholder: "Ex. tons chauds, ambiance rustique, beaucoup de photos, minimaliste et épuré...",
    formProcessing: "Traitement en cours...",
    formSubmit: "Lancer mon site",
    formPay: "Payer",
    formSecure: "Paiement sécurisé via Stripe. Vous recevrez un e-mail de confirmation avec votre calendrier.",
    formError: "Une erreur est survenue",
    faq: [
      { q: "Combien de temps cela prend-il ?", a: "5-7 jours ouvrables du paiement au lancement. Nous vous tenons informé à chaque étape par e-mail." },
      { q: "Dois-je fournir du contenu ?", a: "Non, nous utilisons les données déjà présentes dans votre tableau de bord Bedly — chambres, photos, descriptions. Indiquez-nous simplement vos préférences de style." },
      { q: "Puis-je utiliser mon propre domaine ?", a: "Oui. Nous vous aidons à le connecter (Professional + Premium). Si vous n'en avez pas, nous pouvons vous aider à en acheter un." },
      { q: "Quelle technologie utilisez-vous ?", a: "Next.js avec notre design system. Les sites sont rapides, mobile-first et obtiennent 90+ sur Google Lighthouse." },
      { q: "L'hébergement est-il inclus ?", a: "Oui, hébergé sur Vercel gratuitement. Aucun frais mensuel d'hébergement." },
      { q: "Le widget de réservation fonctionnera-t-il ?", a: "Oui, votre widget de réservation Bedly est automatiquement intégré — les voyageurs peuvent réserver directement depuis votre site." },
    ],
    cta: { title: "Votre site professionnel vous attend.", subtitle: "Design personnalisé, optimisé mobile, prêt en 5 jours.", cta: "Commander" },
  },
};

const PACKAGE_IDS = ["starter", "professional", "premium"] as const;
const PACKAGE_PRICES = ["299", "699", "1,299"];
const PACKAGE_POPULAR = [false, true, false];

const problemIcons = [
  <Globe key="p1" size={20} className="text-primary" />,
  <Paintbrush key="p2" size={20} className="text-primary" />,
  <Zap key="p3" size={20} className="text-primary" />,
];

const stepIcons = [
  <Paintbrush key="s1" size={20} className="text-primary" />,
  <Image key="s2" size={20} className="text-primary" />,
  <FileCode key="s3" size={20} className="text-primary" />,
  <Send key="s4" size={20} className="text-primary" />,
];

export function ServicesContent({ locale = "en" }: { locale?: Locale }) {
  const l = t[locale];
  const [selectedPkg, setSelectedPkg] = useState<(typeof PACKAGE_IDS)[number]>("professional");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [propertyName, setPropertyName] = useState("");
  const [domain, setDomain] = useState("");
  const [styleNotes, setStyleNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedIdx = PACKAGE_IDS.indexOf(selectedPkg);

  const handleOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/services/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, propertyName, package: selectedPkg, domain, styleNotes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.url) window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : l.formError);
    } finally {
      setLoading(false);
    }
  };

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

      {/* 1. Hero with BrowserMockup — transparent */}
      <FeatureHero
        badge=""
        title={l.hero.title}
        subtitle={l.hero.subtitle}
        visual={
          <BrowserMockup url="casagalati.com">
            <div className="bg-background">
              {/* Hero */}
              <div className="relative h-36 overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&q=80&auto=format&fit=crop"
                  alt="Casa Galati"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute bottom-3 left-4 text-white">
                  <div className="text-base font-bold">Casa Galati</div>
                  <div className="text-[10px] opacity-80">Boutique Rooms · Toscana</div>
                </div>
              </div>
              {/* Rooms */}
              <div className="p-4 space-y-3">
                <div className="text-xs font-semibold text-foreground">{locale === "it" ? "Le nostre camere" : locale === "de" ? "Unsere Zimmer" : locale === "fr" ? "Nos chambres" : "Our rooms"}</div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: "Olive Suite", price: "€89", img: "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=300&q=80&auto=format&fit=crop" },
                    { name: "Lavender Room", price: "€72", img: "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=300&q=80&auto=format&fit=crop" },
                    { name: "Rosemary Loft", price: "€115", img: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=300&q=80&auto=format&fit=crop" },
                  ].map((room) => (
                    <div key={room.name} className="rounded-lg border border-border overflow-hidden">
                      <img src={room.img} alt={room.name} className="w-full h-16 object-cover" />
                      <div className="p-1.5">
                        <div className="text-[10px] font-medium text-foreground truncate">{room.name}</div>
                        <div className="text-[10px] text-primary font-semibold">{room.price}/n</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="w-full py-2 bg-primary rounded-lg text-center">
                  <span className="text-[11px] font-semibold text-primary-foreground">{locale === "it" ? "Prenota ora" : locale === "de" ? "Jetzt buchen" : locale === "fr" ? "Réserver" : "Book now"}</span>
                </div>
              </div>
            </div>
          </BrowserMockup>
        }
      >
        <Button size="lg" asChild>
          <a href="#order">{l.hero.cta}</a>
        </Button>
      </FeatureHero>

      {/* 2. Problem — bg-muted/50 (FeatureGrid) */}
      <FeatureGrid
        badge=""
        title=""
        columns={3}
        items={l.problem.map((item, i) => ({
          icon: problemIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
      />

      {/* Packages */}
      <section className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <p className="text-sm font-semibold text-primary mb-3">{l.packagesLabel}</p>
        <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
          {l.packagesTitle}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {l.packages.map((pkg, i) => {
            const id = PACKAGE_IDS[i];
            const price = PACKAGE_PRICES[i];
            const popular = PACKAGE_POPULAR[i];
            return (
              <Card
                key={id}
                  className={cn(
                    "cursor-pointer transition-all hover:shadow-lg",
                    popular && "border-2 border-primary relative",
                    selectedPkg === id && "ring-2 ring-primary"
                  )}
                  onClick={() => setSelectedPkg(id)}
                >
                  {popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge>{l.mostPopular}</Badge>
                    </div>
                  )}
                  <CardContent className="p-6 lg:p-8 space-y-6">
                    <div>
                      <h3 className={cn("text-lg font-bold text-foreground", popular && "text-primary")}>{pkg.name}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{pkg.desc}</p>
                    </div>

                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-extrabold text-foreground">&euro;{price}</span>
                      <span className="text-muted-foreground">{l.oneTime}</span>
                    </div>

                    <ul className="space-y-2">
                      {pkg.features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-sm">
                          <Check size={16} className="text-primary shrink-0 mt-0.5" />
                          <span className="text-muted-foreground">{f}</span>
                        </li>
                      ))}
                    </ul>

                    <Button
                      variant={selectedPkg === id ? "default" : "outline"}
                      className="w-full"
                      asChild
                    >
                      <a href="#order">{l.select} {pkg.name}</a>
                    </Button>
                  </CardContent>
                </Card>
            );
          })}
        </div>

        <div className="mt-8 rounded-xl bg-primary/5 border border-primary/20 p-6 text-center max-w-xl mx-auto">
          <p className="text-sm font-semibold text-foreground">
            {l.allInclude} <span className="text-primary">{l.proFreeMonths}</span> {l.proFreeWorth}
          </p>
        </div>
      </section>

      {/* How it works — bg-muted/50 (numbered cards 2+2 for 4 items) */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-5xl px-6 py-20 lg:py-28">
          <div className="text-center mb-16">
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary mb-3">{l.howItWorksLabel}</span>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">{l.howItWorksTitle}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {l.steps.map((s, i) => (
              <div key={i} className="rounded-2xl border border-border bg-background p-6 relative overflow-hidden">
                <span className="absolute -top-2 -right-2 text-[80px] font-black text-muted/50 leading-none select-none">{i + 1}</span>
                <div className="relative z-10">
                  <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    {stepIcons[i]}
                  </div>
                  <h3 className="text-base font-bold text-foreground mb-2">{s.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Order form */}
      <section id="order" className="scroll-mt-20">
        <div className="mx-auto max-w-xl px-6 py-20 lg:py-28">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-foreground">{l.orderTitle}</h2>
            <p className="text-muted-foreground mt-2">
              {l.orderSelected} <strong className="text-primary">{l.packages[selectedIdx].name}</strong> — &euro;{PACKAGE_PRICES[selectedIdx]} &middot; {l.orderDelivery}
            </p>
          </div>

          <form onSubmit={handleOrder} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{l.formName}</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={l.formNamePlaceholder} required />
              </div>
              <div className="space-y-2">
                <Label>{l.formEmail}</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={l.formEmailPlaceholder} required />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{l.formProperty} <span className="text-muted-foreground font-normal">{l.formOptional}</span></Label>
                <Input value={propertyName} onChange={(e) => setPropertyName(e.target.value)} placeholder={l.formPropertyPlaceholder} />
              </div>
              <div className="space-y-2">
                <Label>{l.formDomain} <span className="text-muted-foreground font-normal">{l.formOptional}</span></Label>
                <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder={l.formDomainPlaceholder} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>{l.formStyle} <span className="text-muted-foreground font-normal">{l.formOptional}</span></Label>
              <Textarea
                value={styleNotes}
                onChange={(e) => setStyleNotes(e.target.value)}
                placeholder={l.formStylePlaceholder}
                rows={3}
              />
            </div>

            {error && (
              <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
            )}

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? l.formProcessing : `${l.formPay} €${PACKAGE_PRICES[selectedIdx]} — ${l.formSubmit}`}
            </Button>

            <p className="text-xs text-muted-foreground text-center">
              {l.formSecure}
            </p>
          </form>
        </div>
      </section>

      <MarketingFaq items={l.faq} dark />

      <MarketingFooter locale={locale} />
    </div>
  );
}
