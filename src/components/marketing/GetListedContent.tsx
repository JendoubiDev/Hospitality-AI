"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { FeatureHero } from "@/components/ui/feature-hero";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { FeatureComparison } from "@/components/ui/feature-comparison";
import { FeatureGrid } from "@/components/ui/feature-grid";
import {
  Sparkles,
  Copy,
  Globe,
  ArrowRight,
  Check,
  Zap,
  CalendarSync,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getCurrency, formatPrice, type Currency } from "@/lib/geo-pricing";

type Locale = "en" | "it" | "de" | "fr";

/* ─── TRANSLATIONS ─── */
const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; secondary: string };
  calculator: { badge: string; title: string; revenue: string; commission: string; monthly: string; annual: string; perMonth: string; perYear: string; savings: string; cta: string };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  comparison: { badge: string; title: string; before: { title: string; items: string[] }; after: { title: string; items: string[] } };
  options: { badge: string; title: string; subtitle: string; diy: { title: string; desc: string; price: string; features: string[]; cta: string }; service: { title: string; desc: string; features: string[]; cta: string } };
  servicePricing: { title: string; plans: { plan: string; price: string; included: string }[] };
  features: { badge: string; title: string; items: { title: string; desc: string }[] };
  cta: { title: string; subtitle: string; cta: string; secondary: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "AI Listing Assistant",
      title: "From invisible to bookable on every platform",
      subtitle: "Your agency takes 45%. Bedly takes 2%. The AI does everything your agency does — listing creation, descriptions, pricing, translations — and you keep 89% of your revenue.",
      cta: "Start free",
      secondary: "See how much you save",
    },
    calculator: {
      badge: "Savings calculator",
      title: "How much does your agency really cost?",
      revenue: "Annual revenue",
      commission: "Agency commission",
      monthly: "You lose monthly",
      annual: "You lose per year",
      perMonth: "/month",
      perYear: "/year",
      savings: "You save per year",
      cta: "Keep your money — start free",
    },
    howItWorks: {
      badge: "How it works",
      title: "Live on Booking.com and Airbnb in 48 hours",
      steps: [
        { title: "Add your property", desc: "Enter your rooms, photos, and amenities in Bedly. Takes 15 minutes." },
        { title: "AI generates your listings", desc: "The AI writes SEO-optimized titles, descriptions, and pricing for each platform — in your language." },
        { title: "Copy, paste, publish", desc: "Follow the step-by-step guide. Copy each field into Booking.com or Airbnb. You're live." },
      ],
    },
    comparison: {
      badge: "Why switch",
      title: "Agency vs Bedly",
      before: {
        title: "With an agency",
        items: [
          "25-45% commission on every booking",
          "No control over your listing",
          "Slow response to guest messages",
          "No visibility into your own data",
          "Locked into long contracts",
          "Agency manages your OTA accounts",
        ],
      },
      after: {
        title: "With Bedly",
        items: [
          "€59-99/month flat — no commission",
          "You own your listings and accounts",
          "AI replies to guests 24/7 in any language",
          "Full dashboard with real-time analytics",
          "Cancel anytime, no lock-in",
          "You control everything from your phone",
        ],
      },
    },
    options: {
      badge: "Two ways to get listed",
      title: "Do it yourself, or let us handle it",
      subtitle: "Choose the option that works for you.",
      diy: {
        title: "Self-service",
        desc: "AI generates everything. You copy-paste into Booking.com and Airbnb.",
        price: "Included in Pro",
        features: [
          "AI-generated titles & descriptions",
          "Platform-specific formatting",
          "SEO keyword optimization",
          "Photo order recommendations",
          "Competitive pricing analysis",
          "Step-by-step publishing guide",
        ],
        cta: "Start with Pro",
      },
      service: {
        title: "Done for you",
        desc: "Our team creates and publishes your listings. You receive live listings in 48 hours.",
        features: [
          "Everything in self-service",
          "We create your OTA accounts",
          "Listings published on your behalf",
          "Photos optimized and uploaded",
          "iCal calendar sync configured",
          "Live in 48 hours, guaranteed",
        ],
        cta: "Order now",
      },
    },
    servicePricing: {
      title: "Done-for-you pricing",
      plans: [
        { plan: "Free plan", price: "€199", included: "1 platform" },
        { plan: "Pro plan", price: "€149", included: "2 platforms + iCal sync" },
        { plan: "Business plan", price: "Included", included: "All platforms + optimization" },
        { plan: "Enterprise", price: "Included", included: "White-glove setup + ongoing" },
      ],
    },
    features: {
      badge: "What Bedly does for you",
      title: "Everything you need to go live",
      items: [
        { title: "AI Listing Assistant", desc: "Generates SEO-optimized titles, descriptions, and pricing for Booking.com and Airbnb — in your language." },
        { title: "AI Concierge", desc: "Answers guest questions 24/7 in any language. Check-in info, local tips, house rules — automatically." },
        { title: "Calendar sync", desc: "iCal synchronization keeps all your platforms in sync. No double bookings, no manual updates." },
        { title: "Digital guest guide", desc: "Wi-Fi, house rules, check-in codes, local recommendations — all in one link sent to your guests." },
        { title: "Smart dashboard", desc: "Bookings, guests, calendar, tasks, inbox — everything you need to manage your property from your phone." },
        { title: "Task management", desc: "Cleaning checklists, maintenance tickets, team assignments — never miss a turnover again." },
      ],
    },
    cta: {
      title: "Stop paying 45%. Start keeping 89%.",
      subtitle: "Set up in 15 minutes. Free plan available. No credit card required.",
      cta: "Create your account",
      secondary: "Talk to us",
    },
    faq: [
      { q: "Do I need technical knowledge to publish a listing?", a: "No. The AI generates all the content and the step-by-step guide shows you exactly where to paste each field. If you can copy-paste, you can do it." },
      { q: "Which platforms does the AI support?", a: "Currently Booking.com and Airbnb. Google Business Profile support is coming soon." },
      { q: "What if I already have listings on Booking.com or Airbnb?", a: "The AI can generate optimized content to replace your existing descriptions. Better listings = more bookings." },
      { q: "What does the done-for-you service include?", a: "We create or optimize your OTA accounts, publish your listings with professional descriptions, upload photos in the right order, configure iCal sync, and hand you fully live listings within 48 hours." },
      { q: "Can I switch from my agency to Bedly?", a: "Yes. Most agency contracts have a notice period. During that time, set up Bedly so you're ready to go live the day your contract ends. We can help you plan the transition." },
      { q: "How does the AI know what to write?", a: "It uses your property data already in Bedly — rooms, photos, amenities, description, location — and generates platform-specific content optimized for each OTA's algorithm." },
      { q: "Is the done-for-you service really included in Business?", a: "Yes. Business plan customers get listing creation on all platforms at no extra cost. It's one of the key benefits of the plan." },
    ],
  },
  it: {
    hero: {
      badge: "AI Listing Assistant",
      title: "Da invisibile a prenotabile su ogni piattaforma",
      subtitle: "La tua agenzia prende il 45%. Bedly prende il 2%. L'AI fa tutto quello che fa la tua agenzia — creazione inserzioni, descrizioni, prezzi, traduzioni — e tu tieni l'89% del fatturato.",
      cta: "Inizia gratis",
      secondary: "Calcola quanto risparmi",
    },
    calculator: {
      badge: "Calcolatore risparmio",
      title: "Quanto ti costa davvero la tua agenzia?",
      revenue: "Fatturato annuale",
      commission: "Commissione agenzia",
      monthly: "Perdi al mese",
      annual: "Perdi all'anno",
      perMonth: "/mese",
      perYear: "/anno",
      savings: "Risparmi all'anno",
      cta: "Tieni i tuoi soldi — inizia gratis",
    },
    howItWorks: {
      badge: "Come funziona",
      title: "Online su Booking.com e Airbnb in 48 ore",
      steps: [
        { title: "Aggiungi la tua struttura", desc: "Inserisci camere, foto e servizi in Bedly. Ci vogliono 15 minuti." },
        { title: "L'AI genera le inserzioni", desc: "L'AI scrive titoli SEO, descrizioni e prezzi per ogni piattaforma — nella tua lingua." },
        { title: "Copia, incolla, pubblica", desc: "Segui la guida passo passo. Copia ogni campo su Booking.com o Airbnb. Sei online." },
      ],
    },
    comparison: {
      badge: "Perché cambiare",
      title: "Agenzia vs Bedly",
      before: {
        title: "Con un'agenzia",
        items: [
          "25-45% di commissione su ogni prenotazione",
          "Nessun controllo sulle tue inserzioni",
          "Risposte lente ai messaggi degli ospiti",
          "Nessuna visibilità sui tuoi dati",
          "Vincolato a contratti lunghi",
          "L'agenzia gestisce i tuoi account OTA",
        ],
      },
      after: {
        title: "Con Bedly",
        items: [
          "€59-99/mese fissi — zero commissioni",
          "Sei proprietario delle tue inserzioni e account",
          "L'AI risponde agli ospiti 24/7 in qualsiasi lingua",
          "Dashboard completa con analytics in tempo reale",
          "Cancella quando vuoi, senza vincoli",
          "Controlli tutto dal tuo telefono",
        ],
      },
    },
    options: {
      badge: "Due modi per pubblicare",
      title: "Fai da te, oppure ci pensiamo noi",
      subtitle: "Scegli l'opzione che fa per te.",
      diy: {
        title: "Self-service",
        desc: "L'AI genera tutto. Tu copi e incolli su Booking.com e Airbnb.",
        price: "Incluso nel Pro",
        features: [
          "Titoli e descrizioni generati dall'AI",
          "Formattazione specifica per piattaforma",
          "Ottimizzazione keyword SEO",
          "Ordine foto consigliato",
          "Analisi prezzi competitivi",
          "Guida alla pubblicazione passo passo",
        ],
        cta: "Inizia con Pro",
      },
      service: {
        title: "Lo facciamo noi",
        desc: "Il nostro team crea e pubblica le tue inserzioni. Ricevi inserzioni live in 48 ore.",
        features: [
          "Tutto quello del self-service",
          "Creiamo i tuoi account OTA",
          "Inserzioni pubblicate per tuo conto",
          "Foto ottimizzate e caricate",
          "Sincronizzazione calendario iCal",
          "Online in 48 ore, garantito",
        ],
        cta: "Ordina ora",
      },
    },
    servicePricing: {
      title: "Prezzi del servizio",
      plans: [
        { plan: "Piano Free", price: "€199", included: "1 piattaforma" },
        { plan: "Piano Pro", price: "€149", included: "2 piattaforme + iCal" },
        { plan: "Piano Business", price: "Incluso", included: "Tutte le piattaforme + ottimizzazione" },
        { plan: "Enterprise", price: "Incluso", included: "Setup dedicato + ottimizzazione continua" },
      ],
    },
    features: {
      badge: "Cosa fa Bedly per te",
      title: "Tutto quello che ti serve per andare online",
      items: [
        { title: "AI Listing Assistant", desc: "Genera titoli SEO, descrizioni e prezzi per Booking.com e Airbnb — nella tua lingua." },
        { title: "AI Concierge", desc: "Risponde alle domande degli ospiti 24/7 in qualsiasi lingua. Info check-in, consigli locali, regole — automaticamente." },
        { title: "Sincronizzazione calendario", desc: "La sincronizzazione iCal tiene tutte le piattaforme allineate. Nessuna doppia prenotazione." },
        { title: "Guida digitale ospiti", desc: "Wi-Fi, regole della casa, codici check-in, consigli locali — tutto in un link inviato ai tuoi ospiti." },
        { title: "Dashboard smart", desc: "Prenotazioni, ospiti, calendario, attività, messaggi — tutto quello che serve per gestire la tua struttura dal telefono." },
        { title: "Gestione attività", desc: "Checklist pulizie, ticket manutenzione, assegnazioni team — non perdere mai più un turnover." },
      ],
    },
    cta: {
      title: "Smetti di pagare il 45%. Inizia a tenere l'89%.",
      subtitle: "Configurazione in 15 minuti. Piano gratuito disponibile. Nessuna carta di credito richiesta.",
      cta: "Crea il tuo account",
      secondary: "Parliamone",
    },
    faq: [
      { q: "Servono competenze tecniche per pubblicare un'inserzione?", a: "No. L'AI genera tutti i contenuti e la guida passo passo ti mostra esattamente dove incollare ogni campo. Se sai copiare e incollare, puoi farlo." },
      { q: "Quali piattaforme supporta l'AI?", a: "Attualmente Booking.com e Airbnb. Il supporto per Google Business Profile arriverà presto." },
      { q: "E se ho già inserzioni su Booking.com o Airbnb?", a: "L'AI può generare contenuti ottimizzati per sostituire le tue descrizioni esistenti. Inserzioni migliori = più prenotazioni." },
      { q: "Cosa include il servizio 'Lo facciamo noi'?", a: "Creiamo o ottimizziamo i tuoi account OTA, pubblichiamo le inserzioni con descrizioni professionali, carichiamo le foto nell'ordine giusto, configuriamo la sincronizzazione iCal, e ti consegniamo inserzioni live entro 48 ore." },
      { q: "Posso passare dalla mia agenzia a Bedly?", a: "Sì. La maggior parte dei contratti di agenzia ha un periodo di preavviso. Nel frattempo, configura Bedly così sei pronto quando il contratto scade. Possiamo aiutarti a pianificare la transizione." },
      { q: "Come fa l'AI a sapere cosa scrivere?", a: "Usa i dati della tua struttura già presenti in Bedly — camere, foto, servizi, descrizione, posizione — e genera contenuti specifici per ogni piattaforma ottimizzati per l'algoritmo di ogni OTA." },
      { q: "Il servizio è davvero incluso nel Business?", a: "Sì. I clienti Business ottengono la creazione delle inserzioni su tutte le piattaforme senza costi aggiuntivi. È uno dei vantaggi principali del piano." },
    ],
  },
  de: {
    hero: {
      badge: "KI-Inserats-Assistent",
      title: "Von unsichtbar zu buchbar auf jeder Plattform",
      subtitle: "Ihre Agentur nimmt 45%. Bedly nimmt 2%. Die KI macht alles, was Ihre Agentur macht — Inserate erstellen, Beschreibungen, Preise, Übersetzungen — und Sie behalten 89% Ihres Umsatzes.",
      cta: "Kostenlos starten",
      secondary: "Berechnen Sie Ihre Ersparnis",
    },
    calculator: {
      badge: "Ersparnis-Rechner",
      title: "Was kostet Ihre Agentur wirklich?",
      revenue: "Jahresumsatz",
      commission: "Agentur-Provision",
      monthly: "Sie verlieren monatlich",
      annual: "Sie verlieren jährlich",
      perMonth: "/Monat",
      perYear: "/Jahr",
      savings: "Sie sparen pro Jahr",
      cta: "Behalten Sie Ihr Geld — kostenlos starten",
    },
    howItWorks: {
      badge: "So funktioniert's",
      title: "In 48 Stunden auf Booking.com und Airbnb",
      steps: [
        { title: "Unterkunft hinzufügen", desc: "Geben Sie Zimmer, Fotos und Ausstattung in Bedly ein. Dauert 15 Minuten." },
        { title: "KI erstellt Ihre Inserate", desc: "Die KI schreibt SEO-optimierte Titel, Beschreibungen und Preise für jede Plattform — in Ihrer Sprache." },
        { title: "Kopieren, einfügen, veröffentlichen", desc: "Folgen Sie der Schritt-für-Schritt-Anleitung. Kopieren Sie jedes Feld in Booking.com oder Airbnb." },
      ],
    },
    comparison: {
      badge: "Warum wechseln",
      title: "Agentur vs Bedly",
      before: {
        title: "Mit einer Agentur",
        items: [
          "25-45% Provision auf jede Buchung",
          "Keine Kontrolle über Ihre Inserate",
          "Langsame Antworten auf Gästenachrichten",
          "Kein Einblick in Ihre eigenen Daten",
          "An lange Verträge gebunden",
          "Agentur verwaltet Ihre OTA-Konten",
        ],
      },
      after: {
        title: "Mit Bedly",
        items: [
          "€59-99/Monat pauschal — keine Provision",
          "Sie besitzen Ihre Inserate und Konten",
          "KI antwortet Gästen 24/7 in jeder Sprache",
          "Volles Dashboard mit Echtzeit-Analytik",
          "Jederzeit kündbar, keine Bindung",
          "Alles vom Handy aus steuern",
        ],
      },
    },
    options: {
      badge: "Zwei Wege zur Veröffentlichung",
      title: "Selbst machen, oder wir übernehmen das",
      subtitle: "Wählen Sie die Option, die zu Ihnen passt.",
      diy: {
        title: "Self-Service",
        desc: "KI generiert alles. Sie kopieren und fügen in Booking.com und Airbnb ein.",
        price: "Im Pro-Plan enthalten",
        features: [
          "KI-generierte Titel & Beschreibungen",
          "Plattformspezifische Formatierung",
          "SEO-Keyword-Optimierung",
          "Empfohlene Fotoreihenfolge",
          "Wettbewerbsfähige Preisanalyse",
          "Schritt-für-Schritt-Veröffentlichungsanleitung",
        ],
        cta: "Mit Pro starten",
      },
      service: {
        title: "Wir machen das für Sie",
        desc: "Unser Team erstellt und veröffentlicht Ihre Inserate. Sie erhalten live Inserate in 48 Stunden.",
        features: [
          "Alles aus Self-Service",
          "Wir erstellen Ihre OTA-Konten",
          "Inserate in Ihrem Namen veröffentlicht",
          "Fotos optimiert und hochgeladen",
          "iCal-Kalendersynchronisierung konfiguriert",
          "In 48 Stunden online, garantiert",
        ],
        cta: "Jetzt bestellen",
      },
    },
    servicePricing: {
      title: "Done-for-you Preise",
      plans: [
        { plan: "Free-Plan", price: "€199", included: "1 Plattform" },
        { plan: "Pro-Plan", price: "€149", included: "2 Plattformen + iCal" },
        { plan: "Business-Plan", price: "Inklusive", included: "Alle Plattformen + Optimierung" },
        { plan: "Enterprise", price: "Inklusive", included: "Dediziertes Setup + laufende Optimierung" },
      ],
    },
    features: {
      badge: "Was Bedly für Sie tut",
      title: "Alles, was Sie brauchen, um online zu gehen",
      items: [
        { title: "KI-Inserats-Assistent", desc: "Generiert SEO-optimierte Titel, Beschreibungen und Preise für Booking.com und Airbnb — in Ihrer Sprache." },
        { title: "KI-Concierge", desc: "Beantwortet Gästefragen rund um die Uhr in jeder Sprache. Check-in-Info, lokale Tipps, Hausregeln — automatisch." },
        { title: "Kalender-Sync", desc: "iCal-Synchronisierung hält alle Plattformen synchron. Keine Doppelbuchungen, keine manuellen Updates." },
        { title: "Digitaler Gästeguide", desc: "WLAN, Hausregeln, Check-in-Codes, lokale Empfehlungen — alles in einem Link für Ihre Gäste." },
        { title: "Smart Dashboard", desc: "Buchungen, Gäste, Kalender, Aufgaben, Nachrichten — alles vom Handy aus verwalten." },
        { title: "Aufgabenverwaltung", desc: "Reinigungs-Checklisten, Wartungstickets, Teamzuweisungen — verpassen Sie nie wieder einen Turnover." },
      ],
    },
    cta: {
      title: "Hören Sie auf, 45% zu zahlen. Behalten Sie 89%.",
      subtitle: "Einrichtung in 15 Minuten. Kostenloser Plan verfügbar. Keine Kreditkarte nötig.",
      cta: "Konto erstellen",
      secondary: "Sprechen Sie mit uns",
    },
    faq: [
      { q: "Brauche ich technische Kenntnisse?", a: "Nein. Die KI generiert alle Inhalte und die Schritt-für-Schritt-Anleitung zeigt genau, wohin jedes Feld kopiert wird. Wenn Sie kopieren und einfügen können, schaffen Sie das." },
      { q: "Welche Plattformen unterstützt die KI?", a: "Aktuell Booking.com und Airbnb. Google Business Profile kommt bald." },
      { q: "Was ist, wenn ich schon Inserate habe?", a: "Die KI kann optimierte Inhalte generieren, um Ihre bestehenden Beschreibungen zu ersetzen. Bessere Inserate = mehr Buchungen." },
      { q: "Was beinhaltet der Done-for-you-Service?", a: "Wir erstellen oder optimieren Ihre OTA-Konten, veröffentlichen Inserate mit professionellen Beschreibungen, laden Fotos hoch, konfigurieren iCal-Sync und liefern live Inserate in 48 Stunden." },
      { q: "Kann ich von meiner Agentur zu Bedly wechseln?", a: "Ja. Die meisten Agenturverträge haben eine Kündigungsfrist. Richten Sie Bedly in dieser Zeit ein, damit Sie bereit sind." },
      { q: "Ist der Service wirklich im Business enthalten?", a: "Ja. Business-Kunden erhalten die Inseratserstellung auf allen Plattformen ohne Aufpreis." },
    ],
  },
  fr: {
    hero: {
      badge: "Assistant IA d'annonces",
      title: "D'invisible à réservable sur chaque plateforme",
      subtitle: "Votre agence prend 45%. Bedly prend 2%. L'IA fait tout ce que fait votre agence — création d'annonces, descriptions, prix, traductions — et vous gardez 89% de vos revenus.",
      cta: "Commencer gratuitement",
      secondary: "Calculez vos économies",
    },
    calculator: {
      badge: "Calculateur d'économies",
      title: "Combien vous coûte vraiment votre agence ?",
      revenue: "Revenu annuel",
      commission: "Commission agence",
      monthly: "Vous perdez par mois",
      annual: "Vous perdez par an",
      perMonth: "/mois",
      perYear: "/an",
      savings: "Vous économisez par an",
      cta: "Gardez votre argent — commencez gratuitement",
    },
    howItWorks: {
      badge: "Comment ça marche",
      title: "En ligne sur Booking.com et Airbnb en 48 heures",
      steps: [
        { title: "Ajoutez votre propriété", desc: "Entrez vos chambres, photos et équipements dans Bedly. 15 minutes suffisent." },
        { title: "L'IA génère vos annonces", desc: "L'IA rédige des titres SEO, descriptions et prix pour chaque plateforme — dans votre langue." },
        { title: "Copiez, collez, publiez", desc: "Suivez le guide étape par étape. Copiez chaque champ dans Booking.com ou Airbnb. Vous êtes en ligne." },
      ],
    },
    comparison: {
      badge: "Pourquoi changer",
      title: "Agence vs Bedly",
      before: {
        title: "Avec une agence",
        items: [
          "25-45% de commission sur chaque réservation",
          "Aucun contrôle sur vos annonces",
          "Réponses lentes aux messages des clients",
          "Aucune visibilité sur vos données",
          "Engagé dans de longs contrats",
          "L'agence gère vos comptes OTA",
        ],
      },
      after: {
        title: "Avec Bedly",
        items: [
          "€59-99/mois forfaitaire — zéro commission",
          "Vous êtes propriétaire de vos annonces et comptes",
          "L'IA répond aux clients 24/7 dans toutes les langues",
          "Tableau de bord complet avec analytics en temps réel",
          "Annulez quand vous voulez, sans engagement",
          "Gérez tout depuis votre téléphone",
        ],
      },
    },
    options: {
      badge: "Deux façons de publier",
      title: "Faites-le vous-même, ou on s'en charge",
      subtitle: "Choisissez l'option qui vous convient.",
      diy: {
        title: "Self-service",
        desc: "L'IA génère tout. Vous copiez-collez dans Booking.com et Airbnb.",
        price: "Inclus dans Pro",
        features: [
          "Titres et descriptions générés par l'IA",
          "Formatage spécifique par plateforme",
          "Optimisation des mots-clés SEO",
          "Ordre des photos recommandé",
          "Analyse des prix compétitifs",
          "Guide de publication étape par étape",
        ],
        cta: "Commencer avec Pro",
      },
      service: {
        title: "On s'en occupe",
        desc: "Notre équipe crée et publie vos annonces. Vous recevez des annonces en ligne en 48 heures.",
        features: [
          "Tout le self-service inclus",
          "Nous créons vos comptes OTA",
          "Annonces publiées en votre nom",
          "Photos optimisées et téléchargées",
          "Synchronisation calendrier iCal",
          "En ligne en 48 heures, garanti",
        ],
        cta: "Commander maintenant",
      },
    },
    servicePricing: {
      title: "Tarifs du service",
      plans: [
        { plan: "Plan Free", price: "€199", included: "1 plateforme" },
        { plan: "Plan Pro", price: "€149", included: "2 plateformes + iCal" },
        { plan: "Plan Business", price: "Inclus", included: "Toutes les plateformes + optimisation" },
        { plan: "Enterprise", price: "Inclus", included: "Setup dédié + optimisation continue" },
      ],
    },
    features: {
      badge: "Ce que Bedly fait pour vous",
      title: "Tout ce qu'il vous faut pour être en ligne",
      items: [
        { title: "Assistant IA d'annonces", desc: "Génère des titres SEO, descriptions et prix pour Booking.com et Airbnb — dans votre langue." },
        { title: "Concierge IA", desc: "Répond aux questions des clients 24/7 dans toutes les langues. Infos check-in, conseils locaux, règlement — automatiquement." },
        { title: "Sync calendrier", desc: "La synchronisation iCal garde toutes vos plateformes alignées. Aucune double réservation." },
        { title: "Guide digital clients", desc: "Wi-Fi, règlement, codes check-in, recommandations locales — tout dans un lien envoyé à vos clients." },
        { title: "Tableau de bord smart", desc: "Réservations, clients, calendrier, tâches, messagerie — gérez tout depuis votre téléphone." },
        { title: "Gestion des tâches", desc: "Checklists ménage, tickets maintenance, affectations équipe — ne ratez plus jamais un turnover." },
      ],
    },
    cta: {
      title: "Arrêtez de payer 45%. Gardez 89%.",
      subtitle: "Configuration en 15 minutes. Plan gratuit disponible. Aucune carte de crédit requise.",
      cta: "Créer votre compte",
      secondary: "Parlons-en",
    },
    faq: [
      { q: "Faut-il des compétences techniques ?", a: "Non. L'IA génère tout le contenu et le guide étape par étape vous montre exactement où coller chaque champ." },
      { q: "Quelles plateformes sont supportées ?", a: "Actuellement Booking.com et Airbnb. Google Business Profile arrive bientôt." },
      { q: "Et si j'ai déjà des annonces ?", a: "L'IA peut générer du contenu optimisé pour remplacer vos descriptions existantes. Meilleures annonces = plus de réservations." },
      { q: "Que comprend le service 'On s'en occupe' ?", a: "Nous créons ou optimisons vos comptes OTA, publions les annonces, téléchargeons les photos, configurons la sync iCal, et vous livrons des annonces en ligne en 48 heures." },
      { q: "Puis-je quitter mon agence pour Bedly ?", a: "Oui. La plupart des contrats d'agence ont un préavis. Configurez Bedly pendant ce temps pour être prêt." },
      { q: "Le service est-il vraiment inclus dans Business ?", a: "Oui. Les clients Business bénéficient de la création d'annonces sur toutes les plateformes sans frais supplémentaires." },
    ],
  },
};

/* ─── ICONS MAP ─── */
const STEP_ICONS: React.ReactNode[] = [
  <Globe key="g" size={24} className="text-primary" />,
  <Sparkles key="s" size={24} className="text-primary" />,
  <Copy key="c" size={24} className="text-primary" />,
];

/* ─── SAVINGS CALCULATOR ─── */
function SavingsCalculator({ t: calc, currency }: { t: typeof translations.en.calculator; currency: Currency }) {
  const [revenue, setRevenue] = useState(30000);
  const [commission, setCommission] = useState(35);
  const [selectedPlan, setSelectedPlan] = useState<"pro" | "business">("business");

  const annualLoss = Math.round(revenue * (commission / 100));
  const bedlyCost = selectedPlan === "pro" ? 59 * 12 : 99 * 12;
  const savings = annualLoss - bedlyCost;

  return (
    <section id="calculator" className="bg-muted/50 scroll-mt-20">
      <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Left: text */}
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary mb-3">{calc.badge}</span>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-6">
              {calc.title}
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed">
              {calc.annual}: <span className="font-bold text-destructive">{formatPrice(annualLoss, currency)}</span>
            </p>
          </div>

          {/* Right: calculator card */}
          <Card>
            <CardContent className="p-6 space-y-6">
              {/* Sliders */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{calc.revenue}</span>
                  <span className="text-lg font-bold text-foreground">{formatPrice(revenue, currency)}</span>
                </div>
                <Slider
                  value={[revenue]}
                  onValueChange={(v) => setRevenue(v[0])}
                  min={10000}
                  max={200000}
                  step={5000}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{calc.commission}</span>
                  <span className="text-lg font-bold text-foreground">{commission}%</span>
                </div>
                <Slider
                  value={[commission]}
                  onValueChange={(v) => setCommission(v[0])}
                  min={10}
                  max={50}
                  step={5}
                />
              </div>

              <Separator />

              {/* Plan toggle */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPlan("pro")}
                  className={cn(
                    "flex-1 rounded-lg py-2 text-sm font-medium transition-colors",
                    selectedPlan === "pro"
                      ? "bg-foreground text-background"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  Pro · {formatPrice(59, currency)}{calc.perMonth}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPlan("business")}
                  className={cn(
                    "flex-1 rounded-lg py-2 text-sm font-medium transition-colors",
                    selectedPlan === "business"
                      ? "bg-foreground text-background"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  Business · {formatPrice(99, currency)}{calc.perMonth}
                </button>
              </div>

              {/* Result */}
              <div className="text-center space-y-1">
                <p className="text-4xl font-extrabold text-primary">{formatPrice(savings > 0 ? savings : 0, currency)}</p>
                <p className="text-sm text-muted-foreground">{calc.savings}</p>
              </div>

              <Button className="w-full" asChild>
                <a href="/signup">{calc.cta}</a>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

/* ─── TWO OPTIONS SECTION ─── */
function OptionsSection({ t: opts, currency }: { t: typeof translations.en.options & { servicePricing: typeof translations.en.servicePricing }; currency: Currency }) {
  return (
    <section>
      <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <p className="text-sm font-semibold text-primary mb-3">{opts.badge}</p>
        <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-3 max-w-lg">
          {opts.title}
        </h2>
        <p className="text-base text-muted-foreground mb-12">{opts.subtitle}</p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* DIY */}
          <Card>
            <CardContent className="p-8 flex flex-col h-full">
              <Badge variant="secondary" className="self-start mb-4">{opts.diy.price}</Badge>
              <h3 className="text-xl font-bold mb-2">{opts.diy.title}</h3>
              <p className="text-sm text-muted-foreground mb-6">{opts.diy.desc}</p>
              <ul className="space-y-3 flex-1">
                {opts.diy.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm">
                    <Check size={16} className="text-primary shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button variant="outline" className="w-full mt-8" asChild>
                <a href="/signup?plan=pro">{opts.diy.cta}</a>
              </Button>
            </CardContent>
          </Card>

          {/* Done for you */}
          <Card className="border-primary relative">
            <CardContent className="p-8 flex flex-col h-full">
              <Badge variant="secondary" className="self-start mb-4">
                <Zap size={12} className="mr-1" />
                48h
              </Badge>
              <h3 className="text-xl font-bold mb-2">{opts.service.title}</h3>
              <p className="text-sm text-muted-foreground mb-6">{opts.service.desc}</p>
              <ul className="space-y-3 flex-1">
                {opts.service.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm">
                    <Check size={16} className="text-primary shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button className="w-full mt-8" asChild>
                <a href="mailto:hello@bedly.io?subject=Done-for-you%20listing%20service">{opts.service.cta}</a>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Service pricing table */}
        <div className="mt-12">
          <h3 className="text-lg font-bold mb-4">{opts.servicePricing.title}</h3>
          <Table>
            <TableBody>
              {opts.servicePricing.plans.map((row, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{row.plan}</TableCell>
                  <TableCell className="font-bold text-primary">{row.price}</TableCell>
                  <TableCell className="text-muted-foreground">{row.included}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </section>
  );
}

/* ─── FEATURE ICONS ─── */
const FEATURE_ICONS: React.ReactNode[] = [
  <Sparkles key="listing" size={20} className="text-primary" />,
  <MessageCircle key="concierge" size={20} className="text-primary" />,
  <CalendarSync key="calendar" size={20} className="text-primary" />,
  <Globe key="guide" size={20} className="text-primary" />,
  <Check key="dashboard" size={20} className="text-primary" />,
  <ShieldCheck key="tasks" size={20} className="text-primary" />,
];

/* ─── MAIN COMPONENT ─── */
export function GetListedContent({ locale }: { locale: Locale }) {
  const t = translations[locale];
  const [currency] = useState<Currency>(() => getCurrency());

  return (
    <>
      <MarketingNav locale={locale} />
      <main className="min-h-screen bg-background">
        {/* Hero */}
        <FeatureHero
          badge={t.hero.badge}
          title={t.hero.title}
          subtitle={t.hero.subtitle}
          image="/images/host-managing.jpg"
          imageAlt="Property owner managing listings on phone"
        >
          <Button size="lg" asChild>
            <a href="/signup">{t.hero.cta}</a>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <a href="#calculator">{t.hero.secondary} <ArrowRight size={16} /></a>
          </Button>
        </FeatureHero>

        {/* Calculator */}
        <SavingsCalculator t={t.calculator} currency={currency} />

        {/* How it works */}
        <FeatureSteps
          badge={t.howItWorks.badge}
          title={t.howItWorks.title}
          steps={t.howItWorks.steps.map((s, i) => ({
            icon: STEP_ICONS[i],
            title: s.title,
            desc: s.desc,
          }))}
        />

        {/* Comparison: Agency vs Bedly */}
        <FeatureComparison
          badge={t.comparison.badge}
          title={t.comparison.title}
          before={t.comparison.before}
          after={t.comparison.after}
          className="bg-muted/50"
        />

        {/* Two options */}
        <OptionsSection
          t={{ ...t.options, servicePricing: t.servicePricing }}
          currency={currency}
        />

        {/* What Bedly replaces */}
        {/* What Bedly does for you */}
        <FeatureGrid
          badge={t.features.badge}
          title={t.features.title}
          items={t.features.items.map((item, i) => ({
            icon: FEATURE_ICONS[i],
            title: item.title,
            desc: item.desc,
          }))}
        />

        {/* FAQ */}
        <MarketingFaq items={t.faq} dark />
      </main>
      <MarketingFooter locale={locale} />
    </>
  );
}
