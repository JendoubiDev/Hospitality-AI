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
        { q: "How long does it take to set up Bedly?", a: "Most property managers are live in under 15 minutes. Bedly offers two setup options: an AI-powered chat assistant that creates your property conversationally, or a step-by-step wizard where you add your property name, address, rooms (with photos, prices, amenities), and extras. At the end, you receive your booking page link and dashboard credentials by email." },
        { q: "Do I need technical skills?", a: "No technical skills are required. Bedly is designed for hospitality people, not developers. You receive a shareable booking link that works anywhere — Instagram bio, WhatsApp status, email signature, or your existing website via a simple embed code." },
        { q: "How do I share my booking page?", a: "You get a unique link (e.g. bedly.io/book/your-property). Share it anywhere: Instagram bio, WhatsApp status, your website, email signature, QR code at your reception, or Google Business profile." },
        { q: "Can I customize my booking page?", a: "Yes. On Pro and Business plans you can add your logo, brand colors, and tagline. The booking widget automatically matches your branding." },
      ],
    },
    {
      id: "pricing",
      label: "Pricing & Billing",
      items: [
        { q: "Is there a free plan?", a: "Yes. The Free plan includes 1 room, 10 bookings per month, 2 extras, a booking widget, dashboard with calendar, and guest CRM. It has a 5% fee on payments. Upgrade to Pro (€59/month) for up to 15 rooms, unlimited bookings, 0% fees, and AI features." },
        { q: "What are the paid plans?", a: "Pro (€59/month): 15 rooms, unlimited bookings, 0% fees, AI concierge, custom branding, team management. Business (€99/month): 50 rooms, multi-property, white-label, priority support. All plans include a 14-day free trial." },
        { q: "How does billing work?", a: "Monthly billing via Stripe. You can upgrade, downgrade, or cancel at any time from your account settings. Downgrades take effect at the end of the billing period." },
        { q: "Are there any hidden fees?", a: "No hidden fees. The only costs are your monthly plan + standard Stripe processing fees (1.4% + €0.25 per transaction) which are charged by Stripe, not Bedly." },
        { q: "What happens if I cancel?", a: "Your data is retained for 30 days after cancellation. You can export everything (CSV) before deleting. After 30 days, data is permanently removed." },
      ],
    },
    {
      id: "booking",
      label: "Bookings & Guests",
      items: [
        { q: "How does the booking process work for guests?", a: "Guests click your booking link, select dates, choose a room, optionally add extras, enter their name/email/phone (no account needed), review the summary, and pay via Stripe (card, Apple Pay, Google Pay). The whole process takes about 90 seconds." },
        { q: "What payment methods can guests use?", a: "Credit/debit cards (Visa, Mastercard, Amex), Apple Pay, and Google Pay. All processed securely by Stripe (PCI DSS Level 1 certified)." },
        { q: "Can I use Bedly alongside Booking.com or Airbnb?", a: "Yes. Many hosts use Bedly for direct bookings while keeping OTA listings. This hybrid approach lets you reduce OTA dependency gradually. Direct bookings have zero commissions vs 15-20% on OTAs." },
        { q: "What is the cancellation policy?", a: "You set your own cancellation policy. The default is free cancellation up to 48 hours before check-in. You can customize this in your property settings." },
        { q: "Do guests need to create an account?", a: "No. Guests book without creating an account. We only ask for name, email, and phone number. Returning guests are recognized by email and their info is auto-filled." },
      ],
    },
    {
      id: "features",
      label: "Features",
      items: [
        { q: "What is the AI concierge?", a: "The AI concierge is a chat assistant on your guest guide page. It answers guest questions about your property, local recommendations, check-in procedures — in any language, 24/7. Available on Pro and Business plans." },
        { q: "How does the AI reply suggestion work?", a: "When you receive a guest message in the inbox, Bedly suggests a reply using AI. You can accept, edit, or ignore the suggestion. It also auto-translates messages between languages." },
        { q: "What languages does Bedly support?", a: "The dashboard supports English, Italian, German, and French. The AI concierge can communicate with guests in any language automatically." },
        { q: "How does the calendar work?", a: "The calendar shows week and month views with all your rooms. You can see bookings at a glance, click to view details, and manage check-ins/check-outs. Availability updates in real-time." },
      ],
    },
    {
      id: "partners",
      label: "Partner Program",
      items: [
        { q: "How much can I earn as a partner?", a: "20% of the referred B&B's monthly plan, for 12 months. A single Pro referral earns you €141.60 over a year. 10 referrals can earn over €1,700/year." },
        { q: "When do I get paid?", a: "Monthly, by bank transfer, once your balance reaches €50." },
        { q: "Is there a limit on referrals?", a: "No limit. The more you refer, the more you earn." },
        { q: "How do I track my referrals?", a: "You receive a monthly email report with all your referrals, their status, and your total earnings." },
      ],
    },
    {
      id: "security",
      label: "Security & Privacy",
      items: [
        { q: "Is my data secure?", a: "Yes. We use Supabase with row-level security, Stripe for PCI-compliant payments, and all data is encrypted in transit (TLS 1.3) and at rest. We comply with GDPR and the Swiss nFADP." },
        { q: "Where is my data stored?", a: "Your data is stored in the EU (Frankfurt, Germany) on Supabase infrastructure powered by AWS. No data leaves the EU." },
        { q: "Do you sell my data?", a: "No. We never sell, share, or use your data for advertising. Your data is yours — you can export or delete it at any time." },
        { q: "Does Bedly support two-factor authentication?", a: "Yes. You can enable MFA/2FA with any TOTP authenticator app (Google Authenticator, Authy) from Settings → Account." },
      ],
    },
  ],
  it: [
    {
      id: "getting-started",
      label: "Per iniziare",
      items: [
        { q: "Quanto tempo serve per configurare Bedly?", a: "La maggior parte dei gestori è online in meno di 15 minuti. Bedly offre due opzioni: un assistente AI che crea la tua struttura in modo conversazionale, oppure una procedura guidata dove aggiungi nome, indirizzo, camere (con foto, prezzi, servizi) ed extra. Alla fine ricevi il link della tua pagina di prenotazione e le credenziali via email." },
        { q: "Servono competenze tecniche?", a: "No, nessuna competenza tecnica. Bedly è progettato per chi lavora nell'ospitalità, non per sviluppatori. Ricevi un link di prenotazione condivisibile ovunque — bio di Instagram, stato WhatsApp, firma email o il tuo sito con un semplice codice embed." },
        { q: "Come condivido la mia pagina di prenotazione?", a: "Ricevi un link unico (es. bedly.io/book/tua-struttura). Condividilo ovunque: bio Instagram, stato WhatsApp, il tuo sito, firma email, codice QR alla reception o profilo Google Business." },
        { q: "Posso personalizzare la pagina di prenotazione?", a: "Sì. Con i piani Pro e Business puoi aggiungere il tuo logo, colori del brand e tagline. Il widget di prenotazione si adatta automaticamente al tuo branding." },
      ],
    },
    {
      id: "pricing",
      label: "Prezzi e Fatturazione",
      items: [
        { q: "Esiste un piano gratuito?", a: "Sì. Il piano Free include 1 camera, 10 prenotazioni al mese, 2 extra, widget di prenotazione, dashboard con calendario e CRM ospiti. Ha una commissione del 5% sui pagamenti. Passa al Pro (€59/mese) per fino a 15 camere, prenotazioni illimitate, 0% commissioni e funzioni AI." },
        { q: "Quali sono i piani a pagamento?", a: "Pro (€59/mese): 15 camere, prenotazioni illimitate, 0% commissioni, concierge AI, branding personalizzato, gestione team. Business (€99/mese): 50 camere, multi-struttura, white-label, supporto prioritario. Tutti i piani includono 14 giorni di prova gratuita." },
        { q: "Come funziona la fatturazione?", a: "Fatturazione mensile tramite Stripe. Puoi fare upgrade, downgrade o annullare in qualsiasi momento dalle impostazioni del tuo account. I downgrade hanno effetto alla fine del periodo di fatturazione." },
        { q: "Ci sono costi nascosti?", a: "Nessun costo nascosto. Gli unici costi sono il tuo piano mensile + le commissioni standard di Stripe (1,4% + €0,25 per transazione) addebitate da Stripe, non da Bedly." },
        { q: "Cosa succede se annullo?", a: "I tuoi dati vengono conservati per 30 giorni dopo l'annullamento. Puoi esportare tutto (CSV) prima della cancellazione. Dopo 30 giorni, i dati vengono rimossi definitivamente." },
      ],
    },
    {
      id: "booking",
      label: "Prenotazioni e Ospiti",
      items: [
        { q: "Come funziona il processo di prenotazione per gli ospiti?", a: "Gli ospiti cliccano il tuo link, selezionano le date, scelgono una camera, aggiungono eventuali extra, inseriscono nome/email/telefono (nessun account necessario), controllano il riepilogo e pagano via Stripe (carta, Apple Pay, Google Pay). L'intero processo dura circa 90 secondi." },
        { q: "Quali metodi di pagamento possono usare gli ospiti?", a: "Carte di credito/debito (Visa, Mastercard, Amex), Apple Pay e Google Pay. Tutto elaborato in sicurezza da Stripe (certificato PCI DSS Level 1)." },
        { q: "Posso usare Bedly insieme a Booking.com o Airbnb?", a: "Sì. Molti host usano Bedly per le prenotazioni dirette mantenendo gli annunci sulle OTA. Questo approccio ibrido permette di ridurre gradualmente la dipendenza dalle OTA. Le prenotazioni dirette hanno zero commissioni vs 15-20% sulle OTA." },
        { q: "Qual è la politica di cancellazione?", a: "Decidi tu la tua politica di cancellazione. Di default è cancellazione gratuita fino a 48 ore prima del check-in. Puoi personalizzarla nelle impostazioni della struttura." },
        { q: "Gli ospiti devono creare un account?", a: "No. Gli ospiti prenotano senza creare un account. Chiediamo solo nome, email e telefono. Gli ospiti di ritorno vengono riconosciuti tramite email e i dati vengono compilati automaticamente." },
      ],
    },
    {
      id: "features",
      label: "Funzionalità",
      items: [
        { q: "Cos'è il concierge AI?", a: "Il concierge AI è un assistente chat sulla pagina guida ospiti. Risponde alle domande degli ospiti sulla tua struttura, consigli locali, procedure di check-in — in qualsiasi lingua, 24/7. Disponibile nei piani Pro e Business." },
        { q: "Come funzionano i suggerimenti di risposta AI?", a: "Quando ricevi un messaggio da un ospite nella inbox, Bedly suggerisce una risposta usando l'AI. Puoi accettare, modificare o ignorare il suggerimento. Traduce anche automaticamente i messaggi tra le lingue." },
        { q: "Quali lingue supporta Bedly?", a: "La dashboard supporta inglese, italiano, tedesco e francese. Il concierge AI può comunicare con gli ospiti in qualsiasi lingua automaticamente." },
        { q: "Come funziona il calendario?", a: "Il calendario mostra viste settimanali e mensili con tutte le tue camere. Puoi vedere le prenotazioni a colpo d'occhio, cliccare per i dettagli e gestire check-in/check-out. La disponibilità si aggiorna in tempo reale." },
      ],
    },
    {
      id: "partners",
      label: "Programma Partner",
      items: [
        { q: "Quanto posso guadagnare come partner?", a: "Il 20% del piano mensile del B&B referenziato, per 12 mesi. Un singolo referral Pro ti fa guadagnare €141,60 in un anno. 10 referral possono fruttare oltre €1.700/anno." },
        { q: "Quando vengo pagato?", a: "Mensilmente, tramite bonifico bancario, una volta raggiunto un saldo di €50." },
        { q: "C'è un limite ai referral?", a: "Nessun limite. Più referral fai, più guadagni." },
        { q: "Come monitoro i miei referral?", a: "Ricevi un report mensile via email con tutti i tuoi referral, il loro stato e i tuoi guadagni totali." },
      ],
    },
    {
      id: "security",
      label: "Sicurezza e Privacy",
      items: [
        { q: "I miei dati sono al sicuro?", a: "Sì. Utilizziamo Supabase con sicurezza a livello di riga, Stripe per pagamenti conformi PCI, e tutti i dati sono crittografati in transito (TLS 1.3) e a riposo. Siamo conformi a GDPR e nFADP svizzera." },
        { q: "Dove vengono archiviati i miei dati?", a: "I tuoi dati sono archiviati nell'UE (Francoforte, Germania) sull'infrastruttura Supabase basata su AWS. Nessun dato lascia l'UE." },
        { q: "Vendete i miei dati?", a: "No. Non vendiamo, condividiamo o usiamo mai i tuoi dati per pubblicità. I tuoi dati sono tuoi — puoi esportarli o cancellarli in qualsiasi momento." },
        { q: "Bedly supporta l'autenticazione a due fattori?", a: "Sì. Puoi abilitare MFA/2FA con qualsiasi app TOTP (Google Authenticator, Authy) da Impostazioni → Account." },
      ],
    },
  ],
  de: [
    {
      id: "getting-started",
      label: "Erste Schritte",
      items: [
        { q: "Wie lange dauert die Einrichtung von Bedly?", a: "Die meisten Gastgeber sind in unter 15 Minuten online. Bedly bietet zwei Optionen: einen KI-Assistenten, der Ihre Unterkunft im Gespräch erstellt, oder einen Schritt-für-Schritt-Assistenten, bei dem Sie Name, Adresse, Zimmer (mit Fotos, Preisen, Ausstattung) und Extras hinzufügen. Am Ende erhalten Sie Ihren Buchungsseiten-Link und Zugangsdaten per E-Mail." },
        { q: "Brauche ich technische Kenntnisse?", a: "Nein, keine technischen Kenntnisse erforderlich. Bedly ist für Gastgeber gemacht, nicht für Entwickler. Sie erhalten einen teilbaren Buchungslink, der überall funktioniert — Instagram-Bio, WhatsApp-Status, E-Mail-Signatur oder Ihre Website mit einem einfachen Embed-Code." },
        { q: "Wie teile ich meine Buchungsseite?", a: "Sie erhalten einen einzigartigen Link (z.B. bedly.io/book/ihre-unterkunft). Teilen Sie ihn überall: Instagram-Bio, WhatsApp-Status, Ihre Website, E-Mail-Signatur, QR-Code an der Rezeption oder Google Business Profil." },
        { q: "Kann ich meine Buchungsseite anpassen?", a: "Ja. Mit den Pro- und Business-Plänen können Sie Ihr Logo, Markenfarben und Tagline hinzufügen. Das Buchungs-Widget passt sich automatisch an Ihr Branding an." },
      ],
    },
    {
      id: "pricing",
      label: "Preise & Abrechnung",
      items: [
        { q: "Gibt es einen kostenlosen Plan?", a: "Ja. Der Free-Plan umfasst 1 Zimmer, 10 Buchungen/Monat, 2 Extras, Buchungs-Widget, Dashboard mit Kalender und Gäste-CRM. Es fällt eine 5% Gebühr auf Zahlungen an. Upgrade auf Pro (€59/Monat) für bis zu 15 Zimmer, unbegrenzte Buchungen, 0% Gebühren und KI-Funktionen." },
        { q: "Was sind die kostenpflichtigen Pläne?", a: "Pro (€59/Monat): 15 Zimmer, unbegrenzte Buchungen, 0% Gebühren, KI-Concierge, eigenes Branding, Teamverwaltung. Business (€99/Monat): 50 Zimmer, Multi-Objekt, White-Label, Prioritäts-Support. Alle Pläne mit 14-tägiger kostenloser Testphase." },
        { q: "Wie funktioniert die Abrechnung?", a: "Monatliche Abrechnung über Stripe. Sie können jederzeit upgraden, downgraden oder kündigen — in Ihren Kontoeinstellungen. Downgrades werden am Ende des Abrechnungszeitraums wirksam." },
        { q: "Gibt es versteckte Kosten?", a: "Keine versteckten Kosten. Die einzigen Kosten sind Ihr monatlicher Plan + Standard-Stripe-Verarbeitungsgebühren (1,4% + €0,25 pro Transaktion), die von Stripe berechnet werden, nicht von Bedly." },
        { q: "Was passiert, wenn ich kündige?", a: "Ihre Daten werden 30 Tage nach der Kündigung aufbewahrt. Sie können alles vorher exportieren (CSV). Nach 30 Tagen werden die Daten endgültig gelöscht." },
      ],
    },
    {
      id: "booking",
      label: "Buchungen & Gäste",
      items: [
        { q: "Wie funktioniert der Buchungsprozess für Gäste?", a: "Gäste klicken Ihren Buchungslink, wählen Daten, wählen ein Zimmer, fügen optional Extras hinzu, geben Name/E-Mail/Telefon ein (kein Konto nötig), prüfen die Zusammenfassung und bezahlen über Stripe (Karte, Apple Pay, Google Pay). Der gesamte Prozess dauert etwa 90 Sekunden." },
        { q: "Welche Zahlungsmethoden können Gäste nutzen?", a: "Kredit-/Debitkarten (Visa, Mastercard, Amex), Apple Pay und Google Pay. Alles sicher verarbeitet über Stripe (PCI DSS Level 1 zertifiziert)." },
        { q: "Kann ich Bedly neben Booking.com oder Airbnb nutzen?", a: "Ja. Viele Gastgeber nutzen Bedly für Direktbuchungen und behalten ihre OTA-Inserate. Dieser hybride Ansatz reduziert die OTA-Abhängigkeit schrittweise. Direktbuchungen haben null Provisionen vs. 15-20% bei OTAs." },
        { q: "Wie ist die Stornierungsrichtlinie?", a: "Sie legen Ihre eigene Stornierungsrichtlinie fest. Standard ist kostenlose Stornierung bis 48 Stunden vor Check-in. Sie können dies in Ihren Objekteinstellungen anpassen." },
        { q: "Müssen Gäste ein Konto erstellen?", a: "Nein. Gäste buchen ohne Konto. Wir fragen nur nach Name, E-Mail und Telefonnummer. Wiederkehrende Gäste werden per E-Mail erkannt und ihre Daten automatisch ausgefüllt." },
      ],
    },
    {
      id: "features",
      label: "Funktionen",
      items: [
        { q: "Was ist der KI-Concierge?", a: "Der KI-Concierge ist ein Chat-Assistent auf Ihrer Gästeführer-Seite. Er beantwortet Gästefragen zu Ihrer Unterkunft, lokale Empfehlungen, Check-in-Abläufe — in jeder Sprache, rund um die Uhr. Verfügbar in den Pro- und Business-Plänen." },
        { q: "Wie funktionieren die KI-Antwortvorschläge?", a: "Wenn Sie eine Gästenachricht in der Inbox erhalten, schlägt Bedly per KI eine Antwort vor. Sie können den Vorschlag annehmen, bearbeiten oder ignorieren. Nachrichten werden auch automatisch zwischen Sprachen übersetzt." },
        { q: "Welche Sprachen unterstützt Bedly?", a: "Das Dashboard unterstützt Englisch, Italienisch, Deutsch und Französisch. Der KI-Concierge kann mit Gästen automatisch in jeder Sprache kommunizieren." },
        { q: "Wie funktioniert der Kalender?", a: "Der Kalender zeigt Wochen- und Monatsansichten mit allen Ihren Zimmern. Sie sehen Buchungen auf einen Blick, klicken für Details und verwalten Check-ins/Check-outs. Die Verfügbarkeit aktualisiert sich in Echtzeit." },
      ],
    },
    {
      id: "partners",
      label: "Partnerprogramm",
      items: [
        { q: "Wie viel kann ich als Partner verdienen?", a: "20% des monatlichen Plans der empfohlenen Pension, für 12 Monate. Eine einzelne Pro-Empfehlung bringt Ihnen €141,60 über ein Jahr. 10 Empfehlungen können über €1.700/Jahr einbringen." },
        { q: "Wann werde ich bezahlt?", a: "Monatlich, per Banküberweisung, sobald Ihr Guthaben €50 erreicht." },
        { q: "Gibt es ein Limit für Empfehlungen?", a: "Kein Limit. Je mehr Sie empfehlen, desto mehr verdienen Sie." },
        { q: "Wie verfolge ich meine Empfehlungen?", a: "Sie erhalten einen monatlichen E-Mail-Bericht mit allen Ihren Empfehlungen, deren Status und Ihren Gesamteinnahmen." },
      ],
    },
    {
      id: "security",
      label: "Sicherheit & Datenschutz",
      items: [
        { q: "Sind meine Daten sicher?", a: "Ja. Wir verwenden Supabase mit Row-Level Security, Stripe für PCI-konforme Zahlungen, und alle Daten sind bei der Übertragung (TLS 1.3) und im Ruhezustand verschlüsselt. Wir sind DSGVO- und nFADP-konform." },
        { q: "Wo werden meine Daten gespeichert?", a: "Ihre Daten werden in der EU (Frankfurt, Deutschland) auf der Supabase-Infrastruktur gespeichert, betrieben von AWS. Keine Daten verlassen die EU." },
        { q: "Verkaufen Sie meine Daten?", a: "Nein. Wir verkaufen, teilen oder nutzen Ihre Daten niemals für Werbung. Ihre Daten gehören Ihnen — Sie können sie jederzeit exportieren oder löschen." },
        { q: "Unterstützt Bedly Zwei-Faktor-Authentifizierung?", a: "Ja. Sie können MFA/2FA mit jeder TOTP-Authenticator-App (Google Authenticator, Authy) unter Einstellungen → Konto aktivieren." },
      ],
    },
  ],
  fr: [
    {
      id: "getting-started",
      label: "Pour commencer",
      items: [
        { q: "Combien de temps faut-il pour configurer Bedly ?", a: "La plupart des gestionnaires sont en ligne en moins de 15 minutes. Bedly propose deux options : un assistant IA qui crée votre propriété de manière conversationnelle, ou un assistant étape par étape où vous ajoutez nom, adresse, chambres (avec photos, prix, équipements) et extras. À la fin, vous recevez votre lien de page de réservation et vos identifiants par email." },
        { q: "Ai-je besoin de compétences techniques ?", a: "Aucune compétence technique requise. Bedly est conçu pour les professionnels de l'hôtellerie, pas les développeurs. Vous recevez un lien de réservation partageable partout — bio Instagram, statut WhatsApp, signature email ou votre site web avec un simple code embed." },
        { q: "Comment partager ma page de réservation ?", a: "Vous recevez un lien unique (ex. bedly.io/book/votre-propriete). Partagez-le partout : bio Instagram, statut WhatsApp, votre site web, signature email, code QR à la réception ou profil Google Business." },
        { q: "Puis-je personnaliser ma page de réservation ?", a: "Oui. Avec les plans Pro et Business, vous pouvez ajouter votre logo, couleurs de marque et slogan. Le widget de réservation s'adapte automatiquement à votre branding." },
      ],
    },
    {
      id: "pricing",
      label: "Tarifs et Facturation",
      items: [
        { q: "Y a-t-il un plan gratuit ?", a: "Oui. Le plan Free comprend 1 chambre, 10 réservations/mois, 2 extras, widget de réservation, tableau de bord avec calendrier et CRM clients. Il y a des frais de 5% sur les paiements. Passez au Pro (€59/mois) pour jusqu'à 15 chambres, réservations illimitées, 0% de frais et fonctions IA." },
        { q: "Quels sont les plans payants ?", a: "Pro (€59/mois) : 15 chambres, réservations illimitées, 0% de frais, concierge IA, branding personnalisé, gestion d'équipe. Business (€99/mois) : 50 chambres, multi-propriétés, white-label, support prioritaire. Tous les plans incluent un essai gratuit de 14 jours." },
        { q: "Comment fonctionne la facturation ?", a: "Facturation mensuelle via Stripe. Vous pouvez upgrader, downgrader ou annuler à tout moment depuis vos paramètres de compte. Les downgrades prennent effet à la fin de la période de facturation." },
        { q: "Y a-t-il des frais cachés ?", a: "Aucun frais caché. Les seuls coûts sont votre plan mensuel + les frais de traitement Stripe standard (1,4% + €0,25 par transaction) facturés par Stripe, pas par Bedly." },
        { q: "Que se passe-t-il si j'annule ?", a: "Vos données sont conservées 30 jours après l'annulation. Vous pouvez tout exporter (CSV) avant la suppression. Après 30 jours, les données sont définitivement supprimées." },
      ],
    },
    {
      id: "booking",
      label: "Réservations et Clients",
      items: [
        { q: "Comment fonctionne le processus de réservation pour les clients ?", a: "Les clients cliquent sur votre lien, sélectionnent les dates, choisissent une chambre, ajoutent éventuellement des extras, entrent nom/email/téléphone (pas de compte nécessaire), vérifient le résumé et paient via Stripe (carte, Apple Pay, Google Pay). Le processus entier prend environ 90 secondes." },
        { q: "Quels moyens de paiement les clients peuvent-ils utiliser ?", a: "Cartes de crédit/débit (Visa, Mastercard, Amex), Apple Pay et Google Pay. Tout traité en toute sécurité par Stripe (certifié PCI DSS Level 1)." },
        { q: "Puis-je utiliser Bedly en parallèle de Booking.com ou Airbnb ?", a: "Oui. Beaucoup d'hôtes utilisent Bedly pour les réservations directes tout en gardant leurs annonces OTA. Cette approche hybride permet de réduire progressivement la dépendance aux OTA. Les réservations directes ont zéro commission vs 15-20% sur les OTA." },
        { q: "Quelle est la politique d'annulation ?", a: "Vous définissez votre propre politique d'annulation. Par défaut, annulation gratuite jusqu'à 48 heures avant le check-in. Vous pouvez la personnaliser dans les paramètres de votre propriété." },
        { q: "Les clients doivent-ils créer un compte ?", a: "Non. Les clients réservent sans créer de compte. Nous demandons uniquement nom, email et téléphone. Les clients de retour sont reconnus par email et leurs informations sont pré-remplies." },
      ],
    },
    {
      id: "features",
      label: "Fonctionnalités",
      items: [
        { q: "Qu'est-ce que le concierge IA ?", a: "Le concierge IA est un assistant chat sur votre page guide clients. Il répond aux questions des clients sur votre propriété, recommandations locales, procédures de check-in — dans toutes les langues, 24h/24. Disponible sur les plans Pro et Business." },
        { q: "Comment fonctionnent les suggestions de réponse IA ?", a: "Quand vous recevez un message d'un client dans la messagerie, Bedly suggère une réponse par IA. Vous pouvez accepter, modifier ou ignorer la suggestion. Les messages sont aussi traduits automatiquement entre les langues." },
        { q: "Quelles langues Bedly supporte-t-il ?", a: "Le tableau de bord supporte l'anglais, l'italien, l'allemand et le français. Le concierge IA peut communiquer avec les clients automatiquement dans toutes les langues." },
        { q: "Comment fonctionne le calendrier ?", a: "Le calendrier affiche des vues hebdomadaires et mensuelles avec toutes vos chambres. Vous voyez les réservations en un coup d'oeil, cliquez pour les détails et gérez les check-ins/check-outs. La disponibilité se met à jour en temps réel." },
      ],
    },
    {
      id: "partners",
      label: "Programme Partenaire",
      items: [
        { q: "Combien puis-je gagner en tant que partenaire ?", a: "20% du plan mensuel du B&B référé, pendant 12 mois. Un seul parrainage Pro vous rapporte €141,60 sur un an. 10 parrainages peuvent rapporter plus de €1 700/an." },
        { q: "Quand suis-je payé ?", a: "Mensuellement, par virement bancaire, dès que votre solde atteint €50." },
        { q: "Y a-t-il une limite de parrainages ?", a: "Aucune limite. Plus vous parrainez, plus vous gagnez." },
        { q: "Comment suivre mes parrainages ?", a: "Vous recevez un rapport mensuel par email avec tous vos parrainages, leur statut et vos gains totaux." },
      ],
    },
    {
      id: "security",
      label: "Sécurité et Confidentialité",
      items: [
        { q: "Mes données sont-elles en sécurité ?", a: "Oui. Nous utilisons Supabase avec sécurité au niveau des lignes, Stripe pour les paiements conformes PCI, et toutes les données sont chiffrées en transit (TLS 1.3) et au repos. Nous sommes conformes au RGPD et à la nFADP suisse." },
        { q: "Où sont stockées mes données ?", a: "Vos données sont stockées dans l'UE (Francfort, Allemagne) sur l'infrastructure Supabase alimentée par AWS. Aucune donnée ne quitte l'UE." },
        { q: "Vendez-vous mes données ?", a: "Non. Nous ne vendons, partageons ni utilisons jamais vos données pour la publicité. Vos données vous appartiennent — vous pouvez les exporter ou les supprimer à tout moment." },
        { q: "Bedly supporte-t-il l'authentification à deux facteurs ?", a: "Oui. Vous pouvez activer MFA/2FA avec n'importe quelle application TOTP (Google Authenticator, Authy) depuis Paramètres → Compte." },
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
