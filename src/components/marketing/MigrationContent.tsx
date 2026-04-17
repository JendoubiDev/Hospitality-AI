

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
import { FeatureComparison } from "@/components/ui/feature-comparison";
import { BrowserMockup } from "@/components/ui/device-mockup";
import {
  Upload,
  ArrowLeftRight,
  CheckCircle2,
  FileSpreadsheet,
  Columns3,
  Eye,
  Users,
  Download,
  RefreshCcw,
  Layers,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string };
  features: { badge: string; title: string; items: { title: string; desc: string }[] };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  comparison: { badge: string; title: string; before: { title: string; items: string[] }; after: { title: string; items: string[] } };
  stats: { badge: string; title: string; items: { value: string; label: string }[] };
  showcase: { badge: string; title: string; headers: string[]; rows: string[][]; mapped: string; preview: string; importBtn: string; result: { imported: string; updated: string; skipped: string } };
  builtFor: { badge: string; title: string; subtitle: string; items: { title: string; desc: string }[]; imgAlt: string };
  cta: { title: string; subtitle: string; cta: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "Easy Migration",
      title: "Switch to Bedly in minutes, not months",
      subtitle: "Already using another booking system? Import your guests, bookings, and rooms from any platform via CSV. No data loss, no downtime, no tech skills needed.",
      cta: "Start free",
    },
    features: {
      badge: "What it can do",
      title: "Bring all your data with you",
      items: [
        { title: "Import from anywhere", desc: "Export a CSV from your current system \u2014 any PMS, any spreadsheet, any tool. If it exports CSV, Bedly can import it." },
        { title: "Smart column matching", desc: "Bedly auto-detects your column names in 4 languages (English, Italian, German, French). No manual mapping needed in most cases." },
        { title: "Preview before importing", desc: "See exactly what will be imported before confirming. Review rows, check mapping, fix issues \u2014 nothing happens until you approve." },
        { title: "No data left behind", desc: "Guests, bookings, and rooms all come with you. Email history, stay count, preferences \u2014 your CRM starts full, not empty." },
      ],
    },
    howItWorks: {
      badge: "3 simple steps",
      title: "From old system to Bedly in 5 minutes",
      steps: [
        { title: "Export from your current system", desc: "Go to your current PMS or spreadsheet and export guests, bookings, or rooms as CSV. Most systems have this in Settings \u2192 Export." },
        { title: "Upload and map columns", desc: "Drop the CSV into Bedly. The wizard auto-matches columns. Review the mapping, adjust if needed, and preview the first rows." },
        { title: "Import and verify", desc: "Click import. Bedly creates or updates records, skips duplicates, and shows a summary: imported, updated, skipped, errors." },
      ],
    },
    comparison: {
      badge: "Why switch now?",
      title: "Traditional migration vs Bedly",
      before: { title: "Traditional migration", items: ["Weeks of manual data entry", "Copy-paste from old system to new", "Lost guest history and preferences", "Downtime during transition"] },
      after: { title: "With Bedly", items: ["5-minute CSV import wizard", "Auto column detection (multilingual)", "Full guest history preserved", "Zero downtime \u2014 import while live"] },
    },
    stats: {
      badge: "By the numbers",
      title: "Migration made simple",
      items: [
        { value: "5 min", label: "Average migration time" },
        { value: "3", label: "Data types (guests, bookings, rooms)" },
        { value: "4", label: "Languages auto-detected" },
        { value: "0", label: "Downtime required" },
      ],
    },
    showcase: {
      badge: "See it in action",
      title: "The import wizard walks you through it",
      headers: ["Name", "Email", "Phone", "Language"],
      rows: [
        ["Maria Rossi", "maria@email.com", "+39 333 123 4567", "it"],
        ["Hans Weber", "hans@email.de", "+49 170 555 1234", "de"],
        ["Sophie Martin", "sophie@email.fr", "+33 6 12 34 56 78", "fr"],
      ],
      mapped: "Auto-mapped",
      preview: "Preview",
      importBtn: "Import 3 guests",
      result: { imported: "3", updated: "0", skipped: "0" },
    },
    builtFor: {
      badge: "Built for every situation",
      title: "However you stored your data before",
      subtitle: "CSV is the universal format. If your old system can export it, Bedly can import it.",
      items: [
        { title: "Switching from another PMS.", desc: "Whether it's a cloud platform or desktop software \u2014 if it exports CSV, you can migrate without losing a single guest record." },
        { title: "Moving from spreadsheets.", desc: "Been tracking bookings in Excel or Google Sheets? Export as CSV and import directly. Your data finally lives in a proper system." },
        { title: "Consolidating multiple sources.", desc: "Guests in one place, bookings in another, rooms in a spreadsheet? Import each separately and Bedly links them automatically." },
      ],
      imgAlt: "Property manager migrating data to Bedly",
    },
    cta: { title: "Your data deserves a better home.", subtitle: "Import everything in minutes. Start where you left off, not from scratch.", cta: "Start free trial" },
    faq: [
      { q: "What file format do I need?", a: "CSV (.csv). Most PMS platforms and spreadsheet tools (Excel, Google Sheets) can export to CSV." },
      { q: "What data can I import?", a: "Guests (name, email, phone, language, notes), bookings (dates, room, status, total), and rooms (name, type, price, amenities)." },
      { q: "Will it overwrite existing data?", a: "No. The import wizard matches by email (guests) or name (rooms). Existing records are updated, not duplicated." },
      { q: "What if my columns have different names?", a: "Bedly auto-detects common column names in English, Italian, German, and French. You can also manually map any column." },
      { q: "Is there a row limit?", a: "No hard limit. We recommend importing in batches of 500 rows for best performance." },
      { q: "Can I undo an import?", a: "Imported records can be individually edited or deleted from the dashboard. There's no bulk undo, so use the preview carefully." },
    ],
  },
  it: {
    hero: {
      badge: "Migrazione Facile",
      title: "Passa a Bedly in minuti, non in mesi",
      subtitle: "Usi gi\u00e0 un altro sistema di prenotazione? Importa ospiti, prenotazioni e camere da qualsiasi piattaforma via CSV. Nessuna perdita di dati, nessun downtime, nessuna competenza tecnica.",
      cta: "Inizia gratis",
    },
    features: {
      badge: "Cosa pu\u00f2 fare",
      title: "Porta tutti i tuoi dati con te",
      items: [
        { title: "Importa da qualsiasi sistema", desc: "Esporta un CSV dal tuo sistema attuale \u2014 qualsiasi PMS, foglio di calcolo o strumento. Se esporta CSV, Bedly pu\u00f2 importarlo." },
        { title: "Matching colonne intelligente", desc: "Bedly rileva automaticamente i nomi delle colonne in 4 lingue (italiano, inglese, tedesco, francese). Nessuna mappatura manuale nella maggior parte dei casi." },
        { title: "Anteprima prima dell'importazione", desc: "Vedi esattamente cosa verr\u00e0 importato prima di confermare. Controlla righe, verifica la mappatura \u2014 nulla succede finch\u00e9 non approvi." },
        { title: "Nessun dato lasciato indietro", desc: "Ospiti, prenotazioni e camere vengono tutti con te. Cronologia email, numero soggiorni, preferenze \u2014 il tuo CRM parte pieno, non vuoto." },
      ],
    },
    howItWorks: {
      badge: "3 semplici passi",
      title: "Dal vecchio sistema a Bedly in 5 minuti",
      steps: [
        { title: "Esporta dal tuo sistema attuale", desc: "Vai nel tuo PMS o foglio di calcolo ed esporta ospiti, prenotazioni o camere come CSV. La maggior parte dei sistemi ha questa opzione in Impostazioni \u2192 Esporta." },
        { title: "Carica e mappa le colonne", desc: "Trascina il CSV in Bedly. Il wizard mappa automaticamente le colonne. Rivedi, aggiusta se necessario, e visualizza le prime righe in anteprima." },
        { title: "Importa e verifica", desc: "Clicca importa. Bedly crea o aggiorna i record, salta i duplicati e mostra un riepilogo: importati, aggiornati, saltati, errori." },
      ],
    },
    comparison: {
      badge: "Perch\u00e9 cambiare ora?",
      title: "Migrazione tradizionale vs Bedly",
      before: { title: "Migrazione tradizionale", items: ["Settimane di inserimento dati manuale", "Copia-incolla dal vecchio al nuovo sistema", "Cronologia ospiti e preferenze perse", "Downtime durante la transizione"] },
      after: { title: "Con Bedly", items: ["Wizard di importazione CSV in 5 minuti", "Rilevamento colonne automatico (multilingue)", "Cronologia ospiti completa preservata", "Zero downtime \u2014 importa mentre sei live"] },
    },
    stats: {
      badge: "I numeri",
      title: "Migrazione semplificata",
      items: [
        { value: "5 min", label: "Tempo medio di migrazione" },
        { value: "3", label: "Tipi di dati (ospiti, prenotazioni, camere)" },
        { value: "4", label: "Lingue rilevate automaticamente" },
        { value: "0", label: "Downtime necessario" },
      ],
    },
    showcase: {
      badge: "Vedi in azione",
      title: "Il wizard di importazione ti guida passo passo",
      headers: ["Nome", "Email", "Telefono", "Lingua"],
      rows: [
        ["Maria Rossi", "maria@email.com", "+39 333 123 4567", "it"],
        ["Hans Weber", "hans@email.de", "+49 170 555 1234", "de"],
        ["Sophie Martin", "sophie@email.fr", "+33 6 12 34 56 78", "fr"],
      ],
      mapped: "Mappato automaticamente",
      preview: "Anteprima",
      importBtn: "Importa 3 ospiti",
      result: { imported: "3", updated: "0", skipped: "0" },
    },
    builtFor: {
      badge: "Per ogni situazione",
      title: "Comunque tu abbia archiviato i tuoi dati",
      subtitle: "CSV \u00e8 il formato universale. Se il tuo vecchio sistema pu\u00f2 esportarlo, Bedly pu\u00f2 importarlo.",
      items: [
        { title: "Cambi da un altro PMS.", desc: "Che sia una piattaforma cloud o un software desktop \u2014 se esporta CSV, puoi migrare senza perdere un singolo record ospite." },
        { title: "Vieni dai fogli di calcolo.", desc: "Hai gestito prenotazioni in Excel o Google Sheets? Esporta come CSV e importa direttamente. I tuoi dati finalmente in un sistema vero." },
        { title: "Consolidi pi\u00f9 fonti.", desc: "Ospiti in un posto, prenotazioni in un altro, camere in un foglio? Importa ciascuno separatamente e Bedly li collega automaticamente." },
      ],
      imgAlt: "Gestore che migra i dati a Bedly",
    },
    cta: { title: "I tuoi dati meritano una casa migliore.", subtitle: "Importa tutto in pochi minuti. Riparti da dove eri, non da zero.", cta: "Inizia la prova gratuita" },
    faq: [
      { q: "Che formato di file serve?", a: "CSV (.csv). La maggior parte dei PMS e degli strumenti come Excel e Google Sheets possono esportare in CSV." },
      { q: "Quali dati posso importare?", a: "Ospiti (nome, email, telefono, lingua, note), prenotazioni (date, camera, stato, totale) e camere (nome, tipo, prezzo, amenities)." },
      { q: "Sovrascriver\u00e0 i dati esistenti?", a: "No. Il wizard confronta per email (ospiti) o nome (camere). I record esistenti vengono aggiornati, non duplicati." },
      { q: "E se le mie colonne hanno nomi diversi?", a: "Bedly rileva automaticamente i nomi comuni in italiano, inglese, tedesco e francese. Puoi anche mappare manualmente qualsiasi colonna." },
      { q: "C'\u00e8 un limite di righe?", a: "Nessun limite fisso. Raccomandiamo l'importazione in batch da 500 righe per le migliori prestazioni." },
      { q: "Posso annullare un'importazione?", a: "I record importati possono essere modificati o eliminati singolarmente dalla dashboard. Non c'\u00e8 un annullamento massivo, quindi usa l'anteprima con attenzione." },
    ],
  },
  de: {
    hero: {
      badge: "Einfache Migration",
      title: "Wechseln Sie in Minuten zu Bedly, nicht in Monaten",
      subtitle: "Nutzen Sie bereits ein anderes Buchungssystem? Importieren Sie G\u00e4ste, Buchungen und Zimmer von jeder Plattform per CSV. Kein Datenverlust, keine Ausfallzeit, keine technischen Kenntnisse n\u00f6tig.",
      cta: "Kostenlos starten",
    },
    features: {
      badge: "Was es kann",
      title: "Bringen Sie alle Ihre Daten mit",
      items: [
        { title: "Von \u00fcberall importieren", desc: "Exportieren Sie eine CSV aus Ihrem aktuellen System \u2014 jedes PMS, jede Tabelle, jedes Tool. Wenn es CSV exportiert, kann Bedly es importieren." },
        { title: "Intelligente Spaltenerkennung", desc: "Bedly erkennt automatisch Spaltennamen in 4 Sprachen (Deutsch, Englisch, Italienisch, Franz\u00f6sisch). In den meisten F\u00e4llen keine manuelle Zuordnung n\u00f6tig." },
        { title: "Vorschau vor dem Import", desc: "Sehen Sie genau, was importiert wird, bevor Sie best\u00e4tigen. Zeilen pr\u00fcfen, Zuordnung kontrollieren \u2014 nichts passiert, bis Sie zustimmen." },
        { title: "Keine Daten zur\u00fcckgelassen", desc: "G\u00e4ste, Buchungen und Zimmer kommen alle mit. E-Mail-Verlauf, Aufenthaltsanzahl, Pr\u00e4ferenzen \u2014 Ihr CRM startet voll, nicht leer." },
      ],
    },
    howItWorks: {
      badge: "3 einfache Schritte",
      title: "Vom alten System zu Bedly in 5 Minuten",
      steps: [
        { title: "Aus aktuellem System exportieren", desc: "Gehen Sie zu Ihrem PMS oder Ihrer Tabelle und exportieren Sie G\u00e4ste, Buchungen oder Zimmer als CSV." },
        { title: "Hochladen und Spalten zuordnen", desc: "CSV in Bedly hochladen. Der Wizard ordnet Spalten automatisch zu. Pr\u00fcfen, anpassen und erste Zeilen in der Vorschau sehen." },
        { title: "Importieren und pr\u00fcfen", desc: "Klicken Sie auf Importieren. Bedly erstellt oder aktualisiert Eintr\u00e4ge, \u00fcberspringt Duplikate und zeigt eine Zusammenfassung." },
      ],
    },
    comparison: {
      badge: "Warum jetzt wechseln?",
      title: "Traditionelle Migration vs Bedly",
      before: { title: "Traditionelle Migration", items: ["Wochen manueller Dateneingabe", "Kopieren vom alten ins neue System", "G\u00e4stehistorie und Pr\u00e4ferenzen verloren", "Ausfallzeit w\u00e4hrend der Umstellung"] },
      after: { title: "Mit Bedly", items: ["5-Minuten CSV-Import-Wizard", "Automatische Spaltenerkennung (mehrsprachig)", "Vollst\u00e4ndige G\u00e4stehistorie erhalten", "Null Ausfallzeit \u2014 importieren w\u00e4hrend Sie live sind"] },
    },
    stats: {
      badge: "Die Zahlen",
      title: "Migration vereinfacht",
      items: [
        { value: "5 Min", label: "Durchschnittliche Migrationszeit" },
        { value: "3", label: "Datentypen (G\u00e4ste, Buchungen, Zimmer)" },
        { value: "4", label: "Sprachen automatisch erkannt" },
        { value: "0", label: "Ausfallzeit erforderlich" },
      ],
    },
    showcase: {
      badge: "In Aktion sehen",
      title: "Der Import-Wizard f\u00fchrt Sie durch",
      headers: ["Name", "E-Mail", "Telefon", "Sprache"],
      rows: [
        ["Maria Rossi", "maria@email.com", "+39 333 123 4567", "it"],
        ["Hans Weber", "hans@email.de", "+49 170 555 1234", "de"],
        ["Sophie Martin", "sophie@email.fr", "+33 6 12 34 56 78", "fr"],
      ],
      mapped: "Automatisch zugeordnet",
      preview: "Vorschau",
      importBtn: "3 G\u00e4ste importieren",
      result: { imported: "3", updated: "0", skipped: "0" },
    },
    builtFor: {
      badge: "F\u00fcr jede Situation",
      title: "Egal wie Sie Ihre Daten bisher gespeichert haben",
      subtitle: "CSV ist das universelle Format. Wenn Ihr altes System es exportieren kann, kann Bedly es importieren.",
      items: [
        { title: "Wechsel von anderem PMS.", desc: "Ob Cloud-Plattform oder Desktop-Software \u2014 wenn es CSV exportiert, k\u00f6nnen Sie migrieren, ohne einen einzigen G\u00e4stedatensatz zu verlieren." },
        { title: "Umzug von Tabellen.", desc: "Buchungen in Excel oder Google Sheets verwaltet? Als CSV exportieren und direkt importieren." },
        { title: "Mehrere Quellen zusammenf\u00fchren.", desc: "G\u00e4ste hier, Buchungen dort, Zimmer in einer Tabelle? Importieren Sie einzeln und Bedly verkn\u00fcpft automatisch." },
      ],
      imgAlt: "Gastgeber migriert Daten zu Bedly",
    },
    cta: { title: "Ihre Daten verdienen ein besseres Zuhause.", subtitle: "Alles in Minuten importieren. Dort weitermachen, wo Sie aufgeh\u00f6rt haben.", cta: "Kostenlos testen" },
    faq: [
      { q: "Welches Dateiformat brauche ich?", a: "CSV (.csv). Die meisten PMS-Plattformen und Tabellentools (Excel, Google Sheets) k\u00f6nnen als CSV exportieren." },
      { q: "Welche Daten kann ich importieren?", a: "G\u00e4ste (Name, E-Mail, Telefon, Sprache, Notizen), Buchungen (Daten, Zimmer, Status, Gesamtbetrag) und Zimmer (Name, Typ, Preis, Ausstattung)." },
      { q: "Werden bestehende Daten \u00fcberschrieben?", a: "Nein. Der Wizard vergleicht per E-Mail (G\u00e4ste) oder Name (Zimmer). Bestehende Eintr\u00e4ge werden aktualisiert, nicht dupliziert." },
      { q: "Was wenn meine Spalten andere Namen haben?", a: "Bedly erkennt g\u00e4ngige Spaltennamen in Deutsch, Englisch, Italienisch und Franz\u00f6sisch automatisch." },
      { q: "Gibt es ein Zeilenlimit?", a: "Kein festes Limit. Wir empfehlen den Import in Batches von 500 Zeilen." },
      { q: "Kann ich einen Import r\u00fcckg\u00e4ngig machen?", a: "Importierte Eintr\u00e4ge k\u00f6nnen einzeln bearbeitet oder gel\u00f6scht werden. Nutzen Sie die Vorschau sorgf\u00e4ltig." },
    ],
  },
  fr: {
    hero: {
      badge: "Migration Facile",
      title: "Passez \u00e0 Bedly en minutes, pas en mois",
      subtitle: "Vous utilisez d\u00e9j\u00e0 un autre syst\u00e8me de r\u00e9servation ? Importez vos clients, r\u00e9servations et chambres depuis n'importe quelle plateforme via CSV. Aucune perte de donn\u00e9es, aucun temps d'arr\u00eat.",
      cta: "Commencer gratuitement",
    },
    features: {
      badge: "Ce qu'il peut faire",
      title: "Emportez toutes vos donn\u00e9es avec vous",
      items: [
        { title: "Importez de n'importe o\u00f9", desc: "Exportez un CSV depuis votre syst\u00e8me actuel \u2014 n'importe quel PMS, tableur ou outil. S'il exporte en CSV, Bedly peut l'importer." },
        { title: "Correspondance intelligente des colonnes", desc: "Bedly d\u00e9tecte automatiquement les noms de colonnes en 4 langues (fran\u00e7ais, anglais, italien, allemand)." },
        { title: "Aper\u00e7u avant importation", desc: "Voyez exactement ce qui sera import\u00e9 avant de confirmer. V\u00e9rifiez les lignes, contr\u00f4lez la correspondance \u2014 rien ne se passe tant que vous n'approuvez pas." },
        { title: "Aucune donn\u00e9e abandonn\u00e9e", desc: "Clients, r\u00e9servations et chambres viennent avec vous. Historique, nombre de s\u00e9jours, pr\u00e9f\u00e9rences \u2014 votre CRM d\u00e9marre plein." },
      ],
    },
    howItWorks: {
      badge: "3 \u00e9tapes simples",
      title: "De l'ancien syst\u00e8me \u00e0 Bedly en 5 minutes",
      steps: [
        { title: "Exportez depuis votre syst\u00e8me actuel", desc: "Allez dans votre PMS ou tableur et exportez clients, r\u00e9servations ou chambres en CSV." },
        { title: "T\u00e9l\u00e9chargez et mappez les colonnes", desc: "D\u00e9posez le CSV dans Bedly. L'assistant fait la correspondance automatiquement. V\u00e9rifiez et ajustez si n\u00e9cessaire." },
        { title: "Importez et v\u00e9rifiez", desc: "Cliquez sur importer. Bedly cr\u00e9e ou met \u00e0 jour les enregistrements, ignore les doublons et affiche un r\u00e9sum\u00e9." },
      ],
    },
    comparison: {
      badge: "Pourquoi changer maintenant ?",
      title: "Migration traditionnelle vs Bedly",
      before: { title: "Migration traditionnelle", items: ["Semaines de saisie manuelle", "Copier-coller de l'ancien au nouveau syst\u00e8me", "Historique clients et pr\u00e9f\u00e9rences perdus", "Temps d'arr\u00eat pendant la transition"] },
      after: { title: "Avec Bedly", items: ["Assistant d'import CSV en 5 minutes", "D\u00e9tection automatique des colonnes (multilingue)", "Historique clients complet pr\u00e9serv\u00e9", "Z\u00e9ro temps d'arr\u00eat \u2014 importez en restant en ligne"] },
    },
    stats: {
      badge: "Les chiffres",
      title: "Migration simplifi\u00e9e",
      items: [
        { value: "5 min", label: "Temps moyen de migration" },
        { value: "3", label: "Types de donn\u00e9es (clients, r\u00e9servations, chambres)" },
        { value: "4", label: "Langues d\u00e9tect\u00e9es automatiquement" },
        { value: "0", label: "Temps d'arr\u00eat requis" },
      ],
    },
    showcase: {
      badge: "Voir en action",
      title: "L'assistant d'import vous guide pas \u00e0 pas",
      headers: ["Nom", "Email", "T\u00e9l\u00e9phone", "Langue"],
      rows: [
        ["Maria Rossi", "maria@email.com", "+39 333 123 4567", "it"],
        ["Hans Weber", "hans@email.de", "+49 170 555 1234", "de"],
        ["Sophie Martin", "sophie@email.fr", "+33 6 12 34 56 78", "fr"],
      ],
      mapped: "Mapp\u00e9 automatiquement",
      preview: "Aper\u00e7u",
      importBtn: "Importer 3 clients",
      result: { imported: "3", updated: "0", skipped: "0" },
    },
    builtFor: {
      badge: "Pour chaque situation",
      title: "Peu importe comment vous stockiez vos donn\u00e9es",
      subtitle: "CSV est le format universel. Si votre ancien syst\u00e8me peut l'exporter, Bedly peut l'importer.",
      items: [
        { title: "Changement de PMS.", desc: "Plateforme cloud ou logiciel bureau \u2014 s'il exporte en CSV, vous migrez sans perdre un seul enregistrement client." },
        { title: "Depuis des tableurs.", desc: "Vous g\u00e9riez les r\u00e9servations dans Excel ou Google Sheets ? Exportez en CSV et importez directement." },
        { title: "Consolidation de sources multiples.", desc: "Clients ici, r\u00e9servations l\u00e0, chambres dans un tableur ? Importez chacun s\u00e9par\u00e9ment, Bedly les lie automatiquement." },
      ],
      imgAlt: "Gestionnaire migrant ses donn\u00e9es vers Bedly",
    },
    cta: { title: "Vos donn\u00e9es m\u00e9ritent un meilleur foyer.", subtitle: "Importez tout en quelques minutes. Reprenez l\u00e0 o\u00f9 vous en \u00e9tiez.", cta: "Essai gratuit" },
    faq: [
      { q: "Quel format de fichier faut-il ?", a: "CSV (.csv). La plupart des PMS et outils comme Excel et Google Sheets peuvent exporter en CSV." },
      { q: "Quelles donn\u00e9es puis-je importer ?", a: "Clients (nom, email, t\u00e9l\u00e9phone, langue, notes), r\u00e9servations (dates, chambre, statut, total) et chambres (nom, type, prix, \u00e9quipements)." },
      { q: "\u00c9crasera-t-il les donn\u00e9es existantes ?", a: "Non. L'assistant compare par email (clients) ou nom (chambres). Les enregistrements existants sont mis \u00e0 jour, pas dupliqu\u00e9s." },
      { q: "Et si mes colonnes ont des noms diff\u00e9rents ?", a: "Bedly d\u00e9tecte automatiquement les noms courants en fran\u00e7ais, anglais, italien et allemand." },
      { q: "Y a-t-il une limite de lignes ?", a: "Pas de limite fixe. Nous recommandons l'import par lots de 500 lignes." },
      { q: "Puis-je annuler un import ?", a: "Les enregistrements import\u00e9s peuvent \u00eatre modifi\u00e9s ou supprim\u00e9s individuellement. Utilisez l'aper\u00e7u avec soin." },
    ],
  },
};

const featureIcons = [
  <FileSpreadsheet key="f1" size={20} className="text-primary" />,
  <Columns3 key="f2" size={20} className="text-primary" />,
  <Eye key="f3" size={20} className="text-primary" />,
  <Users key="f4" size={20} className="text-primary" />,
];

const stepIcons = [
  <Download key="s1" size={24} className="text-primary" />,
  <ArrowLeftRight key="s2" size={24} className="text-primary" />,
  <CheckCircle2 key="s3" size={24} className="text-primary" />,
];

const builtForIcons = [
  <RefreshCcw key="b1" size={18} />,
  <FileSpreadsheet key="b2" size={18} />,
  <Layers key="b3" size={18} />,
];

export function MigrationContent({ locale }: { locale: Locale }) {
  const t = translations[locale] || translations.en;

  return (
    <main className="min-h-screen bg-background">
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
      <BreadcrumbSchema items={[{ name: "Home", href: "/" }, { name: "Features", href: "/features" }, { name: "Migration", href: "/features/migration" }]} />
      <FeatureSchema name="Migration" description="Switch from any booking system in minutes." featureList="CSV import, Data migration, Guest import, Booking import" />
      <MarketingNav locale={locale} />

      {/* 1. Hero with BrowserMockup — transparent */}
      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        visual={
          <BrowserMockup url="bedly.io/manager/settings/import">
            <div className="p-5 bg-background min-h-[300px] space-y-4">
              {/* Upload area */}
              <div className="rounded-xl border-2 border-dashed border-border p-6 text-center">
                <Upload size={24} className="text-muted-foreground mx-auto mb-2" />
                <div className="text-xs font-medium text-foreground">guests-export.csv</div>
                <div className="text-[10px] text-muted-foreground mt-1">3 rows detected</div>
              </div>
              {/* Column mapping preview */}
              <div className="space-y-2">
                {t.showcase.headers.map((h) => (
                  <div key={h} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                    <span className="text-[11px] text-foreground font-medium">{h}</span>
                    <span className="text-[10px] text-green-600 flex items-center gap-1">
                      <CheckCircle2 size={10} /> {t.showcase.mapped}
                    </span>
                  </div>
                ))}
              </div>
              {/* Import button */}
              <div className="w-full py-2.5 bg-primary rounded-lg text-center">
                <span className="text-xs font-semibold text-primary-foreground">{t.showcase.importBtn}</span>
              </div>
            </div>
          </BrowserMockup>
        }
      >
        <Button size="lg" asChild>
          <a href="/api/demo/create">{t.hero.cta}</a>
        </Button>
      </FeatureHero>

      {/* 2. FeatureGrid — bg-muted/50 (built-in) */}
      <FeatureGrid
        badge={t.features.badge}
        title={t.features.title}
        columns={2}
        items={t.features.items.map((item, i) => ({
          icon: featureIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
      />

      {/* 3. FeatureSteps — transparent */}
      <FeatureSteps
        badge={t.howItWorks.badge}
        title={t.howItWorks.title}
        steps={t.howItWorks.steps.map((step, i) => ({
          icon: stepIcons[i],
          title: step.title,
          desc: step.desc,
        }))}
      />

      {/* 4. Comparison — bg-muted/50 */}
      <FeatureComparison
        badge={t.comparison.badge}
        title={t.comparison.title}
        before={t.comparison.before}
        after={t.comparison.after}
        className="bg-muted/50"
      />

      {/* 5. Stats — transparent */}
      <FeatureStats
        badge={t.stats.badge}
        title={t.stats.title}
        items={t.stats.items}
        bg="default"
      />

      {/* 6. BuiltFor — bg-muted/50 (built-in) */}
      <FeatureBuiltFor
        badge={t.builtFor.badge}
        title={t.builtFor.title}
        subtitle={t.builtFor.subtitle}
        image="/images/mission-property.jpg"
        imageAlt={t.builtFor.imgAlt}
        items={t.builtFor.items.map((item, i) => ({
          icon: builtForIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
        className="bg-transparent"
      />

      {/* 7. CTA → FAQ dark → Footer */}
      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.cta, href: "/api/demo/create" }}
      />

      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
