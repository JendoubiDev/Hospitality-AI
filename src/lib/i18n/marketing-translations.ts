export type MarketingLocale = "en" | "it" | "de" | "fr";

export const MARKETING_LOCALES: MarketingLocale[] = ["en", "it", "de", "fr"];

export function isValidLocale(locale: string): locale is MarketingLocale {
  return MARKETING_LOCALES.includes(locale as MarketingLocale);
}

export const mt: Record<MarketingLocale, {
  // Nav
  nav: { howItWorks: string; pricing: string; partners: string; services: string; getListed: string; signIn: string; getStarted: string };
  // Hero
  hero: { title: string; subtitle: string; cta: string; demo: string };
  // Stats
  stats: { bookingTime: string; commissions: string; setupTime: string; hostRating: string };
  // How it works
  howItWorks: { eyebrow: string; title: string; steps: { title: string; desc: string }[] };
  // Mobile
  mobile: { title: string; subtitle: string; cta: string; demo: string };
  // What is Bedly
  whatIs: { title: string; p1: string; p2: string; p3: string };
  // Testimonials
  testimonials: { eyebrow: string; title: string };
  // Pricing
  pricing: { eyebrow: string; title: string; free: string; pro: string; business: string; enterpriseDesc: string; compareLink: string; cta: { free: string; pro: string; business: string; contact: string } };
  // FAQ
  faq: { title: string; subtitle: string };
  // CTA
  cta: { title: string; subtitle: string; button: string; secondary: string };
  // Founder
  founder: { quote: string; name: string; role: string };
  // AI Co-Host
  aiCoHost: { eyebrow: string; title: string; intro: string; conciergeLabel: string; conciergeDesc: string; repliesLabel: string; repliesDesc: string; setupLabel: string; setupDesc: string };
  // Pricing features
  pricingFeatures: {
    rooms1: string; bookings10: string; extras2: string; bookingWidget: string; dashboardCalendar: string; guestCrm: string; emailConfirmations: string; fee5: string;
    rooms5: string; unlimitedBookings: string; unlimitedExtras: string; fee0: string; team2: string; aiConcierge: string; guestGuide: string; customBranding: string; fullAnalytics: string; taskManagement: string; icalSync: string;
    rooms10: string; team5: string; multiProperty: string; whiteLabel: string; prioritySupport: string; everythingInPro: string;
  };
  // Testimonials content
  testimonialsContent: { items: { name: string; role: string; text: string }[] };
  // FAQ content
  faqContent: { items: { q: string; a: string }[] };
  // Footer
  footer: { tagline: string; product: string; getStarted: string; createAccount: string; setupWizard: string; signIn: string; features: string; bookingWidget: string; smartDashboard: string; aiConcierge: string; guestCrm: string; channelSync: string; smartLock: string; mobileApp: string; comingSoon: string; resources: string; partnerProgram: string; websiteService: string; liveDemo: string; support: string; contactUs: string; helpCenter: string; allRightsReserved: string; privacy: string; terms: string; language: string };
  // Common
  common: { learnMore: string; perMonth: string; perYear: string; monthly: string; annual: string; savePercent: string; oneTime: string; mostPopular: string; freeForever: string; tryBookingWidget: string };
}> = {
  en: {
    nav: { howItWorks: "How it works", pricing: "Pricing", partners: "Partners", services: "Services", getListed: "Get listed", signIn: "Sign In", getStarted: "Get started" },
    hero: { title: "Your AI co-host for direct bookings", subtitle: "Keep 100% of your revenue. Booking page, dashboard, and AI co-host — live in 15 minutes.", cta: "Set up your booking page", demo: "See it in action" },
    stats: { bookingTime: "Average booking time", commissions: "Booking commissions", setupTime: "Setup time", hostRating: "Host rating" },
    howItWorks: { eyebrow: "How it works", title: "Three steps to your first direct booking", steps: [
      { title: "Add your property", desc: "Name, address, rooms, prices. Our AI writes descriptions for you. Done in minutes." },
      { title: "Share your booking link", desc: "One beautiful page. Share it on Instagram, WhatsApp, your website — anywhere your guests are." },
      { title: "Get paid directly", desc: "Guests book and pay via Stripe. Money goes to your bank. Zero commissions." },
    ]},
    mobile: { title: "Manage your B&B from anywhere", subtitle: "Bookings, guests, calendar, tasks, inbox — all from your phone.", cta: "Try it free", demo: "Try the demo — no signup needed" },
    whatIs: { title: "Our mission", p1: "B&B owners should spend time hosting, not fighting software.", p2: "Bedly is your AI co-host — it handles messages, translations, replies, descriptions, and your calendar. You focus on your guests.", p3: "Used by hosts across Europe. Live in 15 minutes. Free plan available." },
    testimonials: { eyebrow: "Testimonials", title: "Loved by hosts across Europe" },
    pricing: { eyebrow: "Pricing", title: "Simple pricing, no surprises", free: "Get started free", pro: "Grow your B&B", business: "Manage multiple properties", enterpriseDesc: "Luxury & hotel groups", compareLink: "See full feature comparison →", cta: { free: "Start free", pro: "Start 14-day free trial", business: "Start 14-day free trial", contact: "Contact us" } },
    faq: { title: "Frequently asked questions", subtitle: "Everything you need to know about Bedly. Can't find the answer? Contact us." },
    cta: { title: "Your guests are waiting.", subtitle: "Live in 15 minutes. Free for 1 room. No credit card.", button: "Create your booking page", secondary: "See pricing" },
    founder: { quote: "I built Bedly because I saw too many small B&B owners paying 20% commissions to OTAs while struggling with software designed for big hotel chains. Your property is personal — your tools should be too.", name: "Giuseppe", role: "Founder, Bedly" },
    aiCoHost: { eyebrow: "Your AI co-host", title: "You host. Bedly handles the rest.", intro: "Your AI co-host handles the tasks that keep you from your guests.", conciergeLabel: "AI concierge.", conciergeDesc: "24/7 guest chat in any language.", repliesLabel: "Smart replies.", repliesDesc: "One-tap AI responses, auto-translated in 4 languages.", setupLabel: "AI setup.", setupDesc: "Descriptions, room details, and booking page — generated in minutes." },
    pricingFeatures: { rooms1: "1 room", bookings10: "10 bookings/month", extras2: "2 extras", bookingWidget: "Booking widget", dashboardCalendar: "Dashboard + calendar", guestCrm: "Guest CRM", emailConfirmations: "Email confirmations", fee5: "5% fee on payments", rooms5: "Up to 15 rooms", unlimitedBookings: "Unlimited bookings", unlimitedExtras: "Unlimited extras", fee0: "0% fee on payments", team2: "2 team members", aiConcierge: "AI concierge + reply suggestions", guestGuide: "Digital guest guide", customBranding: "Custom branding", fullAnalytics: "Full analytics + CSV export", taskManagement: "Task management", icalSync: "iCal channel sync (2 channels)", rooms10: "Up to 50 rooms", team5: "5 team members", multiProperty: "Multi-property support", whiteLabel: "White-label (no Bedly branding)", prioritySupport: "Priority support", everythingInPro: "Everything in Pro" },
    testimonialsContent: { items: [
      { name: "Marco B.", role: "Villa Toscana, Italy", text: "I was paying €200/month in Booking.com commissions. With Bedly I keep everything and my guests love the 90-second booking." },
      { name: "Anna K.", role: "Pension Alpenblick, Switzerland", text: "Setup took me 12 minutes. My Lodgify setup took two months and I still wasn't happy with it." },
      { name: "Sophie D.", role: "Maison Lavande, France", text: "The AI auto-translation is a game changer. I host German, Italian and French guests — Bedly handles it all." },
    ]},
    faqContent: { items: [
      { q: "How long does it take to set up Bedly?", a: "Under 15 minutes. Use the AI chat assistant or the step-by-step wizard to add rooms, photos, and prices." },
      { q: "Do I need technical skills to use Bedly?", a: "No. Share your booking link on Instagram, WhatsApp, or your website. Manage everything from your phone." },
      { q: "How does Bedly compare to Lodgify?", a: "Bedly is for small B&Bs (1-10 rooms): 15-min setup, free tier, AI features, mobile-first. Lodgify targets larger rentals with broader OTA sync." },
      { q: "What payment methods can guests use?", a: "Cards (Visa, Mastercard, Amex), Apple Pay, and Google Pay via Stripe. 0% commission on Pro and Business plans." },
      { q: "Is there a free plan available?", a: "Yes. 1 room, 10 bookings/month, booking widget, dashboard, and guest CRM. 5% fee on payments. Upgrade to Pro for unlimited bookings and 0% fees." },
      { q: "Can I use Bedly alongside Booking.com or Airbnb?", a: "Yes. Many hosts use Bedly for direct bookings while keeping OTA listings active. Direct bookings have zero commissions vs 15-20% on OTAs." },
      { q: "Does Bedly handle rental agreements?", a: "Yes. Pro and Business plans auto-generate a rental agreement PDF for every booking in EN, IT, DE, and FR." },
    ]},
    footer: { tagline: "Direct booking system for B&Bs and small hotels.", product: "Product", getStarted: "Get started", createAccount: "Create account", setupWizard: "Setup wizard", signIn: "Sign in", features: "Features", bookingWidget: "Booking widget", smartDashboard: "Smart dashboard", aiConcierge: "AI concierge", guestCrm: "Guest CRM", channelSync: "Channel sync", smartLock: "Smart lock", mobileApp: "Mobile app", comingSoon: "coming soon", resources: "Resources", partnerProgram: "Partner program", websiteService: "Website service", liveDemo: "Live demo", support: "Support", contactUs: "Contact us", helpCenter: "Help center", allRightsReserved: "All rights reserved.", privacy: "Privacy", terms: "Terms", language: "Language" },
    common: { learnMore: "Learn more", perMonth: "/month", perYear: "/year", monthly: "Monthly", annual: "Annual", savePercent: "Save 20%", oneTime: "one-time", mostPopular: "Most popular", freeForever: "Free forever for 1 room. No credit card required.", tryBookingWidget: "Try our booking widget" },
  },
  it: {
    nav: { howItWorks: "Come funziona", pricing: "Prezzi", partners: "Partner", services: "Servizi", getListed: "Pubblica", signIn: "Accedi", getStarted: "Inizia gratis" },
    hero: { title: "Il sistema di prenotazione fatto per il tuo B&B", subtitle: "Tieni il 100% del fatturato. Pagina di prenotazione, dashboard e co-host AI — online in 15 minuti.", cta: "Crea la tua pagina di prenotazione", demo: "Vedi come funziona" },
    stats: { bookingTime: "Tempo medio di prenotazione", commissions: "Commissioni", setupTime: "Tempo di setup", hostRating: "Valutazione host" },
    howItWorks: { eyebrow: "Come funziona", title: "Tre passi per la tua prima prenotazione diretta", steps: [
      { title: "Aggiungi la tua struttura", desc: "Nome, indirizzo, camere, prezzi. La nostra AI scrive le descrizioni per te. Pronto in pochi minuti." },
      { title: "Condividi il tuo link", desc: "Una pagina bellissima. Condividila su Instagram, WhatsApp, il tuo sito — ovunque siano i tuoi ospiti." },
      { title: "Ricevi pagamenti diretti", desc: "Gli ospiti prenotano e pagano via Stripe. I soldi vanno sul tuo conto. Zero commissioni." },
    ]},
    mobile: { title: "Gestisci il tuo B&B da qualsiasi luogo", subtitle: "Prenotazioni, ospiti, calendario, attività, messaggi — tutto dal telefono.", cta: "Provalo gratis", demo: "Prova la demo — senza registrazione" },
    whatIs: { title: "Cos'è Bedly?", p1: "Chi ha un B&B dovrebbe dedicarsi agli ospiti, non lottare con il software.", p2: "Bedly è il tuo co-host AI — gestisce messaggi, traduzioni, risposte, descrizioni e calendario. Tu pensi ai tuoi ospiti.", p3: "Usato da host in tutta Europa. Online in 15 minuti. Piano gratuito disponibile." },
    testimonials: { eyebrow: "Testimonianze", title: "Amato dagli host di tutta Europa" },
    pricing: { eyebrow: "Prezzi", title: "Prezzi semplici, senza sorprese", free: "Inizia gratis", pro: "Fai crescere il tuo B&B", business: "Gestisci più strutture", enterpriseDesc: "Hotel di lusso e gruppi", compareLink: "Confronta tutti i piani →", cta: { free: "Inizia gratis", pro: "Prova gratuita 14 giorni", business: "Prova gratuita 14 giorni", contact: "Contattaci" } },
    faq: { title: "Domande frequenti", subtitle: "Tutto quello che devi sapere su Bedly. Non trovi la risposta? Contattaci." },
    cta: { title: "I tuoi ospiti ti aspettano.", subtitle: "Online in 15 minuti. Gratis per 1 camera. Nessuna carta di credito.", button: "Crea la tua pagina", secondary: "Vedi i prezzi" },
    founder: { quote: "Ho creato Bedly perché vedevo troppi piccoli proprietari di B&B pagare il 20% di commissioni alle OTA lottando con software pensati per grandi catene alberghiere. La tua struttura è personale — i tuoi strumenti dovrebbero esserlo anche.", name: "Giuseppe", role: "Fondatore, Bedly" },
    aiCoHost: { eyebrow: "Il tuo co-host AI", title: "Tu accogli. Bedly fa il resto.", intro: "Il tuo co-host AI gestisce le attività che ti tolgono tempo dagli ospiti.", conciergeLabel: "Concierge AI.", conciergeDesc: "Chat ospiti 24/7 in qualsiasi lingua.", repliesLabel: "Risposte intelligenti.", repliesDesc: "Risposte AI con un tap, tradotte in 4 lingue.", setupLabel: "Setup AI.", setupDesc: "Descrizioni, dettagli camere e pagina prenotazione — generati in minuti." },
    pricingFeatures: { rooms1: "1 camera", bookings10: "10 prenotazioni/mese", extras2: "2 extra", bookingWidget: "Widget prenotazione", dashboardCalendar: "Dashboard + calendario", guestCrm: "CRM ospiti", emailConfirmations: "Conferme email", fee5: "5% commissione sui pagamenti", rooms5: "Fino a 15 camere", unlimitedBookings: "Prenotazioni illimitate", unlimitedExtras: "Extra illimitati", fee0: "0% commissioni", team2: "2 membri del team", aiConcierge: "Concierge AI + suggerimenti risposta", guestGuide: "Guida digitale ospiti", customBranding: "Branding personalizzato", fullAnalytics: "Analisi complete + export CSV", taskManagement: "Gestione attività", icalSync: "Sincronizzazione iCal (2 canali)", rooms10: "Fino a 50 camere", team5: "5 membri del team", multiProperty: "Supporto multi-struttura", whiteLabel: "White-label (senza branding Bedly)", prioritySupport: "Supporto prioritario", everythingInPro: "Tutto incluso in Pro" },
    testimonialsContent: { items: [
      { name: "Marco B.", role: "Villa Toscana, Italia", text: "Pagavo €200/mese di commissioni su Booking.com. Con Bedly tengo tutto e i miei ospiti adorano prenotare in 90 secondi." },
      { name: "Anna K.", role: "Pension Alpenblick, Svizzera", text: "Il setup mi ha richiesto 12 minuti. Con Lodgify ci ho messo due mesi e non ero ancora soddisfatta." },
      { name: "Sophie D.", role: "Maison Lavande, Francia", text: "La traduzione automatica dell'AI è rivoluzionaria. Ospito tedeschi, italiani e francesi — Bedly gestisce tutto." },
    ]},
    faqContent: { items: [
      { q: "Quanto tempo serve per configurare Bedly?", a: "Meno di 15 minuti. Usa l'assistente AI o la procedura guidata per aggiungere camere, foto e prezzi." },
      { q: "Servono competenze tecniche per usare Bedly?", a: "No. Condividi il tuo link su Instagram, WhatsApp o il tuo sito. Gestisci tutto dal telefono." },
      { q: "Come si confronta Bedly con Lodgify?", a: "Bedly è per piccoli B&B (1-10 camere): setup in 15 min, piano gratuito, funzioni AI, mobile-first. Lodgify punta a strutture più grandi." },
      { q: "Quali metodi di pagamento possono usare gli ospiti?", a: "Carte (Visa, Mastercard, Amex), Apple Pay e Google Pay via Stripe. 0% commissioni su Pro e Business." },
      { q: "Esiste un piano gratuito?", a: "Sì. 1 camera, 10 prenotazioni/mese, widget, dashboard e CRM ospiti. 5% sui pagamenti. Con Pro: prenotazioni illimitate e 0% commissioni." },
      { q: "Posso usare Bedly insieme a Booking.com o Airbnb?", a: "Sì. Molti host usano Bedly per le prenotazioni dirette mantenendo attive le OTA. Prenotazioni dirette = zero commissioni vs 15-20% sulle OTA." },
      { q: "Bedly gestisce i contratti di locazione?", a: "Sì. I piani Pro e Business generano automaticamente un PDF per ogni prenotazione in IT, EN, DE e FR." },
    ]},
    footer: { tagline: "Sistema di prenotazione diretta per B&B e piccoli hotel.", product: "Prodotto", getStarted: "Inizia", createAccount: "Crea account", setupWizard: "Setup guidato", signIn: "Accedi", features: "Funzionalità", bookingWidget: "Widget prenotazione", smartDashboard: "Dashboard intelligente", aiConcierge: "Concierge AI", guestCrm: "CRM ospiti", channelSync: "Sincronizzazione canali", smartLock: "Serratura smart", mobileApp: "App mobile", comingSoon: "in arrivo", resources: "Risorse", partnerProgram: "Programma partner", websiteService: "Servizio sito web", liveDemo: "Demo live", support: "Supporto", contactUs: "Contattaci", helpCenter: "Centro assistenza", allRightsReserved: "Tutti i diritti riservati.", privacy: "Privacy", terms: "Termini", language: "Lingua" },
    common: { learnMore: "Scopri di più", perMonth: "/mese", perYear: "/anno", monthly: "Mensile", annual: "Annuale", savePercent: "Risparmia 20%", oneTime: "una tantum", mostPopular: "Più popolare", freeForever: "Gratis per sempre per 1 camera. Nessuna carta di credito.", tryBookingWidget: "Prova il widget di prenotazione" },
  },
  de: {
    nav: { howItWorks: "So funktioniert's", pricing: "Preise", partners: "Partner", services: "Services", getListed: "Veröffentlichen", signIn: "Anmelden", getStarted: "Jetzt starten" },
    hero: { title: "Das Buchungssystem für Ihre Pension", subtitle: "Behalten Sie 100% Ihres Umsatzes. Buchungsseite, Dashboard und KI-Co-Host — in 15 Minuten online.", cta: "Buchungsseite erstellen", demo: "Live-Demo ansehen" },
    stats: { bookingTime: "Durchschn. Buchungszeit", commissions: "Buchungsgebühren", setupTime: "Einrichtungszeit", hostRating: "Host-Bewertung" },
    howItWorks: { eyebrow: "So funktioniert's", title: "Drei Schritte zu Ihrer ersten Direktbuchung", steps: [
      { title: "Unterkunft hinzufügen", desc: "Name, Adresse, Zimmer, Preise. Unsere KI schreibt Beschreibungen für Sie. In Minuten fertig." },
      { title: "Link teilen", desc: "Eine schöne Buchungsseite. Teilen Sie sie auf Instagram, WhatsApp, Ihrer Website — überall." },
      { title: "Direkt kassieren", desc: "Gäste buchen und bezahlen via Stripe. Geld geht auf Ihr Konto. Null Provisionen." },
    ]},
    mobile: { title: "Verwalten Sie Ihre Pension von überall", subtitle: "Buchungen, Gäste, Kalender, Aufgaben, Nachrichten — alles vom Handy.", cta: "Kostenlos testen", demo: "Demo testen — ohne Anmeldung" },
    whatIs: { title: "Was ist Bedly?", p1: "Pensionsbesitzer sollten Zeit mit Gästen verbringen, nicht mit Software kämpfen.", p2: "Bedly ist Ihr KI-Co-Host — übernimmt Nachrichten, Übersetzungen, Antworten, Beschreibungen und Kalender. Sie kümmern sich um Ihre Gäste.", p3: "Genutzt von Gastgebern in ganz Europa. In 15 Minuten online. Kostenloser Plan verfügbar." },
    testimonials: { eyebrow: "Erfahrungen", title: "Beliebt bei Gastgebern in ganz Europa" },
    pricing: { eyebrow: "Preise", title: "Einfache Preise, keine Überraschungen", free: "Kostenlos starten", pro: "Pension wachsen lassen", business: "Mehrere Objekte verwalten", enterpriseDesc: "Luxushotels & Gruppen", compareLink: "Alle Pläne vergleichen →", cta: { free: "Kostenlos starten", pro: "14 Tage kostenlos testen", business: "14 Tage kostenlos testen", contact: "Kontakt" } },
    faq: { title: "Häufig gestellte Fragen", subtitle: "Alles, was Sie über Bedly wissen müssen. Keine Antwort gefunden? Kontaktieren Sie uns." },
    cta: { title: "Ihre Gäste warten.", subtitle: "In 15 Minuten online. Kostenlos für 1 Zimmer. Keine Kreditkarte.", button: "Buchungsseite erstellen", secondary: "Preise ansehen" },
    founder: { quote: "Ich habe Bedly entwickelt, weil ich zu viele kleine Pensionsbesitzer gesehen habe, die 20% Provisionen an OTAs zahlen und mit Software kämpfen, die für grosse Hotelketten gemacht ist. Ihre Unterkunft ist persönlich — Ihre Werkzeuge sollten es auch sein.", name: "Giuseppe", role: "Gründer, Bedly" },
    aiCoHost: { eyebrow: "Ihr KI-Co-Host", title: "Sie empfangen. Bedly erledigt den Rest.", intro: "Ihr KI-Co-Host übernimmt die Aufgaben, die Sie von Ihren Gästen abhalten.", conciergeLabel: "KI-Concierge.", conciergeDesc: "24/7-Gäste-Chat in jeder Sprache.", repliesLabel: "Smarte Antworten.", repliesDesc: "KI-Antworten mit einem Tipp, in 4 Sprachen übersetzt.", setupLabel: "KI-Setup.", setupDesc: "Beschreibungen, Zimmerdetails und Buchungsseite — in Minuten generiert." },
    pricingFeatures: { rooms1: "1 Zimmer", bookings10: "10 Buchungen/Monat", extras2: "2 Extras", bookingWidget: "Buchungs-Widget", dashboardCalendar: "Dashboard + Kalender", guestCrm: "Gäste-CRM", emailConfirmations: "E-Mail-Bestätigungen", fee5: "5% Gebühr auf Zahlungen", rooms5: "Bis zu 15 Zimmer", unlimitedBookings: "Unbegrenzte Buchungen", unlimitedExtras: "Unbegrenzte Extras", fee0: "0% Gebühren", team2: "2 Teammitglieder", aiConcierge: "KI-Concierge + Antwortvorschläge", guestGuide: "Digitaler Gästeführer", customBranding: "Eigenes Branding", fullAnalytics: "Volle Analysen + CSV-Export", taskManagement: "Aufgabenverwaltung", icalSync: "iCal-Synchronisierung (2 Kanäle)", rooms10: "Bis zu 50 Zimmer", team5: "5 Teammitglieder", multiProperty: "Multi-Objekt-Unterstützung", whiteLabel: "White-Label (ohne Bedly-Branding)", prioritySupport: "Prioritäts-Support", everythingInPro: "Alles aus Pro" },
    testimonialsContent: { items: [
      { name: "Marco B.", role: "Villa Toscana, Italien", text: "Ich zahlte €200/Monat an Booking.com-Provisionen. Mit Bedly behalte ich alles und meine Gäste lieben die 90-Sekunden-Buchung." },
      { name: "Anna K.", role: "Pension Alpenblick, Schweiz", text: "Das Setup hat 12 Minuten gedauert. Mein Lodgify-Setup hat zwei Monate gebraucht und ich war immer noch nicht zufrieden." },
      { name: "Sophie D.", role: "Maison Lavande, Frankreich", text: "Die automatische KI-Übersetzung ist ein Gamechanger. Ich beherberge deutsche, italienische und französische Gäste — Bedly erledigt alles." },
    ]},
    faqContent: { items: [
      { q: "Wie lange dauert die Einrichtung von Bedly?", a: "Unter 15 Minuten. Nutzen Sie den KI-Assistenten oder den Schritt-für-Schritt-Wizard für Zimmer, Fotos und Preise." },
      { q: "Brauche ich technische Kenntnisse?", a: "Nein. Teilen Sie Ihren Buchungslink auf Instagram, WhatsApp oder Ihrer Website. Verwalten Sie alles vom Handy." },
      { q: "Wie vergleicht sich Bedly mit Lodgify?", a: "Bedly ist für kleine Pensionen (1-10 Zimmer): 15-Min-Setup, kostenloser Plan, KI-Funktionen, Mobile-First. Lodgify zielt auf grössere Vermietungen." },
      { q: "Welche Zahlungsmethoden können Gäste nutzen?", a: "Karten (Visa, Mastercard, Amex), Apple Pay und Google Pay via Stripe. 0% Provision bei Pro und Business." },
      { q: "Gibt es einen kostenlosen Plan?", a: "Ja. 1 Zimmer, 10 Buchungen/Monat, Widget, Dashboard und Gäste-CRM. 5% auf Zahlungen. Mit Pro: unbegrenzte Buchungen und 0% Gebühren." },
      { q: "Kann ich Bedly neben Booking.com oder Airbnb nutzen?", a: "Ja. Viele Gastgeber nutzen Bedly für Direktbuchungen und behalten OTA-Inserate bei. Direktbuchungen = null Provisionen vs. 15-20% bei OTAs." },
      { q: "Erstellt Bedly Mietverträge?", a: "Ja. Pro und Business generieren automatisch ein PDF für jede Buchung in DE, EN, IT und FR." },
    ]},
    footer: { tagline: "Direktbuchungssystem für Pensionen und kleine Hotels.", product: "Produkt", getStarted: "Loslegen", createAccount: "Konto erstellen", setupWizard: "Einrichtung", signIn: "Anmelden", features: "Funktionen", bookingWidget: "Buchungs-Widget", smartDashboard: "Smart Dashboard", aiConcierge: "KI-Concierge", guestCrm: "Gäste-CRM", channelSync: "Kanal-Synchronisierung", smartLock: "Smart Lock", mobileApp: "Mobile App", comingSoon: "demnächst", resources: "Ressourcen", partnerProgram: "Partnerprogramm", websiteService: "Website-Service", liveDemo: "Live-Demo", support: "Support", contactUs: "Kontakt", helpCenter: "Hilfecenter", allRightsReserved: "Alle Rechte vorbehalten.", privacy: "Datenschutz", terms: "AGB", language: "Sprache" },
    common: { learnMore: "Mehr erfahren", perMonth: "/Monat", perYear: "/Jahr", monthly: "Monatlich", annual: "Jährlich", savePercent: "20% sparen", oneTime: "einmalig", mostPopular: "Beliebteste", freeForever: "Für immer kostenlos für 1 Zimmer. Keine Kreditkarte.", tryBookingWidget: "Buchungs-Widget testen" },
  },
  fr: {
    nav: { howItWorks: "Comment ça marche", pricing: "Tarifs", partners: "Partenaires", services: "Services", getListed: "Publier", signIn: "Connexion", getStarted: "Commencer" },
    hero: { title: "Le système de réservation fait pour votre B&B", subtitle: "Gardez 100% de vos revenus. Page de réservation, tableau de bord et co-hôte IA — en ligne en 15 minutes.", cta: "Créer votre page de réservation", demo: "Voir la démo" },
    stats: { bookingTime: "Temps moyen de réservation", commissions: "Commissions", setupTime: "Temps de mise en place", hostRating: "Note des hôtes" },
    howItWorks: { eyebrow: "Comment ça marche", title: "Trois étapes pour votre première réservation directe", steps: [
      { title: "Ajoutez votre propriété", desc: "Nom, adresse, chambres, prix. Notre IA rédige les descriptions pour vous. Prêt en quelques minutes." },
      { title: "Partagez votre lien", desc: "Une belle page de réservation. Partagez-la sur Instagram, WhatsApp, votre site — partout." },
      { title: "Recevez les paiements", desc: "Les clients réservent et paient via Stripe. L'argent va sur votre compte. Zéro commission." },
    ]},
    mobile: { title: "Gérez votre B&B de n'importe où", subtitle: "Réservations, clients, calendrier, tâches, messagerie — tout depuis votre téléphone.", cta: "Essayer gratuitement", demo: "Essayer la démo — sans inscription" },
    whatIs: { title: "Qu'est-ce que Bedly ?", p1: "Les propriétaires de B&B devraient accueillir leurs clients, pas se battre avec un logiciel.", p2: "Bedly est votre co-hôte IA — il gère messages, traductions, réponses, descriptions et calendrier. Vous vous occupez de vos clients.", p3: "Utilisé par des hôtes dans toute l'Europe. En ligne en 15 minutes. Plan gratuit disponible." },
    testimonials: { eyebrow: "Témoignages", title: "Apprécié par les hôtes dans toute l'Europe" },
    pricing: { eyebrow: "Tarifs", title: "Des tarifs simples, sans surprises", free: "Commencez gratuitement", pro: "Faites grandir votre B&B", business: "Gérez plusieurs propriétés", enterpriseDesc: "Hôtels de luxe & groupes", compareLink: "Comparer tous les plans →", cta: { free: "Commencer gratuitement", pro: "Essai gratuit 14 jours", business: "Essai gratuit 14 jours", contact: "Nous contacter" } },
    faq: { title: "Questions fréquentes", subtitle: "Tout ce que vous devez savoir sur Bedly. Pas de réponse ? Contactez-nous." },
    cta: { title: "Vos clients vous attendent.", subtitle: "En ligne en 15 minutes. Gratuit pour 1 chambre. Sans carte de crédit.", button: "Créer votre page", secondary: "Voir les tarifs" },
    founder: { quote: "J'ai créé Bedly parce que je voyais trop de petits propriétaires de B&B payer 20% de commissions aux OTA tout en luttant avec des logiciels conçus pour les grandes chaînes hôtelières. Votre propriété est personnelle — vos outils devraient l'être aussi.", name: "Giuseppe", role: "Fondateur, Bedly" },
    aiCoHost: { eyebrow: "Votre co-hôte IA", title: "Vous accueillez. Bedly s'occupe du reste.", intro: "Votre co-hôte IA gère les tâches qui vous éloignent de vos clients.", conciergeLabel: "Concierge IA.", conciergeDesc: "Chat clients 24/7 dans toutes les langues.", repliesLabel: "Réponses intelligentes.", repliesDesc: "Réponses IA en un clic, traduites en 4 langues.", setupLabel: "Configuration IA.", setupDesc: "Descriptions, détails chambres et page de réservation — générés en minutes." },
    pricingFeatures: { rooms1: "1 chambre", bookings10: "10 réservations/mois", extras2: "2 extras", bookingWidget: "Widget de réservation", dashboardCalendar: "Tableau de bord + calendrier", guestCrm: "CRM clients", emailConfirmations: "Confirmations email", fee5: "5% de frais sur les paiements", rooms5: "Jusqu'à 15 chambres", unlimitedBookings: "Réservations illimitées", unlimitedExtras: "Extras illimités", fee0: "0% de frais", team2: "2 membres d'équipe", aiConcierge: "Concierge IA + suggestions de réponse", guestGuide: "Guide digital clients", customBranding: "Branding personnalisé", fullAnalytics: "Analyses complètes + export CSV", taskManagement: "Gestion des tâches", icalSync: "Synchronisation iCal (2 canaux)", rooms10: "Jusqu'à 50 chambres", team5: "5 membres d'équipe", multiProperty: "Support multi-propriétés", whiteLabel: "White-label (sans branding Bedly)", prioritySupport: "Support prioritaire", everythingInPro: "Tout ce qui est dans Pro" },
    testimonialsContent: { items: [
      { name: "Marco B.", role: "Villa Toscana, Italie", text: "Je payais €200/mois de commissions à Booking.com. Avec Bedly, je garde tout et mes clients adorent la réservation en 90 secondes." },
      { name: "Anna K.", role: "Pension Alpenblick, Suisse", text: "La configuration m'a pris 12 minutes. Ma configuration Lodgify a pris deux mois et je n'étais toujours pas satisfaite." },
      { name: "Sophie D.", role: "Maison Lavande, France", text: "La traduction automatique par IA est révolutionnaire. J'accueille des clients allemands, italiens et français — Bedly gère tout." },
    ]},
    faqContent: { items: [
      { q: "Combien de temps faut-il pour configurer Bedly ?", a: "Moins de 15 minutes. Utilisez l'assistant IA ou le wizard pour ajouter chambres, photos et prix." },
      { q: "Ai-je besoin de compétences techniques ?", a: "Non. Partagez votre lien sur Instagram, WhatsApp ou votre site. Gérez tout depuis votre téléphone." },
      { q: "Comment Bedly se compare-t-il à Lodgify ?", a: "Bedly est pour les petits B&B (1-10 chambres) : setup en 15 min, plan gratuit, fonctions IA, mobile-first. Lodgify cible les grandes locations." },
      { q: "Quels moyens de paiement les clients peuvent-ils utiliser ?", a: "Cartes (Visa, Mastercard, Amex), Apple Pay et Google Pay via Stripe. 0% de commission sur Pro et Business." },
      { q: "Y a-t-il un plan gratuit ?", a: "Oui. 1 chambre, 10 réservations/mois, widget, tableau de bord et CRM. 5% sur les paiements. Avec Pro : réservations illimitées et 0% de frais." },
      { q: "Puis-je utiliser Bedly en parallèle de Booking.com ou Airbnb ?", a: "Oui. Beaucoup d'hôtes utilisent Bedly pour les réservations directes en gardant les OTA actives. Direct = zéro commission vs 15-20% sur les OTA." },
      { q: "Bedly gère-t-il les contrats de location ?", a: "Oui. Pro et Business génèrent automatiquement un PDF pour chaque réservation en FR, EN, IT et DE." },
    ]},
    footer: { tagline: "Système de réservation directe pour B&B et petits hôtels.", product: "Produit", getStarted: "Commencer", createAccount: "Créer un compte", setupWizard: "Assistant de configuration", signIn: "Connexion", features: "Fonctionnalités", bookingWidget: "Widget de réservation", smartDashboard: "Tableau de bord intelligent", aiConcierge: "Concierge IA", guestCrm: "CRM clients", channelSync: "Synchro calendriers", smartLock: "Serrure connectée", mobileApp: "Application mobile", comingSoon: "bientôt", resources: "Ressources", partnerProgram: "Programme partenaire", websiteService: "Service site web", liveDemo: "Démo live", support: "Support", contactUs: "Nous contacter", helpCenter: "Centre d'aide", allRightsReserved: "Tous droits réservés.", privacy: "Confidentialité", terms: "Conditions", language: "Langue" },
    common: { learnMore: "En savoir plus", perMonth: "/mois", perYear: "/an", monthly: "Mensuel", annual: "Annuel", savePercent: "Économisez 20%", oneTime: "unique", mostPopular: "Le plus populaire", freeForever: "Gratuit pour toujours pour 1 chambre. Aucune carte de crédit.", tryBookingWidget: "Essayer le widget de réservation" },
  },
};
