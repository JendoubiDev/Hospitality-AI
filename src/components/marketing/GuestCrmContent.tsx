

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
import { FeatureShowcase } from "@/components/ui/feature-showcase";
import { BrowserMockup } from "@/components/ui/device-mockup";
import {
  Users,
  UserCheck,
  History,
  StickyNote,
  Search,
  Download,
  ClipboardList,
  Sparkles,
  Heart,
  BedDouble,
  Globe,
  FileSpreadsheet,
  TrendingUp,
  Mail,
  Phone,
  Star as StarIcon,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; demo: string; imgAlt: string };
  features: { badge: string; title: string; items: { title: string; desc: string }[] };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  builtFor: { badge: string; title: string; subtitle: string; items: { title: string; desc: string }[]; imgAlt: string };
  cta: { title: string; subtitle: string; cta: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "Guest CRM",
      title: "Know your guests. Before they even arrive.",
      subtitle: "Recognize returning guests, personalize stays, build loyalty — no spreadsheets needed.",
      cta: "Start free",
      demo: "Try the demo",
      imgAlt: "Guest CRM showing guest profiles, stay history, and notes",
    },
    features: {
      badge: "What it can do",
      title: "Every guest detail, always at hand",
      items: [
        { title: "Guest profiles", desc: "Auto-created from every booking." },
        { title: "Returning guest detection", desc: "Recognized by email, info auto-filled." },
        { title: "Stay history", desc: "Every stay, room, extras, and payment tracked." },
        { title: "Notes & preferences", desc: "Private notes visible on future bookings." },
        { title: "Smart search & filters", desc: "Find any guest by name, email, or date." },
        { title: "CSV export", desc: "Your data, your control. No lock-in." },
      ],
    },
    howItWorks: {
      badge: "Get started in minutes",
      title: "Zero data entry. It just works.",
      steps: [
        { title: "Guests book, CRM fills", desc: "Profiles created automatically. Zero manual entry." },
        { title: "See the full picture", desc: "All stays, messages, and notes in one timeline." },
        { title: "Personalize & retain", desc: "Loyalty discounts, personalized communication." },
      ],
    },
    builtFor: {
      badge: "Built for hosts",
      title: "Your guests deserve to be remembered",
      subtitle: "2-room B&B or 10-room hotel, the CRM adapts. No training, no extra cost.",
      items: [
        { title: "B&Bs with returning guests.", desc: "Recognize loyal guests automatically." },
        { title: "Multi-language properties.", desc: "Guest language stored automatically." },
        { title: "Hosts who hate spreadsheets.", desc: "No Excel. Data lives in your dashboard." },
        { title: "Growing properties.", desc: "1 to 10 rooms, CRM scales with you." },
      ],
      imgAlt: "Host reviewing guest profiles on a tablet",
    },
    cta: { title: "Stop losing guest details between bookings.", subtitle: "Free forever for 1 room. No credit card required.", cta: "Create your booking page" },
    faq: [
      { q: "Is the CRM included in the free plan?", a: "Yes. Full access to profiles, search, notes, and CSV export on all plans." },
      { q: "Do I need to enter guest data manually?", a: "No. Profiles are created automatically from bookings. Returning guests matched by email." },
      { q: "Can I export my guest data?", a: "Yes. CSV export on all plans. Your data, no lock-in." },
      { q: "How does returning guest detection work?", a: "Matched by email. Existing profile linked automatically with full history." },
      { q: "Is guest data GDPR compliant?", a: "Yes. EU-stored (Frankfurt), encrypted, deletable on request. GDPR and nFADP compliant." },
    ],
  },
  it: {
    hero: { badge: "CRM Ospiti", title: "Conosci i tuoi ospiti. Prima ancora che arrivino.", subtitle: "Riconosci gli ospiti di ritorno, personalizza i soggiorni, fidelizza — senza fogli di calcolo.", cta: "Inizia gratis", demo: "Prova la demo", imgAlt: "CRM ospiti con profili, cronologia e note" },
    features: { badge: "Cosa pu\u00f2 fare", title: "Ogni dettaglio, sempre a portata di mano", items: [
      { title: "Profili ospiti", desc: "Creati automaticamente da ogni prenotazione." },
      { title: "Riconoscimento ospiti di ritorno", desc: "Riconosciuti via email, dati auto-compilati." },
      { title: "Cronologia soggiorni", desc: "Ogni soggiorno, camera, extra e pagamento tracciato." },
      { title: "Note e preferenze", desc: "Note private visibili su future prenotazioni." },
      { title: "Ricerca e filtri smart", desc: "Trova ospiti per nome, email o data." },
      { title: "Esportazione CSV", desc: "I tuoi dati, il tuo controllo. Nessun lock-in." },
    ]},
    howItWorks: { badge: "Inizia in pochi minuti", title: "Zero inserimento dati. Funziona e basta.", steps: [
      { title: "Gli ospiti prenotano, il CRM si compila", desc: "Profili creati automaticamente. Zero inserimento manuale." },
      { title: "Vedi il quadro completo", desc: "Soggiorni, messaggi e note in un'unica timeline." },
      { title: "Personalizza e fidelizza", desc: "Sconti fedelt\u00e0, comunicazione personalizzata." },
    ]},
    builtFor: { badge: "Pensato per gli host", title: "I tuoi ospiti meritano di essere ricordati", subtitle: "B&B con 2 camere o hotel con 10, il CRM si adatta. Nessun costo extra.", items: [
      { title: "B&B con ospiti di ritorno.", desc: "Riconosci gli ospiti fedeli automaticamente." },
      { title: "Strutture multilingue.", desc: "Lingua dell'ospite salvata automaticamente." },
      { title: "Host che odiano i fogli di calcolo.", desc: "Niente Excel. Dati nella dashboard." },
      { title: "Strutture in crescita.", desc: "Da 1 a 10 camere, il CRM cresce con te." },
    ], imgAlt: "Host che consulta profili ospiti su tablet" },
    cta: { title: "Smetti di perdere i dettagli tra le prenotazioni.", subtitle: "Gratis per sempre per 1 camera. Nessuna carta di credito.", cta: "Crea la tua pagina di prenotazione" },
    faq: [
      { q: "Il CRM \u00e8 incluso nel piano gratuito?", a: "S\u00ec. Accesso completo a profili, ricerca, note e CSV su tutti i piani." },
      { q: "Devo inserire i dati manualmente?", a: "No. Profili creati automaticamente dalle prenotazioni. Ospiti di ritorno riconosciuti via email." },
      { q: "Posso esportare i dati?", a: "S\u00ec. Esportazione CSV su tutti i piani. I tuoi dati, nessun lock-in." },
      { q: "Come funziona il riconoscimento?", a: "Riconoscimento via email. Profilo esistente collegato automaticamente con cronologia completa." },
      { q: "I dati sono conformi al GDPR?", a: "S\u00ec. Archiviati nell'UE (Francoforte), crittografati, cancellabili su richiesta." },
    ],
  },
  de: {
    hero: { badge: "G\u00e4ste-CRM", title: "Kennen Sie Ihre G\u00e4ste. Bevor sie ankommen.", subtitle: "Stammg\u00e4ste erkennen, Aufenthalte personalisieren, Loyalit\u00e4t aufbauen — ohne Tabellen.", cta: "Kostenlos starten", demo: "Demo testen", imgAlt: "G\u00e4ste-CRM mit Profilen und Aufenthaltshistorie" },
    features: { badge: "Was es kann", title: "Jedes Gästedetail, immer griffbereit", items: [
      { title: "Gästeprofile", desc: "Name, E-Mail, Telefon, Sprache, Besuchshistorie. Automatisch aus jeder Buchung erstellt." },
      { title: "Wiederkehrende Gäste erkennen", desc: "Wiederkehrende Gäste werden per E-Mail erkannt. Daten automatisch ausgefüllt." },
      { title: "Aufenthaltshistorie", desc: "Jeder Aufenthalt, jedes Zimmer, Extras und Zahlungen nachverfolgt." },
      { title: "Notizen & Präferenzen", desc: "Private Notizen hinzufügen: \"Katzenallergie\", \"bevorzugt Zimmer 3\". Bei jeder künftigen Buchung sichtbar." },
      { title: "Intelligente Suche & Filter", desc: "Jeden Gast sofort finden — nach Name, E-Mail, Telefon oder Buchungsdatum." },
      { title: "CSV-Export", desc: "Gästeliste jederzeit exportieren. Ihre Daten, Ihre Kontrolle. Kein Lock-in." },
    ]},
    howItWorks: { badge: "In Minuten starten", title: "Null Dateneingabe. Es funktioniert einfach.", steps: [
      { title: "Gäste buchen, CRM füllt sich", desc: "Jede Buchung erstellt oder aktualisiert automatisch ein Gästeprofil." },
      { title: "Das vollständige Bild sehen", desc: "Öffnen Sie einen Gast, um alle Aufenthalte, Nachrichten und Notizen in einer Timeline zu sehen." },
      { title: "Personalisieren & binden", desc: "Nutzen Sie die Gästehistorie für persönliche Kommunikation und Treuerabatte." },
    ]},
    builtFor: { badge: "Für Gastgeber gebaut", title: "Ihre Gäste verdienen es, erinnert zu werden", subtitle: "Ob 2-Zimmer-Pension oder 10-Zimmer-Boutique-Hotel — das CRM passt sich an. Kein Training, kein Setup, keine Extrakosten.", items: [
      { title: "Pensionen mit Stammgästen.", desc: "Treue Gäste erkennen und ihnen das Gefühl geben, zu Hause zu sein." },
      { title: "Mehrsprachige Unterkünfte.", desc: "Die Sprache des Gastes wird automatisch gespeichert." },
      { title: "Gastgeber, die Tabellen hassen.", desc: "Kein Excel, kein Google Sheets. Gästedaten in Ihrem Dashboard." },
      { title: "Wachsende Unterkünfte.", desc: "Von 1 bis 10 Zimmern — das CRM wächst mit Ihnen." },
    ], imgAlt: "Gastgeber prüft Gästeprofile auf einem Tablet" },
    cta: { title: "Verlieren Sie keine Gästedetails mehr zwischen Buchungen.", subtitle: "Jeder Aufenthalt, jede Präferenz, jede Notiz — an einem Ort. Für immer kostenlos für 1 Zimmer.", cta: "Buchungsseite erstellen" },
    faq: [
      { q: "Ist das CRM im kostenlosen Plan enthalten?", a: "Ja. Das Gäste-CRM ist in allen Plänen verfügbar — Free, Pro und Business." },
      { q: "Muss ich Gästedaten manuell eingeben?", a: "Nein. Profile werden automatisch bei jeder Buchung erstellt." },
      { q: "Kann ich meine Gästedaten exportieren?", a: "Ja. CSV-Export ist in allen Plänen verfügbar." },
      { q: "Wie funktioniert die Erkennung wiederkehrender Gäste?", a: "Gäste werden anhand ihrer E-Mail-Adresse erkannt." },
      { q: "Sind die Gästedaten DSGVO-konform?", a: "Ja. Alle Daten werden in der EU gespeichert und verschlüsselt." },
    ],
  },
  fr: {
    hero: { badge: "CRM Clients", title: "Connaissez vos clients. Avant m\u00eame leur arriv\u00e9e.", subtitle: "Reconnaissez les clients de retour, personnalisez les s\u00e9jours, fid\u00e9lisez — sans tableurs.", cta: "Commencer gratuitement", demo: "Essayer la d\u00e9mo", imgAlt: "CRM clients avec profils et historique" },
    features: { badge: "Ce qu'il peut faire", title: "Chaque détail client, toujours à portée de main", items: [
      { title: "Profils clients", desc: "Nom, email, téléphone, langue, historique des visites. Créés automatiquement à chaque réservation." },
      { title: "Détection des clients de retour", desc: "Les clients de retour sont reconnus par email. Infos pré-remplies." },
      { title: "Historique des séjours", desc: "Chaque séjour, chambre, extras et paiement suivi." },
      { title: "Notes et préférences", desc: "Ajoutez des notes privées. Visibles sur chaque future réservation." },
      { title: "Recherche et filtres intelligents", desc: "Trouvez n'importe quel client par nom, email, téléphone ou date." },
      { title: "Export CSV", desc: "Exportez votre liste clients à tout moment. Vos données, votre contrôle." },
    ]},
    howItWorks: { badge: "Commencez en minutes", title: "Zéro saisie de données. Ça fonctionne tout seul.", steps: [
      { title: "Les clients réservent, le CRM se remplit", desc: "Chaque réservation crée ou met à jour automatiquement un profil client." },
      { title: "Voir le tableau complet", desc: "Ouvrez n'importe quel client pour voir tous les séjours et notes dans une timeline." },
      { title: "Personnalisez et fidélisez", desc: "Utilisez l'historique pour personnaliser la communication et transformer les visiteurs en habitués." },
    ]},
    builtFor: { badge: "Conçu pour les hôtes", title: "Vos clients méritent qu'on se souvienne d'eux", subtitle: "Que vous gériez un B&B de 2 chambres ou un hôtel boutique de 10, le CRM s'adapte. Pas de formation, pas de configuration.", items: [
      { title: "B&B avec clients fidèles.", desc: "Reconnaissez les clients loyaux et faites-les se sentir chez eux." },
      { title: "Propriétés multilingues.", desc: "La langue du client est enregistrée automatiquement." },
      { title: "Hôtes qui détestent les tableurs.", desc: "Pas d'Excel. Les données vivent dans votre tableau de bord." },
      { title: "Propriétés en croissance.", desc: "De 1 à 10 chambres, le CRM grandit avec vous." },
    ], imgAlt: "Hôte consultant les profils clients sur tablette" },
    cta: { title: "Arrêtez de perdre les détails clients entre les réservations.", subtitle: "Chaque séjour, chaque préférence, chaque note — au même endroit. Gratuit pour toujours pour 1 chambre.", cta: "Créer votre page de réservation" },
    faq: [
      { q: "Le CRM est-il inclus dans le plan gratuit ?", a: "Oui. Le CRM clients est disponible sur tous les plans." },
      { q: "Dois-je saisir les données manuellement ?", a: "Non. Les profils sont créés automatiquement lors de chaque réservation." },
      { q: "Puis-je exporter mes données clients ?", a: "Oui. L'export CSV est disponible sur tous les plans." },
      { q: "Comment fonctionne la détection des clients de retour ?", a: "Les clients sont reconnus par adresse email." },
      { q: "Les données sont-elles conformes au RGPD ?", a: "Oui. Toutes les données sont stockées dans l'UE et chiffrées." },
    ],
  },
};

const featureIcons = [
  <Users key="users" size={20} className="text-primary" />,
  <UserCheck key="usercheck" size={20} className="text-primary" />,
  <History key="history" size={20} className="text-primary" />,
  <StickyNote key="note" size={20} className="text-primary" />,
  <Search key="search" size={20} className="text-primary" />,
  <Download key="download" size={20} className="text-primary" />,
];

const stepIcons = [
  <ClipboardList key="clipboard" size={24} className="text-primary" />,
  <Sparkles key="sparkles" size={24} className="text-primary" />,
  <Heart key="heart" size={24} className="text-primary" />,
];

const builtForIcons = [
  <BedDouble key="bed" size={18} />,
  <Globe key="globe" size={18} />,
  <FileSpreadsheet key="sheet" size={18} />,
  <TrendingUp key="trend" size={18} />,
];

export function GuestCrmContent({ locale = "en" }: { locale?: Locale }) {
  const t = translations[locale];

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
      <BreadcrumbSchema items={[{ name: "Home", href: "/" }, { name: "Features", href: "/features" }, { name: "Guest CRM", href: "/features/guest-crm" }]} />
      <FeatureSchema name="Guest CRM" description="Guest profiles auto-created from bookings." featureList="Guest profiles, Visit history, Preferences, CSV export" />
      <MarketingNav locale={locale} />

      {/* 1. Hero with BrowserMockup — transparent */}
      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        visual={
          <BrowserMockup url="bedly.io/manager/guests">
            <div className="p-4 bg-background min-h-[300px]">
              {/* Mock guest table */}
              <div className="flex items-center justify-between mb-4">
                <div className="text-sm font-semibold text-foreground">{locale === "it" ? "Ospiti" : locale === "de" ? "Gäste" : locale === "fr" ? "Clients" : "Guests"}</div>
                <div className="flex items-center gap-2">
                  <div className="px-2.5 py-1 bg-muted rounded-lg text-[10px] text-muted-foreground flex items-center gap-1">
                    <Search size={10} />
                    {locale === "it" ? "Cerca..." : locale === "de" ? "Suche..." : locale === "fr" ? "Recherche..." : "Search..."}
                  </div>
                  <div className="px-2.5 py-1 bg-primary/10 text-primary rounded-lg text-[10px] font-medium flex items-center gap-1">
                    <Download size={10} /> CSV
                  </div>
                </div>
              </div>
              <div className="border border-border rounded-lg overflow-hidden">
                <div className="grid grid-cols-[1fr_1fr_80px_60px] gap-0 text-[10px] font-medium text-muted-foreground bg-muted/50 px-3 py-2 border-b border-border">
                  <div>{locale === "it" ? "Nome" : locale === "de" ? "Name" : locale === "fr" ? "Nom" : "Name"}</div>
                  <div>Email</div>
                  <div>{locale === "it" ? "Soggiorni" : locale === "de" ? "Aufenthalte" : locale === "fr" ? "Séjours" : "Stays"}</div>
                  <div>{locale === "it" ? "Lingua" : locale === "de" ? "Sprache" : locale === "fr" ? "Langue" : "Lang"}</div>
                </div>
                {[
                  { name: "Maria Rossi", email: "maria@email.com", stays: 4, lang: "🇮🇹", returning: true },
                  { name: "Hans Weber", email: "hans@email.de", stays: 2, lang: "🇩🇪", returning: true },
                  { name: "Sophie Martin", email: "sophie@email.fr", stays: 1, lang: "🇫🇷", returning: false },
                  { name: "James Wilson", email: "james@email.com", stays: 1, lang: "🇬🇧", returning: false },
                  { name: "Anna Müller", email: "anna@email.de", stays: 3, lang: "🇩🇪", returning: true },
                ].map((guest) => (
                  <div key={guest.name} className="grid grid-cols-[1fr_1fr_80px_60px] gap-0 text-[10px] text-foreground px-3 py-2.5 border-b border-border last:border-0 hover:bg-muted/30">
                    <div className="flex items-center gap-2">
                      <div className="h-5 w-5 rounded-full bg-primary/10 flex items-center justify-center text-[8px] font-bold text-primary">
                        {guest.name.split(" ").map(w => w[0]).join("")}
                      </div>
                      <span className="font-medium">{guest.name}</span>
                      {guest.returning && <span className="text-[8px] bg-success text-success-foreground px-1 rounded">↩</span>}
                    </div>
                    <div className="text-muted-foreground flex items-center">{guest.email}</div>
                    <div className="flex items-center">{guest.stays}</div>
                    <div className="flex items-center">{guest.lang}</div>
                  </div>
                ))}
              </div>
            </div>
          </BrowserMockup>
        }
      >
        <Button size="lg" asChild>
          <a href="/signup">{t.hero.cta}</a>
        </Button>
      </FeatureHero>

      {/* 2. FeatureGrid — bg-muted/50 (built-in) */}
      <FeatureGrid
        badge={t.features.badge}
        title={t.features.title}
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

      {/* 4. Guest profile showcase — bg-muted/50 */}
      <FeatureShowcase
        badge={locale === "it" ? "Profilo ospite" : locale === "de" ? "Gästeprofil" : locale === "fr" ? "Profil client" : "Guest profile"}
        title={locale === "it" ? "Tutto su un ospite, in un colpo d'occhio" : locale === "de" ? "Alles über einen Gast auf einen Blick" : locale === "fr" ? "Tout sur un client, en un coup d'œil" : "Everything about a guest, at a glance"}
        bg="muted"
      >
        <BrowserMockup url="bedly.io/manager/guests/maria-rossi">
          <div className="p-5 bg-background min-h-[260px]">
            <div className="flex items-start gap-4 mb-5">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-base font-bold text-primary">MR</div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <div className="text-sm font-bold text-foreground">Maria Rossi</div>
                  <span className="text-[9px] bg-success text-success-foreground px-1.5 py-0.5 rounded-full font-medium">{locale === "it" ? "Ospite fedele" : locale === "de" ? "Stammgast" : locale === "fr" ? "Client fidèle" : "Returning guest"}</span>
                </div>
                <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1"><Mail size={10} /> maria@email.com</span>
                  <span className="flex items-center gap-1"><Phone size={10} /> +39 333 123 4567</span>
                  <span>🇮🇹 Italiano</span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-3 mb-5">
              {[
                { label: locale === "it" ? "Soggiorni" : locale === "de" ? "Aufenthalte" : locale === "fr" ? "Séjours" : "Stays", value: "4" },
                { label: locale === "it" ? "Valore totale" : locale === "de" ? "Gesamtwert" : locale === "fr" ? "Valeur totale" : "Lifetime value", value: "€1,240" },
                { label: locale === "it" ? "Ultimo soggiorno" : locale === "de" ? "Letzter Aufenthalt" : locale === "fr" ? "Dernier séjour" : "Last stay", value: "Apr 12" },
                { label: locale === "it" ? "Camera preferita" : locale === "de" ? "Lieblingszimmer" : locale === "fr" ? "Chambre préférée" : "Favorite room", value: "Olive Suite" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-lg bg-muted/50 p-2.5 text-center">
                  <div className="text-xs font-bold text-foreground">{stat.value}</div>
                  <div className="text-[9px] text-muted-foreground mt-0.5">{stat.label}</div>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-[10px] font-medium text-muted-foreground mb-2 flex items-center gap-1">
                <StickyNote size={10} /> {locale === "it" ? "Note" : locale === "de" ? "Notizen" : locale === "fr" ? "Notes" : "Notes"}
              </div>
              <div className="text-[11px] text-foreground leading-relaxed">
                {locale === "it" ? "Ospite regolare — preferisce camera 3. Allergica ai gatti. Check-in tardivo di solito verso le 18:00." : locale === "de" ? "Stammgast — bevorzugt Zimmer 3. Katzenallergie. Später Check-in, normalerweise gegen 18 Uhr." : locale === "fr" ? "Cliente régulière — préfère la chambre 3. Allergique aux chats. Check-in tardif vers 18h." : "Regular guest — prefers room 3. Allergic to cats. Late check-in usually around 6 PM."}
              </div>
            </div>
          </div>
        </BrowserMockup>
      </FeatureShowcase>

      {/* 5. Stats — transparent */}
      <FeatureStats
        badge={locale === "it" ? "I numeri" : locale === "de" ? "Die Zahlen" : locale === "fr" ? "Les chiffres" : "By the numbers"}
        items={[
          { value: "0", label: locale === "it" ? "Inserimento dati manuale" : locale === "de" ? "Manuelle Dateneingabe" : locale === "fr" ? "Saisie manuelle" : "Manual data entry" },
          { value: "100%", label: locale === "it" ? "Ospiti tracciati automaticamente" : locale === "de" ? "Gäste automatisch erfasst" : locale === "fr" ? "Clients suivis automatiquement" : "Guests tracked automatically" },
          { value: "1-click", label: locale === "it" ? "Esportazione CSV" : locale === "de" ? "CSV-Export" : locale === "fr" ? "Export CSV" : "CSV export" },
        ]}
        bg="default"
      />

      {/* 6. BuiltFor — bg-muted/50 (built-in) */}
      <FeatureBuiltFor
        badge={t.builtFor.badge}
        title={t.builtFor.title}
        subtitle={t.builtFor.subtitle}
        image="/images/host-managing.jpg"
        imageAlt={t.builtFor.imgAlt}
        items={t.builtFor.items.map((item, i) => ({
          icon: builtForIcons[i],
          title: item.title,
          desc: item.desc,
        }))}
      />

      {/* 7. CTA → FAQ dark → Footer */}
      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.cta, href: "/signup" }}
      />

      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </main>
  );
}
