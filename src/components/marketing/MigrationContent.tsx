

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
      subtitle: "Import guests, bookings, and rooms from any platform via CSV in minutes.",
      cta: "Start free",
    },
    features: {
      badge: "What it can do",
      title: "Bring all your data with you",
      items: [
        { title: "Import from anywhere", desc: "If it exports CSV, Bedly can import it." },
        { title: "Smart column matching", desc: "Auto-detects column names in 4 languages." },
        { title: "Preview before importing", desc: "Review everything before confirming. Nothing happens until you approve." },
        { title: "No data left behind", desc: "Guests, bookings, rooms, and history all come with you." },
      ],
    },
    howItWorks: {
      badge: "3 simple steps",
      title: "From old system to Bedly in 5 minutes",
      steps: [
        { title: "Export from your current system", desc: "Export guests, bookings, or rooms as CSV from your PMS." },
        { title: "Upload and map columns", desc: "Drop the CSV into Bedly. Columns auto-matched." },
        { title: "Import and verify", desc: "Click import. See a summary of imported, updated, and skipped." },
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
        { title: "Switching from another PMS.", desc: "If it exports CSV, you migrate without losing data." },
        { title: "Moving from spreadsheets.", desc: "Export from Excel or Sheets, import directly." },
        { title: "Consolidating multiple sources.", desc: "Import each separately, Bedly links them automatically." },
      ],
      imgAlt: "Property manager migrating data to Bedly",
    },
    cta: { title: "Your data deserves a better home.", subtitle: "Import everything in minutes. Start where you left off, not from scratch.", cta: "Start free trial" },
    faq: [
      { q: "What file format do I need?", a: "CSV (.csv). Most PMS and spreadsheet tools export CSV." },
      { q: "What data can I import?", a: "Guests, bookings, and rooms with all their details." },
      { q: "Will it overwrite existing data?", a: "No. Matches by email or name. Existing records are updated, not duplicated." },
      { q: "What if my columns have different names?", a: "Auto-detects common names in 4 languages. Manual mapping also available." },
      { q: "Is there a row limit?", a: "No hard limit. We recommend batches of 500 rows." },
      { q: "Can I undo an import?", a: "Records can be edited or deleted individually. Use the preview carefully." },
    ],
  },
  it: {
    hero: {
      badge: "Migrazione Facile",
      title: "Passa a Bedly in minuti, non in mesi",
      subtitle: "Importa ospiti, prenotazioni e camere da qualsiasi piattaforma via CSV in pochi minuti.",
      cta: "Inizia gratis",
    },
    features: {
      badge: "Cosa pu\u00f2 fare",
      title: "Porta tutti i tuoi dati con te",
      items: [
        { title: "Importa da qualsiasi sistema", desc: "Se esporta CSV, Bedly pu\u00f2 importarlo." },
        { title: "Matching colonne intelligente", desc: "Rileva automaticamente i nomi colonne in 4 lingue." },
        { title: "Anteprima prima dell'importazione", desc: "Controlla tutto prima di confermare. Nulla succede finch\u00e9 non approvi." },
        { title: "Nessun dato lasciato indietro", desc: "Ospiti, prenotazioni, camere e cronologia vengono con te." },
      ],
    },
    howItWorks: {
      badge: "3 semplici passi",
      title: "Dal vecchio sistema a Bedly in 5 minuti",
      steps: [
        { title: "Esporta dal tuo sistema attuale", desc: "Esporta ospiti, prenotazioni o camere come CSV dal tuo PMS." },
        { title: "Carica e mappa le colonne", desc: "Trascina il CSV in Bedly. Colonne mappate automaticamente." },
        { title: "Importa e verifica", desc: "Clicca importa. Riepilogo di importati, aggiornati e saltati." },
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
        { title: "Cambi da un altro PMS.", desc: "Se esporta CSV, migri senza perdere dati." },
        { title: "Vieni dai fogli di calcolo.", desc: "Esporta da Excel o Sheets, importa direttamente." },
        { title: "Consolidi pi\u00f9 fonti.", desc: "Importa ciascuno separatamente, Bedly li collega automaticamente." },
      ],
      imgAlt: "Gestore che migra i dati a Bedly",
    },
    cta: { title: "I tuoi dati meritano una casa migliore.", subtitle: "Importa tutto in pochi minuti. Riparti da dove eri, non da zero.", cta: "Inizia la prova gratuita" },
    faq: [
      { q: "Che formato di file serve?", a: "CSV (.csv). La maggior parte dei PMS e fogli di calcolo esporta CSV." },
      { q: "Quali dati posso importare?", a: "Ospiti, prenotazioni e camere con tutti i dettagli." },
      { q: "Sovrascriver\u00e0 i dati esistenti?", a: "No. Confronta per email o nome. I record esistenti vengono aggiornati, non duplicati." },
      { q: "E se le mie colonne hanno nomi diversi?", a: "Rileva nomi comuni in 4 lingue. Mappatura manuale disponibile." },
      { q: "C'\u00e8 un limite di righe?", a: "Nessun limite fisso. Raccomandiamo batch da 500 righe." },
      { q: "Posso annullare un'importazione?", a: "I record possono essere modificati o eliminati singolarmente. Usa l'anteprima con attenzione." },
    ],
  },
  de: {
    hero: {
      badge: "Einfache Migration",
      title: "Wechseln Sie in Minuten zu Bedly, nicht in Monaten",
      subtitle: "Importieren Sie G\u00e4ste, Buchungen und Zimmer per CSV von jeder Plattform in Minuten.",
      cta: "Kostenlos starten",
    },
    features: {
      badge: "Was es kann",
      title: "Bringen Sie alle Ihre Daten mit",
      items: [
        { title: "Von \u00fcberall importieren", desc: "Wenn es CSV exportiert, kann Bedly es importieren." },
        { title: "Intelligente Spaltenerkennung", desc: "Erkennt Spaltennamen automatisch in 4 Sprachen." },
        { title: "Vorschau vor dem Import", desc: "Alles pr\u00fcfen vor der Best\u00e4tigung. Nichts passiert, bis Sie zustimmen." },
        { title: "Keine Daten zur\u00fcckgelassen", desc: "G\u00e4ste, Buchungen, Zimmer und Historie kommen mit." },
      ],
    },
    howItWorks: {
      badge: "3 einfache Schritte",
      title: "Vom alten System zu Bedly in 5 Minuten",
      steps: [
        { title: "Aus aktuellem System exportieren", desc: "G\u00e4ste, Buchungen oder Zimmer als CSV exportieren." },
        { title: "Hochladen und Spalten zuordnen", desc: "CSV in Bedly hochladen. Spalten automatisch zugeordnet." },
        { title: "Importieren und pr\u00fcfen", desc: "Klicken Sie auf Import. Zusammenfassung: importiert, aktualisiert, \u00fcbersprungen." },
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
        { title: "Wechsel von anderem PMS.", desc: "Wenn es CSV exportiert, migrieren Sie ohne Datenverlust." },
        { title: "Umzug von Tabellen.", desc: "Aus Excel oder Sheets exportieren, direkt importieren." },
        { title: "Mehrere Quellen zusammenf\u00fchren.", desc: "Einzeln importieren, Bedly verkn\u00fcpft automatisch." },
      ],
      imgAlt: "Gastgeber migriert Daten zu Bedly",
    },
    cta: { title: "Ihre Daten verdienen ein besseres Zuhause.", subtitle: "Alles in Minuten importieren. Dort weitermachen, wo Sie aufgeh\u00f6rt haben.", cta: "Kostenlos testen" },
    faq: [
      { q: "Welches Dateiformat brauche ich?", a: "CSV (.csv). Die meisten PMS und Tabellentools exportieren CSV." },
      { q: "Welche Daten kann ich importieren?", a: "G\u00e4ste, Buchungen und Zimmer mit allen Details." },
      { q: "Werden bestehende Daten \u00fcberschrieben?", a: "Nein. Vergleich per E-Mail oder Name. Bestehende Eintr\u00e4ge werden aktualisiert, nicht dupliziert." },
      { q: "Was wenn meine Spalten andere Namen haben?", a: "Erkennt g\u00e4ngige Namen in 4 Sprachen automatisch. Manuelle Zuordnung auch m\u00f6glich." },
      { q: "Gibt es ein Zeilenlimit?", a: "Kein festes Limit. Wir empfehlen Batches von 500 Zeilen." },
      { q: "Kann ich einen Import r\u00fcckg\u00e4ngig machen?", a: "Eintr\u00e4ge k\u00f6nnen einzeln bearbeitet oder gel\u00f6scht werden. Vorschau sorgf\u00e4ltig nutzen." },
    ],
  },
  fr: {
    hero: {
      badge: "Migration Facile",
      title: "Passez \u00e0 Bedly en minutes, pas en mois",
      subtitle: "Importez clients, r\u00e9servations et chambres depuis n'importe quelle plateforme via CSV en minutes.",
      cta: "Commencer gratuitement",
    },
    features: {
      badge: "Ce qu'il peut faire",
      title: "Emportez toutes vos donn\u00e9es avec vous",
      items: [
        { title: "Importez de n'importe o\u00f9", desc: "S'il exporte en CSV, Bedly peut l'importer." },
        { title: "Correspondance intelligente des colonnes", desc: "D\u00e9tecte les noms de colonnes en 4 langues automatiquement." },
        { title: "Aper\u00e7u avant importation", desc: "V\u00e9rifiez tout avant de confirmer. Rien ne se passe sans votre approbation." },
        { title: "Aucune donn\u00e9e abandonn\u00e9e", desc: "Clients, r\u00e9servations, chambres et historique viennent avec vous." },
      ],
    },
    howItWorks: {
      badge: "3 \u00e9tapes simples",
      title: "De l'ancien syst\u00e8me \u00e0 Bedly en 5 minutes",
      steps: [
        { title: "Exportez depuis votre syst\u00e8me actuel", desc: "Exportez clients, r\u00e9servations ou chambres en CSV." },
        { title: "T\u00e9l\u00e9chargez et mappez les colonnes", desc: "D\u00e9posez le CSV dans Bedly. Colonnes mapp\u00e9es automatiquement." },
        { title: "Importez et v\u00e9rifiez", desc: "Cliquez sur importer. R\u00e9sum\u00e9 : import\u00e9s, mis \u00e0 jour, ignor\u00e9s." },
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
        { title: "Changement de PMS.", desc: "S'il exporte CSV, vous migrez sans perte de donn\u00e9es." },
        { title: "Depuis des tableurs.", desc: "Exportez d'Excel ou Sheets, importez directement." },
        { title: "Consolidation de sources multiples.", desc: "Importez chacun s\u00e9par\u00e9ment, Bedly les lie automatiquement." },
      ],
      imgAlt: "Gestionnaire migrant ses donn\u00e9es vers Bedly",
    },
    cta: { title: "Vos donn\u00e9es m\u00e9ritent un meilleur foyer.", subtitle: "Importez tout en quelques minutes. Reprenez l\u00e0 o\u00f9 vous en \u00e9tiez.", cta: "Essai gratuit" },
    faq: [
      { q: "Quel format de fichier faut-il ?", a: "CSV (.csv). La plupart des PMS et tableurs exportent en CSV." },
      { q: "Quelles donn\u00e9es puis-je importer ?", a: "Clients, r\u00e9servations et chambres avec tous les d\u00e9tails." },
      { q: "\u00c9crasera-t-il les donn\u00e9es existantes ?", a: "Non. Compare par email ou nom. Mis \u00e0 jour, pas dupliqu\u00e9s." },
      { q: "Et si mes colonnes ont des noms diff\u00e9rents ?", a: "D\u00e9tecte les noms courants en 4 langues. Mappage manuel aussi disponible." },
      { q: "Y a-t-il une limite de lignes ?", a: "Pas de limite fixe. Lots de 500 lignes recommand\u00e9s." },
      { q: "Puis-je annuler un import ?", a: "Enregistrements modifiables ou supprimables individuellement. Utilisez l'aper\u00e7u avec soin." },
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
                    <span className="text-[10px] text-success-foreground flex items-center gap-1">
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
