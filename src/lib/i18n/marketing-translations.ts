export type MarketingLocale = "en" | "it" | "de" | "fr";

export const MARKETING_LOCALES: MarketingLocale[] = ["en", "it", "de", "fr"];

export function isValidLocale(locale: string): locale is MarketingLocale {
  return MARKETING_LOCALES.includes(locale as MarketingLocale);
}

export const mt: Record<MarketingLocale, {
  // Nav
  nav: { howItWorks: string; pricing: string; partners: string; services: string; signIn: string; getStarted: string };
  // Hero
  hero: { title: string; subtitle: string; cta: string; demo: string };
  // Stats
  stats: { bookingTime: string; commissions: string; setupTime: string; hostRating: string };
  // How it works
  howItWorks: { eyebrow: string; title: string; steps: { title: string; desc: string }[] };
  // Mobile
  mobile: { title: string; subtitle: string; cta: string };
  // What is Bedly
  whatIs: { title: string; p1: string; p2: string; p3: string };
  // Testimonials
  testimonials: { eyebrow: string; title: string };
  // Pricing
  pricing: { eyebrow: string; title: string; free: string; pro: string; business: string; cta: { free: string; pro: string; business: string } };
  // FAQ
  faq: { title: string; subtitle: string };
  // CTA
  cta: { title: string; subtitle: string; button: string; secondary: string };
  // Founder
  founder: { quote: string; name: string; role: string };
  // Footer
  footer: { product: string; getStarted: string; createAccount: string; setupWizard: string; signIn: string; partnerProgram: string; websiteService: string };
  // Common
  common: { learnMore: string; perMonth: string; oneTime: string; mostPopular: string; freeForever: string };
}> = {
  en: {
    nav: { howItWorks: "How it works", pricing: "Pricing", partners: "Partners", services: "Services", signIn: "Sign In", getStarted: "Get started" },
    hero: { title: "The booking system built for your B&B", subtitle: "Stop giving 15-20% of your revenue to OTAs. Get your own booking page, smart dashboard, and AI concierge — your property goes live in 15 minutes.", cta: "Set up your booking page", demo: "See it in action" },
    stats: { bookingTime: "Average booking time", commissions: "Booking commissions", setupTime: "Setup time", hostRating: "Host rating" },
    howItWorks: { eyebrow: "How it works", title: "Three steps to your first direct booking", steps: [
      { title: "Add your property", desc: "Name, address, rooms, prices. Our AI writes descriptions for you. Done in minutes." },
      { title: "Share your booking link", desc: "One beautiful page. Share it on Instagram, WhatsApp, your website — anywhere your guests are." },
      { title: "Get paid directly", desc: "Guests book and pay via Stripe. Money goes to your bank. Zero commissions." },
    ]},
    mobile: { title: "Manage your B&B from anywhere", subtitle: "Bookings, guests, calendar, tasks, inbox — everything in your pocket. Designed for your phone first.", cta: "Try it free" },
    whatIs: { title: "What is Bedly?", p1: "Bedly is the booking system built for people like you — B&B owners, boutique hoteliers, and guesthouse managers with 1 to 10 rooms who are tired of paying OTA commissions and fighting with complex software.", p2: "Share your beautiful booking page on Instagram, WhatsApp, or your website. Manage everything from your phone — bookings, guests, calendar, tasks, and messages. Let the AI concierge handle guest questions in any language while you focus on what you do best: hosting.", p3: "Used by hosts across Italy, Switzerland, Germany, and France. Your property goes live in 15 minutes. Free plan available." },
    testimonials: { eyebrow: "Testimonials", title: "Loved by hosts across Europe" },
    pricing: { eyebrow: "Pricing", title: "Simple pricing, no surprises", free: "Perfect to get started", pro: "For B&Bs ready to grow", business: "For multi-property managers", cta: { free: "Start free", pro: "Start 14-day free trial", business: "Start 14-day free trial" } },
    faq: { title: "Frequently asked questions", subtitle: "Everything you need to know about Bedly. Can't find the answer? Contact us." },
    cta: { title: "Your guests are waiting. Give them a better way to book.", subtitle: "Set up your booking page in 15 minutes. Free forever for 1 room. No credit card required.", button: "Create your booking page", secondary: "See pricing" },
    founder: { quote: "I built Bedly because I saw too many small B&B owners paying 20% commissions to OTAs while struggling with software designed for big hotel chains. Your property is personal — your tools should be too.", name: "Giuseppe", role: "Founder, Bedly" },
    footer: { product: "Product", getStarted: "Get started", createAccount: "Create account", setupWizard: "Setup wizard", signIn: "Sign in", partnerProgram: "Partner program", websiteService: "Website service" },
    common: { learnMore: "Learn more", perMonth: "/month", oneTime: "one-time", mostPopular: "Most popular", freeForever: "Free forever for 1 room. No credit card required." },
  },
  it: {
    nav: { howItWorks: "Come funziona", pricing: "Prezzi", partners: "Partner", services: "Servizi", signIn: "Accedi", getStarted: "Inizia gratis" },
    hero: { title: "Il sistema di prenotazione fatto per il tuo B&B", subtitle: "Smetti di pagare il 15-20% alle OTA. Ottieni la tua pagina di prenotazione, dashboard intelligente e concierge AI — il tuo B&B è online in 15 minuti.", cta: "Crea la tua pagina di prenotazione", demo: "Vedi come funziona" },
    stats: { bookingTime: "Tempo medio di prenotazione", commissions: "Commissioni", setupTime: "Tempo di setup", hostRating: "Valutazione host" },
    howItWorks: { eyebrow: "Come funziona", title: "Tre passi per la tua prima prenotazione diretta", steps: [
      { title: "Aggiungi la tua struttura", desc: "Nome, indirizzo, camere, prezzi. La nostra AI scrive le descrizioni per te. Pronto in pochi minuti." },
      { title: "Condividi il tuo link", desc: "Una pagina bellissima. Condividila su Instagram, WhatsApp, il tuo sito — ovunque siano i tuoi ospiti." },
      { title: "Ricevi pagamenti diretti", desc: "Gli ospiti prenotano e pagano via Stripe. I soldi vanno sul tuo conto. Zero commissioni." },
    ]},
    mobile: { title: "Gestisci il tuo B&B da qualsiasi luogo", subtitle: "Prenotazioni, ospiti, calendario, attività, messaggi — tutto nel tuo smartphone. Progettato per il mobile.", cta: "Provalo gratis" },
    whatIs: { title: "Cos'è Bedly?", p1: "Bedly è il sistema di prenotazione costruito per persone come te — proprietari di B&B, boutique hotel e pensioni con 1-10 camere che sono stanchi di pagare commissioni alle OTA e lottare con software complicati.", p2: "Condividi la tua pagina di prenotazione su Instagram, WhatsApp o il tuo sito. Gestisci tutto dal telefono — prenotazioni, ospiti, calendario, attività e messaggi. Lascia che il concierge AI risponda agli ospiti in qualsiasi lingua mentre tu fai quello che sai fare meglio: accogliere.", p3: "Usato da host in Italia, Svizzera, Germania e Francia. La tua struttura è online in 15 minuti. Piano gratuito disponibile." },
    testimonials: { eyebrow: "Testimonianze", title: "Amato dagli host di tutta Europa" },
    pricing: { eyebrow: "Prezzi", title: "Prezzi semplici, senza sorprese", free: "Perfetto per iniziare", pro: "Per B&B pronti a crescere", business: "Per gestori multi-struttura", cta: { free: "Inizia gratis", pro: "Prova gratuita 14 giorni", business: "Prova gratuita 14 giorni" } },
    faq: { title: "Domande frequenti", subtitle: "Tutto quello che devi sapere su Bedly. Non trovi la risposta? Contattaci." },
    cta: { title: "I tuoi ospiti ti stanno aspettando. Offri loro un modo migliore per prenotare.", subtitle: "Crea la tua pagina di prenotazione in 15 minuti. Gratis per sempre per 1 camera. Nessuna carta di credito richiesta.", button: "Crea la tua pagina", secondary: "Vedi i prezzi" },
    founder: { quote: "Ho creato Bedly perché vedevo troppi piccoli proprietari di B&B pagare il 20% di commissioni alle OTA lottando con software pensati per grandi catene alberghiere. La tua struttura è personale — i tuoi strumenti dovrebbero esserlo anche.", name: "Giuseppe", role: "Fondatore, Bedly" },
    footer: { product: "Prodotto", getStarted: "Inizia", createAccount: "Crea account", setupWizard: "Setup guidato", signIn: "Accedi", partnerProgram: "Programma partner", websiteService: "Servizio sito web" },
    common: { learnMore: "Scopri di più", perMonth: "/mese", oneTime: "una tantum", mostPopular: "Più popolare", freeForever: "Gratis per sempre per 1 camera. Nessuna carta di credito." },
  },
  de: {
    nav: { howItWorks: "So funktioniert's", pricing: "Preise", partners: "Partner", services: "Services", signIn: "Anmelden", getStarted: "Jetzt starten" },
    hero: { title: "Das Buchungssystem für Ihre Pension", subtitle: "Hören Sie auf, 15-20% an OTAs zu zahlen. Erhalten Sie Ihre eigene Buchungsseite, smartes Dashboard und KI-Concierge — in 15 Minuten online.", cta: "Buchungsseite erstellen", demo: "Live-Demo ansehen" },
    stats: { bookingTime: "Durchschn. Buchungszeit", commissions: "Buchungsgebühren", setupTime: "Einrichtungszeit", hostRating: "Host-Bewertung" },
    howItWorks: { eyebrow: "So funktioniert's", title: "Drei Schritte zu Ihrer ersten Direktbuchung", steps: [
      { title: "Unterkunft hinzufügen", desc: "Name, Adresse, Zimmer, Preise. Unsere KI schreibt Beschreibungen für Sie. In Minuten fertig." },
      { title: "Link teilen", desc: "Eine schöne Buchungsseite. Teilen Sie sie auf Instagram, WhatsApp, Ihrer Website — überall." },
      { title: "Direkt kassieren", desc: "Gäste buchen und bezahlen via Stripe. Geld geht auf Ihr Konto. Null Provisionen." },
    ]},
    mobile: { title: "Verwalten Sie Ihre Pension von überall", subtitle: "Buchungen, Gäste, Kalender, Aufgaben, Nachrichten — alles in Ihrer Tasche. Für Mobilgeräte entwickelt.", cta: "Kostenlos testen" },
    whatIs: { title: "Was ist Bedly?", p1: "Bedly ist das Buchungssystem für Menschen wie Sie — Pensionsbesitzer, Boutique-Hoteliers und Gästehausmanager mit 1-10 Zimmern, die es satt haben, OTA-Provisionen zu zahlen und mit komplizierter Software zu kämpfen.", p2: "Teilen Sie Ihre Buchungsseite auf Instagram, WhatsApp oder Ihrer Website. Verwalten Sie alles vom Handy — Buchungen, Gäste, Kalender, Aufgaben und Nachrichten. Lassen Sie den KI-Concierge Gästefragen in jeder Sprache beantworten.", p3: "Genutzt von Gastgebern in Italien, der Schweiz, Deutschland und Frankreich. In 15 Minuten online. Kostenloser Plan verfügbar." },
    testimonials: { eyebrow: "Erfahrungen", title: "Beliebt bei Gastgebern in ganz Europa" },
    pricing: { eyebrow: "Preise", title: "Einfache Preise, keine Überraschungen", free: "Perfekt zum Starten", pro: "Für wachsende Pensionen", business: "Für Multi-Objekt-Manager", cta: { free: "Kostenlos starten", pro: "14 Tage kostenlos testen", business: "14 Tage kostenlos testen" } },
    faq: { title: "Häufig gestellte Fragen", subtitle: "Alles, was Sie über Bedly wissen müssen. Keine Antwort gefunden? Kontaktieren Sie uns." },
    cta: { title: "Ihre Gäste warten. Bieten Sie ihnen eine bessere Art zu buchen.", subtitle: "Erstellen Sie Ihre Buchungsseite in 15 Minuten. Für immer kostenlos für 1 Zimmer. Keine Kreditkarte erforderlich.", button: "Buchungsseite erstellen", secondary: "Preise ansehen" },
    founder: { quote: "Ich habe Bedly entwickelt, weil ich zu viele kleine Pensionsbesitzer gesehen habe, die 20% Provisionen an OTAs zahlen und mit Software kämpfen, die für grosse Hotelketten gemacht ist. Ihre Unterkunft ist persönlich — Ihre Werkzeuge sollten es auch sein.", name: "Giuseppe", role: "Gründer, Bedly" },
    footer: { product: "Produkt", getStarted: "Loslegen", createAccount: "Konto erstellen", setupWizard: "Einrichtung", signIn: "Anmelden", partnerProgram: "Partnerprogramm", websiteService: "Website-Service" },
    common: { learnMore: "Mehr erfahren", perMonth: "/Monat", oneTime: "einmalig", mostPopular: "Beliebteste", freeForever: "Für immer kostenlos für 1 Zimmer. Keine Kreditkarte." },
  },
  fr: {
    nav: { howItWorks: "Comment ça marche", pricing: "Tarifs", partners: "Partenaires", services: "Services", signIn: "Connexion", getStarted: "Commencer" },
    hero: { title: "Le système de réservation fait pour votre B&B", subtitle: "Arrêtez de payer 15-20% aux OTA. Obtenez votre page de réservation, tableau de bord intelligent et concierge IA — en ligne en 15 minutes.", cta: "Créer votre page de réservation", demo: "Voir la démo" },
    stats: { bookingTime: "Temps moyen de réservation", commissions: "Commissions", setupTime: "Temps de mise en place", hostRating: "Note des hôtes" },
    howItWorks: { eyebrow: "Comment ça marche", title: "Trois étapes pour votre première réservation directe", steps: [
      { title: "Ajoutez votre propriété", desc: "Nom, adresse, chambres, prix. Notre IA rédige les descriptions pour vous. Prêt en quelques minutes." },
      { title: "Partagez votre lien", desc: "Une belle page de réservation. Partagez-la sur Instagram, WhatsApp, votre site — partout." },
      { title: "Recevez les paiements", desc: "Les clients réservent et paient via Stripe. L'argent va sur votre compte. Zéro commission." },
    ]},
    mobile: { title: "Gérez votre B&B de n'importe où", subtitle: "Réservations, clients, calendrier, tâches, messagerie — tout dans votre poche. Conçu pour le mobile.", cta: "Essayer gratuitement" },
    whatIs: { title: "Qu'est-ce que Bedly ?", p1: "Bedly est le système de réservation conçu pour les gens comme vous — propriétaires de B&B, hôteliers boutique et gérants de maisons d'hôtes avec 1 à 10 chambres qui en ont assez de payer des commissions aux OTA.", p2: "Partagez votre page de réservation sur Instagram, WhatsApp ou votre site. Gérez tout depuis votre téléphone — réservations, clients, calendrier, tâches et messages. Laissez le concierge IA répondre aux clients dans toutes les langues.", p3: "Utilisé par des hôtes en Italie, Suisse, Allemagne et France. En ligne en 15 minutes. Plan gratuit disponible." },
    testimonials: { eyebrow: "Témoignages", title: "Apprécié par les hôtes dans toute l'Europe" },
    pricing: { eyebrow: "Tarifs", title: "Des tarifs simples, sans surprises", free: "Parfait pour commencer", pro: "Pour les B&B en croissance", business: "Pour les multi-propriétés", cta: { free: "Commencer gratuitement", pro: "Essai gratuit 14 jours", business: "Essai gratuit 14 jours" } },
    faq: { title: "Questions fréquentes", subtitle: "Tout ce que vous devez savoir sur Bedly. Pas de réponse ? Contactez-nous." },
    cta: { title: "Vos clients vous attendent. Offrez-leur une meilleure façon de réserver.", subtitle: "Créez votre page de réservation en 15 minutes. Gratuit pour toujours pour 1 chambre. Aucune carte de crédit requise.", button: "Créer votre page", secondary: "Voir les tarifs" },
    founder: { quote: "J'ai créé Bedly parce que je voyais trop de petits propriétaires de B&B payer 20% de commissions aux OTA tout en luttant avec des logiciels conçus pour les grandes chaînes hôtelières. Votre propriété est personnelle — vos outils devraient l'être aussi.", name: "Giuseppe", role: "Fondateur, Bedly" },
    footer: { product: "Produit", getStarted: "Commencer", createAccount: "Créer un compte", setupWizard: "Assistant de configuration", signIn: "Connexion", partnerProgram: "Programme partenaire", websiteService: "Service site web" },
    common: { learnMore: "En savoir plus", perMonth: "/mois", oneTime: "unique", mostPopular: "Le plus populaire", freeForever: "Gratuit pour toujours pour 1 chambre. Aucune carte de crédit." },
  },
};
