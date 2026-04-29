"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FadeIn } from "@/components/marketing/FadeIn";
import React from "react";
import { Check, X, Minus, Shield, CreditCard, Server } from "lucide-react";
import { getCurrency, formatPrice, type Currency } from "@/lib/geo-pricing";

type Locale = "en" | "it" | "de" | "fr";

/* ─── TRANSLATIONS ─── */

const translations: Record<Locale, {
  badge: string;
  title: string;
  subtitle: string;
  monthly: string;
  annual: string;
  savePercent: string;
  perMonth: string;
  perYear: string;
  mostPopular: string;
  startFree: string;
  startTrial: string;
  plans: {
    free: { name: string; desc: string };
    pro: { name: string; desc: string };
    business: { name: string; desc: string };
  };
  features: {
    free: string[];
    pro: string[];
    business: string[];
  };
  limitations: { free: string; pro: null; business: null };
  comparison: {
    title: string;
    categories: {
      name: string;
      features: { name: string; free: string; pro: string; business: string; enterprise?: string }[];
    }[];
  };
  faqTitle: string;
  faq: { q: string; a: string }[];
  trust: { title: string; items: string[] };
  cta: { title: string; subtitle: string; cta: string };
}> = {
  en: {
    badge: "Pricing",
    title: "Simple pricing, no surprises",
    subtitle: "Start free, upgrade when you need more. No hidden fees, no booking commissions on paid plans.",
    monthly: "Monthly",
    annual: "Annual",
    savePercent: "Save 20%",
    perMonth: "/month",
    perYear: "/year",
    mostPopular: "Most popular",
    startFree: "Start free",
    startTrial: "Start 14-day free trial",
    plans: {
      free: { name: "Free", desc: "Perfect to try Bedly with up to 3 rooms" },
      pro: { name: "Pro", desc: "For B&Bs with up to 15 rooms" },
      business: { name: "Business", desc: "For boutique hotels up to 50 rooms" },
    },
    features: {
      free: ["3 rooms", "10 bookings/month", "2 extras", "Booking widget", "Dashboard & calendar", "Guest CRM", "Email confirmations", "Email verification (anti-fraud)", "iCal export"],
      pro: ["15 rooms", "Unlimited bookings", "Unlimited extras", "0% booking fee", "2 team members", "AI Manager (conversational dashboard)", "AI concierge for guests", "Verified guests (phone OTP + ID)", "Digital guest guide", "Custom branding", "Full analytics + CSV", "Task management", "iCal sync (2 channels)", "Smart reply suggestions", "AI property setup", "Auto-translation"],
      business: ["50 rooms", "5 team members", "Everything in Pro", "Multi-property", "White-label branding", "Unlimited iCal channels", "Priority support"],
    },
    limitations: { free: "5% booking fee", pro: null, business: null },
    comparison: {
      title: "Compare plans in detail",
      categories: [
        {
          name: "Rooms & Bookings",
          features: [
            { name: "Rooms", free: "3", pro: "15", business: "50", enterprise: "Unlimited" },
            { name: "Bookings per month", free: "10", pro: "Unlimited", business: "Unlimited" },
            { name: "Extras", free: "2", pro: "Unlimited", business: "Unlimited" },
            { name: "Booking fee", free: "5%", pro: "0%", business: "0%" },
          ],
        },
        {
          name: "Dashboard",
          features: [
            { name: "Calendar", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Guest CRM", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Task management", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Full analytics + CSV export", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Email confirmations", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Auto rental agreement", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "AI Features",
          features: [
            { name: "AI Manager (conversational dashboard)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "AI concierge (guest-facing)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Smart reply suggestions", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "AI property setup", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Auto-translation", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Trust & Verification",
          features: [
            { name: "Email verification (magic link)", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Phone verification (SMS OTP)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Pre-booking ID verification", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "AI ID check at check-in", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Verified guest badges (host view)", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Branding & Team",
          features: [
            { name: "Custom branding", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Team members", free: "1", pro: "2", business: "5" },
            { name: "Digital guest guide", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Channel Sync",
          features: [
            { name: "iCal export", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "iCal import", free: "\u2014", pro: "2 channels", business: "Unlimited" },
          ],
        },
        {
          name: "Advanced",
          features: [
            { name: "Properties", free: "1", pro: "Up to 2", business: "Unlimited" },
            { name: "White-label", free: "\u2014", pro: "\u2014", business: "\u2713" },
            { name: "Priority support", free: "\u2014", pro: "\u2014", business: "\u2713" },
          ],
        },
      ],
    },
    faqTitle: "Pricing FAQ",
    faq: [
      { q: "Can I switch plans anytime?", a: "Yes. Upgrade or downgrade from Settings \u2192 Account. Upgrades are immediate. Downgrades take effect at the end of your billing period." },
      { q: "What happens when I exceed my room limit?", a: "You won\u2019t be able to add more rooms. Existing rooms and bookings continue to work. Upgrade to add more." },
      { q: "Do you offer annual billing?", a: "Yes. Annual billing is the discounted rate shown by default \u2014 \u20ac49/month for Pro (\u20ac588/year) and \u20ac149/month for Business (\u20ac1,788/year). If you prefer monthly billing, Pro is \u20ac59/month and Business is \u20ac179/month." },
      { q: "What payment methods do you accept?", a: "Cards, Apple Pay, Google Pay, PayPal, SEPA, Klarna, iDEAL, Bancontact, Twint (CH) via Stripe — plus optional bank transfer (IBAN) and pay-on-arrival if the host enables them." },
      { q: "How do you protect hosts from fraud and no-shows?", a: "Email verification on every booking (free plan) plus phone OTP and pre-booking ID verification on Pro+. Hosts see verified-guest badges before accepting." },
      { q: "Is there a contract or commitment?", a: "No. All plans are month-to-month (or year-to-year with annual billing). Cancel anytime, no questions asked." },
      { q: "What\u2019s the difference between Pro and Business?", a: "Business adds multi-property support, 5 team members (vs 2), white-label branding, unlimited iCal channels, and priority support." },
    ],
    trust: {
      title: "Trusted by hosts across Europe",
      items: ["GDPR & nFADP compliant", "Powered by Stripe", "EU data centers"],
    },
    cta: { title: "Start free. Upgrade when you\u2019re ready.", subtitle: "Free forever for up to 3 rooms. No credit card required. Set up in 15 minutes.", cta: "Create your booking page" },
  },
  it: {
    badge: "Prezzi",
    title: "Prezzi semplici, senza sorprese",
    subtitle: "Inizia gratis, passa a un piano superiore quando ne hai bisogno. Nessun costo nascosto, nessuna commissione sui piani a pagamento.",
    monthly: "Mensile",
    annual: "Annuale",
    savePercent: "Risparmia 20%",
    perMonth: "/mese",
    perYear: "/anno",
    mostPopular: "Pi\u00f9 popolare",
    startFree: "Inizia gratis",
    startTrial: "Prova gratuita 14 giorni",
    plans: {
      free: { name: "Free", desc: "Perfetto per iniziare con 1 camera" },
      pro: { name: "Pro", desc: "Per B&B pronti a crescere" },
      business: { name: "Business", desc: "Per gestori multi-struttura" },
    },
    features: {
      free: ["3 camere", "10 prenotazioni/mese", "2 extra", "Widget prenotazione", "Dashboard e calendario", "CRM ospiti", "Conferme email", "Verifica email (anti-frode)", "Esportazione iCal"],
      pro: ["15 camere", "Prenotazioni illimitate", "Extra illimitati", "0% commissione", "2 membri del team", "Manager AI (dashboard conversazionale)", "Concierge AI per gli ospiti", "Ospiti verificati (OTP telefono + ID)", "Guida digitale ospiti", "Branding personalizzato", "Analisi complete + CSV", "Gestione attivit\u00e0", "Sincronizzazione iCal (2 canali)", "Risposte intelligenti", "Setup AI della struttura", "Traduzione automatica"],
      business: ["50 camere", "5 membri del team", "Tutto incluso in Pro", "Multi-struttura", "Branding white-label", "Canali iCal illimitati", "Supporto prioritario"],
    },
    limitations: { free: "5% commissione", pro: null, business: null },
    comparison: {
      title: "Confronta i piani nel dettaglio",
      categories: [
        {
          name: "Camere e Prenotazioni",
          features: [
            { name: "Camere", free: "3", pro: "15", business: "50" },
            { name: "Prenotazioni al mese", free: "10", pro: "Illimitate", business: "Illimitate" },
            { name: "Extra", free: "2", pro: "Illimitati", business: "Illimitati" },
            { name: "Commissione", free: "5%", pro: "0%", business: "0%" },
          ],
        },
        {
          name: "Dashboard",
          features: [
            { name: "Calendario", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "CRM ospiti", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Gestione attivit\u00e0", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Analisi complete + CSV", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Conferme email", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Contratto di locazione automatico", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Funzionalit\u00e0 AI",
          features: [
            { name: "Manager AI (dashboard conversazionale)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Concierge AI (per gli ospiti)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Risposte intelligenti", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Setup AI della struttura", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Traduzione automatica", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Fiducia e Verifica",
          features: [
            { name: "Verifica email (magic link)", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Verifica telefono (OTP SMS)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Verifica ID pre-prenotazione", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Verifica AI documento al check-in", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Badge ospiti verificati (host)", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Branding e Team",
          features: [
            { name: "Branding personalizzato", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Membri del team", free: "1", pro: "2", business: "5" },
            { name: "Guida digitale ospiti", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Sincronizzazione Canali",
          features: [
            { name: "Esportazione iCal", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Importazione iCal", free: "\u2014", pro: "2 canali", business: "Illimitati" },
          ],
        },
        {
          name: "Avanzate",
          features: [
            { name: "Strutture", free: "1", pro: "Fino a 2", business: "Illimitate" },
            { name: "White-label", free: "\u2014", pro: "\u2014", business: "\u2713" },
            { name: "Supporto prioritario", free: "\u2014", pro: "\u2014", business: "\u2713" },
          ],
        },
      ],
    },
    faqTitle: "Domande frequenti sui prezzi",
    faq: [
      { q: "Posso cambiare piano in qualsiasi momento?", a: "S\u00ec. Upgrade o downgrade da Impostazioni \u2192 Account. Gli upgrade sono immediati. I downgrade hanno effetto alla fine del periodo di fatturazione." },
      { q: "Cosa succede se supero il limite di camere?", a: "Non potrai aggiungere altre camere. Le camere e prenotazioni esistenti continuano a funzionare. Esegui l\u2019upgrade per aggiungerne altre." },
      { q: "Offrite fatturazione annuale?", a: "S\u00ec. La tariffa annuale \u00e8 quella mostrata di default e ti fa risparmiare \u2014 Pro \u20ac49/mese (\u20ac588/anno) e Business \u20ac149/mese (\u20ac1.788/anno). Se preferisci la fatturazione mensile, Pro \u00e8 \u20ac59/mese e Business \u00e8 \u20ac179/mese." },
      { q: "Quali metodi di pagamento accettate?", a: "Carte, Apple Pay, Google Pay, PayPal, SEPA, Klarna, iDEAL, Bancontact, Twint (CH) tramite Stripe — più bonifico (IBAN) e pagamento all'arrivo se l'host li abilita." },
      { q: "Come proteggete gli host da frodi e no-show?", a: "Verifica email su ogni prenotazione (anche Free) più OTP telefono e verifica ID pre-prenotazione sui piani Pro+. L'host vede i badge degli ospiti verificati prima di accettare." },
      { q: "C\u2019\u00e8 un contratto o un impegno?", a: "No. Tutti i piani sono mensili (o annuali con fatturazione annuale). Cancella in qualsiasi momento, senza domande." },
      { q: "Qual \u00e8 la differenza tra Pro e Business?", a: "Business aggiunge il supporto multi-struttura, 5 membri del team (contro 2), branding white-label, canali iCal illimitati e supporto prioritario." },
    ],
    trust: {
      title: "Scelto dagli host in tutta Europa",
      items: ["Conforme GDPR e nFADP", "Pagamenti con Stripe", "Data center EU"],
    },
    cta: { title: "Inizia gratis. Passa a un piano superiore quando vuoi.", subtitle: "Gratis per sempre per 1 camera. Nessuna carta di credito. Configurazione in 15 minuti.", cta: "Crea la tua pagina di prenotazione" },
  },
  de: {
    badge: "Preise",
    title: "Einfache Preise, keine \u00dcberraschungen",
    subtitle: "Starten Sie kostenlos, upgraden Sie bei Bedarf. Keine versteckten Geb\u00fchren, keine Buchungsprovisionen bei kostenpflichtigen Pl\u00e4nen.",
    monthly: "Monatlich",
    annual: "J\u00e4hrlich",
    savePercent: "20% sparen",
    perMonth: "/Monat",
    perYear: "/Jahr",
    mostPopular: "Beliebteste",
    startFree: "Kostenlos starten",
    startTrial: "14 Tage kostenlos testen",
    plans: {
      free: { name: "Free", desc: "Perfekt zum Starten mit 1 Zimmer" },
      pro: { name: "Pro", desc: "F\u00fcr wachsende Pensionen" },
      business: { name: "Business", desc: "F\u00fcr Multi-Objekt-Manager" },
    },
    features: {
      free: ["3 Zimmer", "10 Buchungen/Monat", "2 Extras", "Buchungs-Widget", "Dashboard & Kalender", "G\u00e4ste-CRM", "E-Mail-Best\u00e4tigungen", "E-Mail-Verifizierung (Betrugsschutz)", "iCal-Export"],
      pro: ["15 Zimmer", "Unbegrenzte Buchungen", "Unbegrenzte Extras", "0% Buchungsgeb\u00fchr", "2 Teammitglieder", "KI-Manager (Dashboard im Dialog)", "KI-Concierge f\u00fcr G\u00e4ste", "Verifizierte G\u00e4ste (Telefon-OTP + ID)", "Digitaler G\u00e4steguide", "Eigenes Branding", "Vollst\u00e4ndige Analysen + CSV", "Aufgabenverwaltung", "iCal-Sync (2 Kan\u00e4le)", "Intelligente Antwortvorschl\u00e4ge", "KI-Property-Setup", "Automatische \u00dcbersetzung"],
      business: ["50 Zimmer", "5 Teammitglieder", "Alles aus Pro", "Multi-Objekt", "White-Label-Branding", "Unbegrenzte iCal-Kan\u00e4le", "Priorit\u00e4ts-Support"],
    },
    limitations: { free: "5% Buchungsgeb\u00fchr", pro: null, business: null },
    comparison: {
      title: "Pl\u00e4ne im Detail vergleichen",
      categories: [
        {
          name: "Zimmer & Buchungen",
          features: [
            { name: "Zimmer", free: "3", pro: "15", business: "50" },
            { name: "Buchungen pro Monat", free: "10", pro: "Unbegrenzt", business: "Unbegrenzt" },
            { name: "Extras", free: "2", pro: "Unbegrenzt", business: "Unbegrenzt" },
            { name: "Buchungsgeb\u00fchr", free: "5%", pro: "0%", business: "0%" },
          ],
        },
        {
          name: "Dashboard",
          features: [
            { name: "Kalender", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "G\u00e4ste-CRM", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Aufgabenverwaltung", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Vollst\u00e4ndige Analysen + CSV", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "E-Mail-Best\u00e4tigungen", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Automatischer Mietvertrag", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "KI-Funktionen",
          features: [
            { name: "KI-Manager (Dashboard im Dialog)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "KI-Concierge (f\u00fcr G\u00e4ste)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Intelligente Antwortvorschl\u00e4ge", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "KI-Property-Setup", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Automatische \u00dcbersetzung", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Vertrauen & Verifizierung",
          features: [
            { name: "E-Mail-Verifizierung (Magic Link)", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Telefon-Verifizierung (SMS-OTP)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "ID-Verifizierung vor der Buchung", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "KI-Dokumentenpr\u00fcfung beim Check-in", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Verifizierte G\u00e4ste-Badges (Host-Ansicht)", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Branding & Team",
          features: [
            { name: "Eigenes Branding", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Teammitglieder", free: "1", pro: "2", business: "5" },
            { name: "Digitaler G\u00e4steguide", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Kanal-Synchronisierung",
          features: [
            { name: "iCal-Export", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "iCal-Import", free: "\u2014", pro: "2 Kan\u00e4le", business: "Unbegrenzt" },
          ],
        },
        {
          name: "Erweitert",
          features: [
            { name: "Objekte", free: "1", pro: "Bis zu 2", business: "Unbegrenzt" },
            { name: "White-Label", free: "\u2014", pro: "\u2014", business: "\u2713" },
            { name: "Priorit\u00e4ts-Support", free: "\u2014", pro: "\u2014", business: "\u2713" },
          ],
        },
      ],
    },
    faqTitle: "H\u00e4ufige Fragen zu den Preisen",
    faq: [
      { q: "Kann ich jederzeit den Plan wechseln?", a: "Ja. Upgrade oder Downgrade unter Einstellungen \u2192 Konto. Upgrades sind sofort wirksam. Downgrades gelten ab Ende des Abrechnungszeitraums." },
      { q: "Was passiert, wenn ich mein Zimmerlimit \u00fcberschreite?", a: "Sie k\u00f6nnen keine weiteren Zimmer hinzuf\u00fcgen. Bestehende Zimmer und Buchungen funktionieren weiterhin. F\u00fchren Sie ein Upgrade durch, um mehr hinzuzuf\u00fcgen." },
      { q: "Bieten Sie j\u00e4hrliche Abrechnung an?", a: "Ja. Der Jahrespreis ist standardm\u00e4\u00dfig der reduzierte Tarif \u2014 Pro \u20ac49/Monat (\u20ac588/Jahr) und Business \u20ac149/Monat (\u20ac1.788/Jahr). Bei monatlicher Abrechnung kostet Pro \u20ac59/Monat und Business \u20ac179/Monat." },
      { q: "Welche Zahlungsmethoden akzeptieren Sie?", a: "Karten, Apple Pay, Google Pay, PayPal, SEPA, Klarna, iDEAL, Bancontact, Twint (CH) \u00fcber Stripe \u2014 plus optional Bank\u00fcberweisung (IBAN) und Zahlung bei Ankunft, wenn der Gastgeber dies aktiviert." },
      { q: "Wie sch\u00fctzen Sie Gastgeber vor Betrug und No-Shows?", a: "E-Mail-Verifizierung bei jeder Buchung (auch Free) plus Telefon-OTP und ID-Verifizierung vor der Buchung bei Pro+. Gastgeber sehen Verifizierungs-Badges, bevor sie eine Buchung annehmen." },
      { q: "Gibt es einen Vertrag oder eine Verpflichtung?", a: "Nein. Alle Pl\u00e4ne sind monatlich (oder j\u00e4hrlich bei j\u00e4hrlicher Abrechnung). Jederzeit k\u00fcndbar, ohne Fragen." },
      { q: "Was ist der Unterschied zwischen Pro und Business?", a: "Business bietet zus\u00e4tzlich Multi-Objekt-Unterst\u00fctzung, 5 Teammitglieder (statt 2), White-Label-Branding, unbegrenzte iCal-Kan\u00e4le und Priorit\u00e4ts-Support." },
    ],
    trust: {
      title: "Vertraut von Gastgebern in ganz Europa",
      items: ["DSGVO- & nFADP-konform", "Zahlungen \u00fcber Stripe", "EU-Rechenzentren"],
    },
    cta: { title: "Starten Sie kostenlos. Upgraden Sie, wenn Sie bereit sind.", subtitle: "F\u00fcr immer kostenlos f\u00fcr 1 Zimmer. Keine Kreditkarte erforderlich. Einrichtung in 15 Minuten.", cta: "Buchungsseite erstellen" },
  },
  fr: {
    badge: "Tarifs",
    title: "Des tarifs simples, sans surprises",
    subtitle: "Commencez gratuitement, passez \u00e0 un plan sup\u00e9rieur quand vous en avez besoin. Aucun frais cach\u00e9, aucune commission sur les plans payants.",
    monthly: "Mensuel",
    annual: "Annuel",
    savePercent: "\u00c9conomisez 20%",
    perMonth: "/mois",
    perYear: "/an",
    mostPopular: "Le plus populaire",
    startFree: "Commencer gratuitement",
    startTrial: "Essai gratuit 14 jours",
    plans: {
      free: { name: "Free", desc: "Parfait pour commencer avec 1 chambre" },
      pro: { name: "Pro", desc: "Pour les B&B en croissance" },
      business: { name: "Business", desc: "Pour les multi-propri\u00e9t\u00e9s" },
    },
    features: {
      free: ["3 chambres", "10 r\u00e9servations/mois", "2 extras", "Widget de r\u00e9servation", "Tableau de bord et calendrier", "CRM clients", "Confirmations email", "V\u00e9rification email (anti-fraude)", "Export iCal"],
      pro: ["15 chambres", "R\u00e9servations illimit\u00e9es", "Extras illimit\u00e9s", "0% de commission", "2 membres d\u2019\u00e9quipe", "Manager IA (dashboard conversationnel)", "Concierge IA pour les h\u00f4tes", "Clients v\u00e9rifi\u00e9s (OTP t\u00e9l\u00e9phone + ID)", "Guide num\u00e9rique", "Image de marque personnalis\u00e9e", "Analyses compl\u00e8tes + CSV", "Gestion des t\u00e2ches", "Sync iCal (2 canaux)", "R\u00e9ponses intelligentes", "Configuration IA", "Traduction automatique"],
      business: ["50 chambres", "5 membres d\u2019\u00e9quipe", "Tout inclus dans Pro", "Multi-propri\u00e9t\u00e9", "White-label", "Canaux iCal illimit\u00e9s", "Support prioritaire"],
    },
    limitations: { free: "5% de commission", pro: null, business: null },
    comparison: {
      title: "Comparez les plans en d\u00e9tail",
      categories: [
        {
          name: "Chambres et R\u00e9servations",
          features: [
            { name: "Chambres", free: "3", pro: "15", business: "50" },
            { name: "R\u00e9servations par mois", free: "10", pro: "Illimit\u00e9es", business: "Illimit\u00e9es" },
            { name: "Extras", free: "2", pro: "Illimit\u00e9s", business: "Illimit\u00e9s" },
            { name: "Commission", free: "5%", pro: "0%", business: "0%" },
          ],
        },
        {
          name: "Tableau de bord",
          features: [
            { name: "Calendrier", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "CRM clients", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Gestion des t\u00e2ches", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Analyses compl\u00e8tes + CSV", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Confirmations email", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Contrat de location automatique", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Fonctionnalit\u00e9s IA",
          features: [
            { name: "Manager IA (dashboard conversationnel)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Concierge IA (c\u00f4t\u00e9 h\u00f4tes)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "R\u00e9ponses intelligentes", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Configuration IA", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Traduction automatique", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Confiance et V\u00e9rification",
          features: [
            { name: "V\u00e9rification email (magic link)", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "V\u00e9rification t\u00e9l\u00e9phone (OTP SMS)", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "V\u00e9rification ID pr\u00e9-r\u00e9servation", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "V\u00e9rification IA du document au check-in", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Badges clients v\u00e9rifi\u00e9s (vue h\u00f4te)", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Image de marque et \u00c9quipe",
          features: [
            { name: "Image de marque personnalis\u00e9e", free: "\u2014", pro: "\u2713", business: "\u2713" },
            { name: "Membres d\u2019\u00e9quipe", free: "1", pro: "2", business: "5" },
            { name: "Guide num\u00e9rique", free: "\u2014", pro: "\u2713", business: "\u2713" },
          ],
        },
        {
          name: "Synchronisation des canaux",
          features: [
            { name: "Export iCal", free: "\u2713", pro: "\u2713", business: "\u2713" },
            { name: "Import iCal", free: "\u2014", pro: "2 canaux", business: "Illimit\u00e9s" },
          ],
        },
        {
          name: "Avanc\u00e9",
          features: [
            { name: "Propri\u00e9t\u00e9s", free: "1", pro: "Jusqu'\u00e0 2", business: "Illimit\u00e9es" },
            { name: "White-label", free: "\u2014", pro: "\u2014", business: "\u2713" },
            { name: "Support prioritaire", free: "\u2014", pro: "\u2014", business: "\u2713" },
          ],
        },
      ],
    },
    faqTitle: "Questions fr\u00e9quentes sur les tarifs",
    faq: [
      { q: "Puis-je changer de plan \u00e0 tout moment ?", a: "Oui. Upgrade ou downgrade depuis Param\u00e8tres \u2192 Compte. Les upgrades sont imm\u00e9diats. Les downgrades prennent effet \u00e0 la fin de la p\u00e9riode de facturation." },
      { q: "Que se passe-t-il si je d\u00e9passe ma limite de chambres ?", a: "Vous ne pourrez pas ajouter de nouvelles chambres. Les chambres et r\u00e9servations existantes continuent de fonctionner. Passez \u00e0 un plan sup\u00e9rieur pour en ajouter." },
      { q: "Proposez-vous une facturation annuelle ?", a: "Oui. Le tarif annuel est le tarif r\u00e9duit affich\u00e9 par d\u00e9faut \u2014 Pro 49\u20ac/mois (588\u20ac/an) et Business 149\u20ac/mois (1 788\u20ac/an). Si vous pr\u00e9f\u00e9rez la facturation mensuelle, Pro est 59\u20ac/mois et Business est 179\u20ac/mois." },
      { q: "Quels moyens de paiement acceptez-vous ?", a: "Cartes, Apple Pay, Google Pay, PayPal, SEPA, Klarna, iDEAL, Bancontact, Twint (CH) via Stripe \u2014 plus virement (IBAN) et paiement \u00e0 l'arriv\u00e9e si l'h\u00f4te les active." },
      { q: "Comment prot\u00e9gez-vous les h\u00f4tes contre la fraude et les no-shows ?", a: "V\u00e9rification email sur chaque r\u00e9servation (m\u00eame Free) plus OTP t\u00e9l\u00e9phone et v\u00e9rification ID pr\u00e9-r\u00e9servation sur les plans Pro+. L'h\u00f4te voit les badges des clients v\u00e9rifi\u00e9s avant d'accepter." },
      { q: "Y a-t-il un contrat ou un engagement ?", a: "Non. Tous les plans sont mensuels (ou annuels avec facturation annuelle). Annulez \u00e0 tout moment, sans questions." },
      { q: "Quelle est la diff\u00e9rence entre Pro et Business ?", a: "Business ajoute le support multi-propri\u00e9t\u00e9, 5 membres d\u2019\u00e9quipe (contre 2), le branding white-label, des canaux iCal illimit\u00e9s et le support prioritaire." },
    ],
    trust: {
      title: "Approuv\u00e9 par les h\u00f4tes \u00e0 travers l\u2019Europe",
      items: ["Conforme RGPD et nFADP", "Paiements via Stripe", "Centres de donn\u00e9es UE"],
    },
    cta: { title: "Commencez gratuitement. Passez \u00e0 un plan sup\u00e9rieur quand vous \u00eates pr\u00eat.", subtitle: "Gratuit pour toujours pour 1 chambre. Aucune carte de cr\u00e9dit requise. Configuration en 15 minutes.", cta: "Cr\u00e9er votre page de r\u00e9servation" },
  },
};

/* ─── PLAN DATA ─── */

const PLANS: Array<{
  key: "free" | "pro" | "business";
  monthlyPrice: number;
  annualPrice: number;
  popular: boolean;
  href: string;
}> = [
  { key: "free", monthlyPrice: 0, annualPrice: 0, popular: false, href: "/signup" },
  { key: "pro", monthlyPrice: 59, annualPrice: 49, popular: true, href: "/signup?plan=pro" },
  { key: "business", monthlyPrice: 179, annualPrice: 149, popular: false, href: "/signup?plan=business" },
];

/* ─── COMPONENT ─── */

function ComparisonCell({ value, highlight }: { value: string; highlight?: boolean }) {
  if (value === "\u2713") return (
    <div className={cn("w-7 h-7 rounded-full flex items-center justify-center mx-auto", highlight ? "bg-primary/10" : "bg-muted")}>
      <Check size={14} className="text-primary" />
    </div>
  );
  if (value === "\u2014") return (
    <div className="w-7 h-7 rounded-full flex items-center justify-center mx-auto">
      <Minus size={14} className="text-muted-foreground/30" />
    </div>
  );
  return <span className={cn("text-sm font-medium", highlight ? "text-primary" : "text-foreground")}>{value}</span>;
}

export function PricingContent({ locale = "en" }: { locale?: Locale }) {
  const t = translations[locale];
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "annual">("monthly");
  const [currency] = useState<Currency>(() => getCurrency());

  return (
    <div className="min-h-screen bg-background">
      {/* JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: t.faq.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          }),
        }}
      />
      <MarketingNav locale={locale} />

      {/* ─── HEADER ─── */}
      <section className="bg-background">
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20 text-center">
          <FadeIn>
            <p className="text-sm font-semibold text-primary mb-3">{t.badge}</p>
            <h1 className="text-4xl lg:text-6xl font-extrabold text-foreground tracking-tight max-w-2xl mx-auto mb-4">
              {t.title}
            </h1>
            <p className="text-lg text-muted-foreground max-w-xl mx-auto mb-10">
              {t.subtitle}
            </p>

            {/* Billing toggle */}
            <ToggleGroup
              type="single"
              value={billingPeriod}
              onValueChange={(v) => { if (v) setBillingPeriod(v as "monthly" | "annual"); }}
              className="inline-flex items-center rounded-full border border-border bg-muted/50 p-1.5"
            >
              <ToggleGroupItem
                value="monthly"
                className={cn(
                  "px-6 py-2.5 rounded-full text-base font-semibold transition-all data-[state=off]:bg-transparent data-[state=off]:text-muted-foreground hover:bg-transparent hover:text-foreground",
                  "data-[state=on]:bg-foreground data-[state=on]:text-background data-[state=on]:shadow-sm"
                )}
              >
                {t.monthly}
              </ToggleGroupItem>
              <ToggleGroupItem
                value="annual"
                className={cn(
                  "px-6 py-2.5 rounded-full text-base font-semibold transition-all flex items-center gap-2 data-[state=off]:bg-transparent data-[state=off]:text-muted-foreground hover:bg-transparent hover:text-foreground",
                  "data-[state=on]:bg-primary/15 data-[state=on]:text-primary data-[state=on]:shadow-sm"
                )}
              >
                {t.annual}
                <span className="text-sm font-bold text-primary">{t.savePercent}</span>
              </ToggleGroupItem>
            </ToggleGroup>
          </FadeIn>
        </div>
      </section>

      {/* ─── PRICING CARDS (compact — no feature lists) ─── */}
      <section className="bg-background">
        <div className="mx-auto max-w-6xl px-6 pb-16 lg:pb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PLANS.map((plan) => {
              const price = billingPeriod === "annual" ? plan.annualPrice : plan.monthlyPrice;
              const billingParam = billingPeriod === "annual" && plan.monthlyPrice > 0 ? "&billing=annual" : "";
              const href = `${plan.href}${billingParam}`;
              const planT = t.plans[plan.key];

              return (
                <FadeIn key={plan.key}>
                  <a href={href}
                    className={cn(
                      "rounded-2xl bg-card border flex flex-col",
                      plan.popular ? "border-2 border-primary relative" : "border-border"
                    )}
                  >
                    {plan.popular && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <Badge variant="secondary">{t.mostPopular}</Badge>
                      </div>
                    )}
                    <div className="p-6 flex flex-col">
                      <h3 className="text-base font-bold text-foreground mb-1">
                        {planT.name}
                      </h3>
                      <p className="text-sm text-muted-foreground mb-5">{planT.desc}</p>

                      <div className="flex items-baseline gap-1 mb-1">
                        <span className="text-4xl font-extrabold text-foreground">
                          {formatPrice(price, currency)}
                        </span>
                        {plan.monthlyPrice > 0 && (
                          <span className="text-sm text-muted-foreground">{t.perMonth}</span>
                        )}
                      </div>
                      {billingPeriod === "annual" && plan.monthlyPrice > 0 && (
                        <p className="text-xs text-muted-foreground mb-4">
                          {formatPrice(plan.annualPrice * 12, currency)}{t.perYear}
                        </p>
                      )}
                      {(billingPeriod === "monthly" || plan.monthlyPrice === 0) && <div className="mb-4" />}

                      <Button className="w-full" variant={plan.popular ? "default" : "outline"} asChild>
                        <a href={href}>{plan.monthlyPrice === 0 ? t.startFree : t.startTrial}</a>
                      </Button>
                    </div>
                  </a>
                </FadeIn>
              );
            })}

            {/* Enterprise */}
            <FadeIn>
              <div className="rounded-2xl bg-card border border-border flex flex-col">
                <div className="p-6 flex flex-col">
                  <h3 className="text-base font-bold text-foreground mb-1">Enterprise</h3>
                  <p className="text-sm text-muted-foreground mb-5">
                    {locale === "it" ? "Per hotel di lusso e catene" :
                     locale === "de" ? "Für Luxushotels und Ketten" :
                     locale === "fr" ? "Pour hôtels de luxe et chaînes" :
                     "For luxury hotels and chains"}
                  </p>

                  <div className="flex items-baseline gap-1 mb-1">
                    <span className="text-4xl font-extrabold text-foreground">Custom</span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-4">
                    {locale === "it" ? "Prezzo personalizzato" :
                     locale === "de" ? "Individuelle Preisgestaltung" :
                     locale === "fr" ? "Tarification personnalisée" :
                     "Tailored to your needs"}
                  </p>

                  <Button className="w-full" variant="outline" asChild>
                    <a href="/partners">
                      {locale === "it" ? "Contattaci" :
                       locale === "de" ? "Kontakt aufnehmen" :
                       locale === "fr" ? "Nous contacter" :
                       "Contact us"}
                    </a>
                  </Button>
                </div>
              </div>
            </FadeIn>
          </div>

          {/* ─── COMPARISON TABLE (same section, no gap) ─── */}
          {/* Desktop */}
          <div className="mt-12">
          <div className="hidden md:block">
            <table className="w-full border-collapse">
              <thead className="sticky top-16 z-10">
                <tr>
                  <th className="text-left py-3 px-5 text-sm font-semibold text-foreground w-[28%] bg-background/90 backdrop-blur border-b border-border" />
                  <th className="py-3 px-3 text-center text-sm font-semibold text-foreground w-[18%] bg-background/90 backdrop-blur border-b border-border">Free</th>
                  <th className="py-3 px-3 text-center text-sm font-bold text-primary w-[18%] bg-primary/5 backdrop-blur border-b border-primary/20 border-x border-primary/10">Pro</th>
                  <th className="py-3 px-3 text-center text-sm font-semibold text-foreground w-[18%] bg-background/90 backdrop-blur border-b border-border">Business</th>
                  <th className="py-3 px-3 text-center text-sm font-semibold text-foreground w-[18%] bg-background/90 backdrop-blur border-b border-border">Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {t.comparison.categories.map((cat) => (
                  <React.Fragment key={cat.name}>
                    <tr>
                      <td colSpan={5} className="pt-6 pb-2 px-5 text-xs font-bold text-muted-foreground uppercase tracking-wider bg-muted/30">
                        {cat.name}
                      </td>
                    </tr>
                    {cat.features.map((feat, idx) => (
                      <tr key={feat.name} className={cn(idx % 2 === 0 ? "bg-card" : "bg-muted/20")}>
                        <td className="py-3.5 px-5 text-sm text-foreground">{feat.name}</td>
                        <td className="py-3.5 px-3 text-center"><ComparisonCell value={feat.free} /></td>
                        <td className="py-3.5 px-3 text-center border-x border-primary/10 bg-primary/[0.02]"><ComparisonCell value={feat.pro} highlight /></td>
                        <td className="py-3.5 px-3 text-center"><ComparisonCell value={feat.business} /></td>
                        <td className="py-3.5 px-3 text-center"><ComparisonCell value={feat.enterprise || "✓"} /></td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
          </div>

          {/* Mobile: horizontal scroll */}
          <div className="md:hidden overflow-x-auto -mx-6 px-6">
            <table className="w-full border-collapse min-w-[560px]">
              <thead>
                <tr className="bg-muted">
                  <th className="text-left py-3 px-3 text-xs font-semibold text-foreground w-[28%] border-b border-border" />
                  <th className="py-3 px-2 text-center text-xs font-semibold text-foreground w-[18%] border-b border-border">Free</th>
                  <th className="py-3 px-2 text-center text-xs font-bold text-primary w-[18%] bg-primary/10 border-b border-primary/20 border-x border-primary/10">Pro</th>
                  <th className="py-3 px-2 text-center text-xs font-semibold text-foreground w-[18%] border-b border-border">Business</th>
                  <th className="py-3 px-2 text-center text-xs font-semibold text-foreground w-[18%] border-b border-border">Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {t.comparison.categories.map((cat) => (
                  <React.Fragment key={`m-${cat.name}`}>
                    <tr>
                      <td colSpan={5} className="pt-5 pb-2 px-3 text-xs font-bold text-muted-foreground uppercase tracking-wider bg-muted/30">
                        {cat.name}
                      </td>
                    </tr>
                    {cat.features.map((feat, idx) => (
                      <tr key={feat.name} className={cn(idx % 2 === 0 ? "bg-card" : "bg-muted/20")}>
                        <td className="py-3 px-3 text-xs text-foreground">{feat.name}</td>
                        <td className="py-3 px-2 text-center"><ComparisonCell value={feat.free} /></td>
                        <td className="py-3 px-2 text-center border-x border-primary/10 bg-primary/[0.02]"><ComparisonCell value={feat.pro} highlight /></td>
                        <td className="py-3 px-2 text-center"><ComparisonCell value={feat.business} /></td>
                        <td className="py-3 px-2 text-center"><ComparisonCell value={feat.enterprise || "✓"} /></td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <MarketingFaq title={t.faqTitle} items={t.faq} dark />

      {/* ─── TRUST ─── */}
      <section className="bg-background">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <FadeIn>
            <h2 className="text-center text-lg font-semibold text-foreground mb-8">{t.trust.title}</h2>
            <div className="flex flex-wrap items-center justify-center gap-8">
              {[Shield, CreditCard, Server].map((Icon, i) => (
                <div key={i} className="flex items-center gap-2 text-muted-foreground">
                  <Icon size={20} />
                  <span className="text-sm font-medium">{t.trust.items[i]}</span>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.cta, href: "/signup" }}
      />

      <MarketingFooter locale={locale} />
    </div>
  );
}
