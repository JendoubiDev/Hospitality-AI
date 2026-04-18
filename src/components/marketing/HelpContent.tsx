"use client";

import { useState } from "react";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { FadeIn } from "@/components/marketing/FadeIn";
import { cn } from "@/lib/utils";
import { type MarketingLocale } from "@/lib/i18n/marketing-translations";

interface FaqCategory {
  id: string;
  label: string;
  items: { q: string; a: string }[];
}

const CATEGORIES: Record<MarketingLocale, FaqCategory[]> = {
  en: [
    {
      id: "getting-started",
      label: "Getting started",
      items: [
        { q: "How long does it take to set up Bedly?", a: "Most hosts are live in under 15 minutes. Use the AI chat assistant or step-by-step wizard to add rooms, photos, and pricing." },
        { q: "Do I need technical skills?", a: "None. Bedly is built for hospitality people, not developers." },
        { q: "How do I share my booking page?", a: "You get a unique link (e.g. bedly.io/book/your-property). Share it on Instagram, WhatsApp, email, QR codes, or your website." },
        { q: "Can I customize my booking page?", a: "Yes. Pro and Business plans let you add your logo, brand colors, and tagline." },
      ],
    },
    {
      id: "pricing",
      label: "Pricing & Billing",
      items: [
        { q: "Is there a free plan?", a: "Yes. Free includes 3 rooms, 10 bookings/month, and a 5% payment fee. Upgrade to Pro (€49/month) for 15 rooms, unlimited bookings, 0% fees, and AI features." },
        { q: "What are the paid plans?", a: "Pro (€49/month): 15 rooms, unlimited bookings, 0% fees, AI concierge, custom branding. Business (€149/month): 50 rooms, multi-property, white-label, priority support. All plans include a 14-day free trial." },
        { q: "How does billing work?", a: "Monthly via Stripe. Upgrade, downgrade, or cancel anytime from account settings." },
        { q: "Are there any hidden fees?", a: "None. You pay your plan + Stripe processing fees (1.4% + €0.25/transaction). No Bedly surcharges." },
        { q: "What happens if I cancel?", a: "Data is kept for 30 days. Export everything (CSV) before deletion." },
      ],
    },
    {
      id: "booking",
      label: "Bookings & Guests",
      items: [
        { q: "How does the booking process work for guests?", a: "Guests select dates, pick a room, enter name/email/phone, and pay via Stripe. The entire flow takes about 90 seconds, no account required." },
        { q: "What payment methods can guests use?", a: "Visa, Mastercard, Amex, Apple Pay, and Google Pay. All PCI DSS Level 1 certified via Stripe." },
        { q: "Can I use Bedly alongside Booking.com or Airbnb?", a: "Yes. Use Bedly for direct bookings (0% commission) while keeping OTA listings. Reduce OTA dependency gradually." },
        { q: "What is the cancellation policy?", a: "You set your own policy. Default is free cancellation up to 48h before check-in." },
        { q: "Do guests need to create an account?", a: "No. We only ask for name, email, and phone. Returning guests are auto-filled." },
      ],
    },
    {
      id: "features",
      label: "Features",
      items: [
        { q: "What is the AI concierge?", a: "A 24/7 chat assistant on your guest guide page. It answers questions about your property, local tips, and check-in — in any language. Pro and Business plans." },
        { q: "How does the AI reply suggestion work?", a: "Bedly suggests AI-generated replies to guest messages. Accept, edit, or ignore — with automatic translation between languages." },
        { q: "What is the AI Listing Assistant?", a: "Generates optimized listings for Booking.com and Airbnb from your property data. Available on Pro and Business plans." },
        { q: "What languages does Bedly support?", a: "Dashboard: English, Italian, German, French. AI concierge communicates with guests in any language automatically." },
        { q: "How does the calendar work?", a: "Week and month views for all rooms. Click any booking for details, manage check-ins/outs, with real-time availability updates." },
      ],
    },
    {
      id: "partners",
      label: "Partner Program",
      items: [
        { q: "What are the partner tiers?", a: "Referral Partner: 20% recurring for 12 months. Solution Partner: 25% recurring + €100 bonus after 10 conversions. Integration Partner: API integration, currently in beta with smart locks." },
        { q: "What is the Solution Partner program?", a: "For agencies and consultants who onboard multiple properties. You earn 25% recurring commission and a €100 bonus after 10 conversions." },
        { q: "When do I get paid?", a: "Monthly via bank transfer, once your balance reaches €50." },
        { q: "Is there a limit on referrals?", a: "No limit. The more you refer, the more you earn." },
        { q: "How do I track my referrals?", a: "Monthly email report with all referrals, status, and earnings." },
      ],
    },
    {
      id: "security",
      label: "Security & Privacy",
      items: [
        { q: "Is my data secure?", a: "Yes. Row-level security via Supabase, PCI-compliant payments via Stripe, TLS 1.3 encryption. GDPR and Swiss nFADP compliant." },
        { q: "Where is my data stored?", a: "EU (Frankfurt, Germany) on Supabase/AWS infrastructure. No data leaves the EU." },
        { q: "Do you sell my data?", a: "Never. Your data is yours — export or delete it anytime." },
        { q: "Does Bedly support two-factor authentication?", a: "Yes. Enable MFA/2FA with any TOTP app (Google Authenticator, Authy) from Settings → Account." },
      ],
    },
  ],
  it: [
    {
      id: "getting-started",
      label: "Per iniziare",
      items: [
        { q: "Quanto tempo serve per configurare Bedly?", a: "La maggior parte degli host è online in meno di 15 minuti. Usa l'assistente AI o la procedura guidata per aggiungere camere, foto e prezzi." },
        { q: "Servono competenze tecniche?", a: "Nessuna. Bedly è pensato per chi lavora nell'ospitalità, non per sviluppatori." },
        { q: "Come condivido la mia pagina di prenotazione?", a: "Ricevi un link unico (es. bedly.io/book/tua-struttura). Condividilo su Instagram, WhatsApp, email, QR code o il tuo sito." },
        { q: "Posso personalizzare la pagina di prenotazione?", a: "Sì. I piani Pro e Business ti permettono di aggiungere logo, colori del brand e tagline." },
      ],
    },
    {
      id: "pricing",
      label: "Prezzi e Fatturazione",
      items: [
        { q: "Esiste un piano gratuito?", a: "Sì. Free include 3 camere, 10 prenotazioni/mese e 5% sui pagamenti. Passa a Pro (€49/mese) per 15 camere, prenotazioni illimitate, 0% commissioni e funzioni AI." },
        { q: "Quali sono i piani a pagamento?", a: "Pro (€49/mese): 15 camere, prenotazioni illimitate, 0% commissioni, concierge AI, branding personalizzato. Business (€149/mese): 50 camere, multi-struttura, white-label, supporto prioritario. Tutti con 14 giorni di prova gratuita." },
        { q: "Come funziona la fatturazione?", a: "Mensile tramite Stripe. Upgrade, downgrade o annulla in qualsiasi momento dalle impostazioni." },
        { q: "Ci sono costi nascosti?", a: "Nessuno. Paghi il piano + commissioni Stripe (1,4% + €0,25/transazione). Nessun sovrapprezzo Bedly." },
        { q: "Cosa succede se annullo?", a: "I dati restano per 30 giorni. Esporta tutto (CSV) prima della cancellazione." },
      ],
    },
    {
      id: "booking",
      label: "Prenotazioni e Ospiti",
      items: [
        { q: "Come funziona la prenotazione per gli ospiti?", a: "Selezionano date, scelgono camera, inseriscono nome/email/telefono e pagano via Stripe. L'intero flusso dura circa 90 secondi, senza account." },
        { q: "Quali metodi di pagamento possono usare gli ospiti?", a: "Visa, Mastercard, Amex, Apple Pay e Google Pay. Tutto certificato PCI DSS Level 1 tramite Stripe." },
        { q: "Posso usare Bedly insieme a Booking.com o Airbnb?", a: "Sì. Usa Bedly per le prenotazioni dirette (0% commissioni) mantenendo gli annunci OTA. Riduci la dipendenza gradualmente." },
        { q: "Qual è la politica di cancellazione?", a: "La decidi tu. Default: cancellazione gratuita fino a 48h prima del check-in." },
        { q: "Gli ospiti devono creare un account?", a: "No. Chiediamo solo nome, email e telefono. Gli ospiti di ritorno vengono compilati automaticamente." },
      ],
    },
    {
      id: "features",
      label: "Funzionalità",
      items: [
        { q: "Cos'è il concierge AI?", a: "Assistente chat 24/7 sulla pagina guida ospiti. Risponde su struttura, consigli locali e check-in in qualsiasi lingua. Piani Pro e Business." },
        { q: "Come funzionano i suggerimenti di risposta AI?", a: "Bedly suggerisce risposte AI ai messaggi degli ospiti. Accetta, modifica o ignora — con traduzione automatica tra le lingue." },
        { q: "Cos'è l'Assistente AI per gli Annunci?", a: "Genera annunci ottimizzati per Booking.com e Airbnb dai dati della tua struttura. Disponibile nei piani Pro e Business." },
        { q: "Quali lingue supporta Bedly?", a: "Dashboard: inglese, italiano, tedesco, francese. Il concierge AI comunica con gli ospiti in qualsiasi lingua automaticamente." },
        { q: "Come funziona il calendario?", a: "Viste settimanali e mensili per tutte le camere. Clicca una prenotazione per i dettagli, gestisci check-in/out con disponibilità in tempo reale." },
      ],
    },
    {
      id: "partners",
      label: "Programma Partner",
      items: [
        { q: "Quali sono i livelli partner?", a: "Referral Partner: 20% ricorrente per 12 mesi. Solution Partner: 25% ricorrente + €100 bonus dopo 10 conversioni. Integration Partner: integrazione API, attualmente in beta con smart lock." },
        { q: "Cos'è il programma Solution Partner?", a: "Per agenzie e consulenti che attivano più strutture. Guadagni 25% ricorrente e €100 bonus dopo 10 conversioni." },
        { q: "Quando vengo pagato?", a: "Mensilmente tramite bonifico, una volta raggiunto un saldo di €50." },
        { q: "C'è un limite ai referral?", a: "Nessun limite. Più referral fai, più guadagni." },
        { q: "Come monitoro i miei referral?", a: "Report mensile via email con tutti i referral, stato e guadagni." },
      ],
    },
    {
      id: "security",
      label: "Sicurezza e Privacy",
      items: [
        { q: "I miei dati sono al sicuro?", a: "Sì. Row-level security via Supabase, pagamenti PCI-compliant via Stripe, crittografia TLS 1.3. Conformi a GDPR e nFADP svizzera." },
        { q: "Dove vengono archiviati i miei dati?", a: "UE (Francoforte, Germania) su infrastruttura Supabase/AWS. Nessun dato lascia l'UE." },
        { q: "Vendete i miei dati?", a: "Mai. I tuoi dati sono tuoi — esportali o cancellali in qualsiasi momento." },
        { q: "Bedly supporta l'autenticazione a due fattori?", a: "Sì. Attiva MFA/2FA con qualsiasi app TOTP (Google Authenticator, Authy) da Impostazioni → Account." },
      ],
    },
  ],
  de: [
    {
      id: "getting-started",
      label: "Erste Schritte",
      items: [
        { q: "Wie lange dauert die Einrichtung von Bedly?", a: "Die meisten Gastgeber sind in unter 15 Minuten online. Nutzen Sie den KI-Assistenten oder den Schritt-für-Schritt-Assistenten für Zimmer, Fotos und Preise." },
        { q: "Brauche ich technische Kenntnisse?", a: "Keine. Bedly ist für Gastgeber gemacht, nicht für Entwickler." },
        { q: "Wie teile ich meine Buchungsseite?", a: "Sie erhalten einen einzigartigen Link (z.B. bedly.io/book/ihre-unterkunft). Teilen Sie ihn auf Instagram, WhatsApp, per E-Mail, QR-Code oder Ihrer Website." },
        { q: "Kann ich meine Buchungsseite anpassen?", a: "Ja. Pro- und Business-Pläne ermöglichen Logo, Markenfarben und Tagline." },
      ],
    },
    {
      id: "pricing",
      label: "Preise & Abrechnung",
      items: [
        { q: "Gibt es einen kostenlosen Plan?", a: "Ja. Free umfasst 3 Zimmer, 10 Buchungen/Monat und 5% Zahlungsgebühr. Upgrade auf Pro (€49/Monat) für 15 Zimmer, unbegrenzte Buchungen, 0% Gebühren und KI-Funktionen." },
        { q: "Was sind die kostenpflichtigen Pläne?", a: "Pro (€49/Monat): 15 Zimmer, unbegrenzte Buchungen, 0% Gebühren, KI-Concierge, eigenes Branding. Business (€149/Monat): 50 Zimmer, Multi-Objekt, White-Label, Prioritäts-Support. Alle mit 14-tägiger Testphase." },
        { q: "Wie funktioniert die Abrechnung?", a: "Monatlich über Stripe. Jederzeit upgraden, downgraden oder kündigen in den Kontoeinstellungen." },
        { q: "Gibt es versteckte Kosten?", a: "Keine. Sie zahlen Ihren Plan + Stripe-Gebühren (1,4% + €0,25/Transaktion). Keine Bedly-Aufschläge." },
        { q: "Was passiert, wenn ich kündige?", a: "Daten werden 30 Tage aufbewahrt. Exportieren Sie alles (CSV) vor der Löschung." },
      ],
    },
    {
      id: "booking",
      label: "Buchungen & Gäste",
      items: [
        { q: "Wie funktioniert der Buchungsprozess für Gäste?", a: "Gäste wählen Daten, Zimmer, geben Name/E-Mail/Telefon ein und bezahlen über Stripe. Der gesamte Prozess dauert etwa 90 Sekunden, kein Konto nötig." },
        { q: "Welche Zahlungsmethoden können Gäste nutzen?", a: "Visa, Mastercard, Amex, Apple Pay und Google Pay. Alles PCI DSS Level 1 zertifiziert über Stripe." },
        { q: "Kann ich Bedly neben Booking.com oder Airbnb nutzen?", a: "Ja. Nutzen Sie Bedly für Direktbuchungen (0% Provision) und behalten Sie Ihre OTA-Inserate. OTA-Abhängigkeit schrittweise reduzieren." },
        { q: "Wie ist die Stornierungsrichtlinie?", a: "Sie legen Ihre eigene fest. Standard: kostenlose Stornierung bis 48h vor Check-in." },
        { q: "Müssen Gäste ein Konto erstellen?", a: "Nein. Nur Name, E-Mail und Telefonnummer. Wiederkehrende Gäste werden automatisch ausgefüllt." },
      ],
    },
    {
      id: "features",
      label: "Funktionen",
      items: [
        { q: "Was ist der KI-Concierge?", a: "Ein 24/7 Chat-Assistent auf Ihrer Gästeführer-Seite. Beantwortet Fragen zu Unterkunft, lokalen Tipps und Check-in — in jeder Sprache. Pro- und Business-Pläne." },
        { q: "Wie funktionieren die KI-Antwortvorschläge?", a: "Bedly schlägt KI-generierte Antworten auf Gästenachrichten vor. Annehmen, bearbeiten oder ignorieren — mit automatischer Übersetzung." },
        { q: "Was ist der KI-Inserats-Assistent?", a: "Generiert optimierte Inserate für Booking.com und Airbnb aus Ihren Objektdaten. Verfügbar in Pro- und Business-Plänen." },
        { q: "Welche Sprachen unterstützt Bedly?", a: "Dashboard: Englisch, Italienisch, Deutsch, Französisch. Der KI-Concierge kommuniziert mit Gästen automatisch in jeder Sprache." },
        { q: "Wie funktioniert der Kalender?", a: "Wochen- und Monatsansichten für alle Zimmer. Klicken Sie auf eine Buchung für Details, verwalten Sie Check-ins/outs mit Echtzeit-Verfügbarkeit." },
      ],
    },
    {
      id: "partners",
      label: "Partnerprogramm",
      items: [
        { q: "Welche Partner-Stufen gibt es?", a: "Referral Partner: 20% wiederkehrend für 12 Monate. Solution Partner: 25% wiederkehrend + €100 Bonus nach 10 Conversions. Integration Partner: API-Integration, derzeit in Beta mit Smart Locks." },
        { q: "Was ist das Solution-Partner-Programm?", a: "Für Agenturen und Berater, die mehrere Objekte aktivieren. Sie erhalten 25% wiederkehrende Provision und €100 Bonus nach 10 Conversions." },
        { q: "Wann werde ich bezahlt?", a: "Monatlich per Banküberweisung, sobald Ihr Guthaben €50 erreicht." },
        { q: "Gibt es ein Limit für Empfehlungen?", a: "Kein Limit. Je mehr Sie empfehlen, desto mehr verdienen Sie." },
        { q: "Wie verfolge ich meine Empfehlungen?", a: "Monatlicher E-Mail-Bericht mit allen Empfehlungen, Status und Einnahmen." },
      ],
    },
    {
      id: "security",
      label: "Sicherheit & Datenschutz",
      items: [
        { q: "Sind meine Daten sicher?", a: "Ja. Row-Level Security via Supabase, PCI-konforme Zahlungen via Stripe, TLS 1.3 Verschlüsselung. DSGVO- und nFADP-konform." },
        { q: "Wo werden meine Daten gespeichert?", a: "EU (Frankfurt, Deutschland) auf Supabase/AWS-Infrastruktur. Keine Daten verlassen die EU." },
        { q: "Verkaufen Sie meine Daten?", a: "Niemals. Ihre Daten gehören Ihnen — jederzeit exportieren oder löschen." },
        { q: "Unterstützt Bedly Zwei-Faktor-Authentifizierung?", a: "Ja. MFA/2FA mit jeder TOTP-App (Google Authenticator, Authy) unter Einstellungen → Konto aktivieren." },
      ],
    },
  ],
  fr: [
    {
      id: "getting-started",
      label: "Pour commencer",
      items: [
        { q: "Combien de temps faut-il pour configurer Bedly ?", a: "La plupart des hôtes sont en ligne en moins de 15 minutes. Utilisez l'assistant IA ou l'assistant étape par étape pour ajouter chambres, photos et tarifs." },
        { q: "Ai-je besoin de compétences techniques ?", a: "Aucune. Bedly est conçu pour les professionnels de l'hôtellerie, pas les développeurs." },
        { q: "Comment partager ma page de réservation ?", a: "Vous recevez un lien unique (ex. bedly.io/book/votre-propriete). Partagez-le sur Instagram, WhatsApp, email, QR code ou votre site." },
        { q: "Puis-je personnaliser ma page de réservation ?", a: "Oui. Les plans Pro et Business permettent d'ajouter logo, couleurs de marque et slogan." },
      ],
    },
    {
      id: "pricing",
      label: "Tarifs et Facturation",
      items: [
        { q: "Y a-t-il un plan gratuit ?", a: "Oui. Free inclut 3 chambres, 10 réservations/mois et 5% de frais sur les paiements. Passez au Pro (€49/mois) pour 15 chambres, réservations illimitées, 0% de frais et fonctions IA." },
        { q: "Quels sont les plans payants ?", a: "Pro (€49/mois) : 15 chambres, réservations illimitées, 0% de frais, concierge IA, branding personnalisé. Business (€149/mois) : 50 chambres, multi-propriétés, white-label, support prioritaire. Tous avec essai gratuit de 14 jours." },
        { q: "Comment fonctionne la facturation ?", a: "Mensuelle via Stripe. Upgrade, downgrade ou annulation à tout moment depuis les paramètres." },
        { q: "Y a-t-il des frais cachés ?", a: "Aucun. Vous payez votre plan + frais Stripe (1,4% + €0,25/transaction). Pas de surcharge Bedly." },
        { q: "Que se passe-t-il si j'annule ?", a: "Données conservées 30 jours. Exportez tout (CSV) avant la suppression." },
      ],
    },
    {
      id: "booking",
      label: "Réservations et Clients",
      items: [
        { q: "Comment fonctionne la réservation pour les clients ?", a: "Les clients sélectionnent les dates, choisissent une chambre, entrent nom/email/téléphone et paient via Stripe. Le processus prend environ 90 secondes, sans compte." },
        { q: "Quels moyens de paiement les clients peuvent-ils utiliser ?", a: "Visa, Mastercard, Amex, Apple Pay et Google Pay. Tout certifié PCI DSS Level 1 via Stripe." },
        { q: "Puis-je utiliser Bedly en parallèle de Booking.com ou Airbnb ?", a: "Oui. Utilisez Bedly pour les réservations directes (0% commission) en gardant vos annonces OTA. Réduisez la dépendance progressivement." },
        { q: "Quelle est la politique d'annulation ?", a: "Vous la définissez. Par défaut : annulation gratuite jusqu'à 48h avant le check-in." },
        { q: "Les clients doivent-ils créer un compte ?", a: "Non. Nous demandons uniquement nom, email et téléphone. Les clients de retour sont pré-remplis automatiquement." },
      ],
    },
    {
      id: "features",
      label: "Fonctionnalités",
      items: [
        { q: "Qu'est-ce que le concierge IA ?", a: "Assistant chat 24/7 sur votre page guide clients. Répond aux questions sur votre propriété, conseils locaux et check-in — dans toutes les langues. Plans Pro et Business." },
        { q: "Comment fonctionnent les suggestions de réponse IA ?", a: "Bedly suggère des réponses IA aux messages clients. Acceptez, modifiez ou ignorez — avec traduction automatique entre les langues." },
        { q: "Qu'est-ce que l'Assistant IA pour les Annonces ?", a: "Génère des annonces optimisées pour Booking.com et Airbnb à partir de vos données. Disponible sur les plans Pro et Business." },
        { q: "Quelles langues Bedly supporte-t-il ?", a: "Tableau de bord : anglais, italien, allemand, français. Le concierge IA communique avec les clients automatiquement dans toutes les langues." },
        { q: "Comment fonctionne le calendrier ?", a: "Vues hebdomadaires et mensuelles pour toutes les chambres. Cliquez sur une réservation pour les détails, gérez check-ins/outs avec disponibilité en temps réel." },
      ],
    },
    {
      id: "partners",
      label: "Programme Partenaire",
      items: [
        { q: "Quels sont les niveaux partenaires ?", a: "Referral Partner : 20% récurrent pendant 12 mois. Solution Partner : 25% récurrent + €100 bonus après 10 conversions. Integration Partner : intégration API, actuellement en bêta avec les serrures connectées." },
        { q: "Qu'est-ce que le programme Solution Partner ?", a: "Pour les agences et consultants qui activent plusieurs propriétés. Vous gagnez 25% de commission récurrente et €100 bonus après 10 conversions." },
        { q: "Quand suis-je payé ?", a: "Mensuellement par virement bancaire, dès que votre solde atteint €50." },
        { q: "Y a-t-il une limite de parrainages ?", a: "Aucune limite. Plus vous parrainez, plus vous gagnez." },
        { q: "Comment suivre mes parrainages ?", a: "Rapport mensuel par email avec tous les parrainages, statut et gains." },
      ],
    },
    {
      id: "security",
      label: "Sécurité et Confidentialité",
      items: [
        { q: "Mes données sont-elles en sécurité ?", a: "Oui. Row-level security via Supabase, paiements PCI-conformes via Stripe, chiffrement TLS 1.3. Conformes au RGPD et à la nFADP suisse." },
        { q: "Où sont stockées mes données ?", a: "UE (Francfort, Allemagne) sur infrastructure Supabase/AWS. Aucune donnée ne quitte l'UE." },
        { q: "Vendez-vous mes données ?", a: "Jamais. Vos données vous appartiennent — exportez ou supprimez à tout moment." },
        { q: "Bedly supporte-t-il l'authentification à deux facteurs ?", a: "Oui. Activez MFA/2FA avec n'importe quelle app TOTP (Google Authenticator, Authy) depuis Paramètres → Compte." },
      ],
    },
  ],
};

const PAGE_TEXT: Record<MarketingLocale, { title: string; subtitle: string; emailCta: string }> = {
  en: { title: "Help center", subtitle: "Find answers to common questions about Bedly. Can't find what you need? Email us at", emailCta: "hello@bedly.io" },
  it: { title: "Centro assistenza", subtitle: "Trova risposte alle domande più comuni su Bedly. Non trovi quello che cerchi? Scrivici a", emailCta: "hello@bedly.io" },
  de: { title: "Hilfecenter", subtitle: "Finden Sie Antworten auf häufige Fragen zu Bedly. Keine Antwort gefunden? Schreiben Sie uns an", emailCta: "hello@bedly.io" },
  fr: { title: "Centre d'aide", subtitle: "Trouvez des réponses aux questions fréquentes sur Bedly. Pas de réponse ? Écrivez-nous à", emailCta: "hello@bedly.io" },
};

export function HelpContent({ locale = "en" }: { locale?: MarketingLocale }) {
  const [activeCategory, setActiveCategory] = useState("getting-started");
  const [openItem, setOpenItem] = useState<string | null>(null);
  const categories = CATEGORIES[locale];
  const text = PAGE_TEXT[locale];

  const currentCategory = categories.find((c) => c.id === activeCategory);

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: categories.flatMap((cat) =>
              cat.items.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: { "@type": "Answer", text: item.a },
              }))
            ),
          }),
        }}
      />
      <MarketingNav locale={locale} />

      <section className="mx-auto max-w-6xl px-6 pt-20 pb-8 lg:pt-28">
        <FadeIn>
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground tracking-tight">
            {text.title}
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-lg">
            {text.subtitle}{" "}
            <a href={`mailto:${text.emailCta}`} className="text-primary hover:underline">{text.emailCta}</a>.
          </p>
        </FadeIn>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Category sidebar */}
          <div className="lg:col-span-1">
            <nav className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => { setActiveCategory(cat.id); setOpenItem(null); }}
                  className={cn(
                    "text-sm font-medium px-4 py-2 rounded-lg whitespace-nowrap text-left transition-colors",
                    activeCategory === cat.id
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </nav>
          </div>

          {/* FAQ items */}
          <div className="lg:col-span-3">
            <h2 className="text-xl font-bold text-foreground mb-6">{currentCategory?.label}</h2>
            <div className="divide-y divide-border">
              {currentCategory?.items.map((item, i) => {
                const key = `${activeCategory}-${i}`;
                return (
                  <div key={key} className="py-5">
                    <button
                      type="button"
                      className="w-full flex items-center justify-between gap-6 text-left"
                      onClick={() => setOpenItem(openItem === key ? null : key)}
                      aria-expanded={openItem === key}
                    >
                      <h3 className="font-semibold text-foreground text-sm">{item.q}</h3>
                      <span className="text-muted-foreground shrink-0 text-xl leading-none">
                        {openItem === key ? "\u2212" : "+"}
                      </span>
                    </button>
                    <div className={cn(
                      "grid transition-all duration-300 ease-out",
                      openItem === key ? "grid-rows-[1fr] opacity-100 mt-3" : "grid-rows-[0fr] opacity-0"
                    )}>
                      <div className="overflow-hidden">
                        <p className="text-sm text-muted-foreground leading-relaxed">{item.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <MarketingFooter locale={locale} />
    </div>
  );
}
