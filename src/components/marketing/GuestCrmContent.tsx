"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FadeIn } from "@/components/marketing/FadeIn";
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
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; imgAlt: string };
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
      subtitle: "Every booking, preference, and message in one place. Recognize returning guests automatically, personalize their stay, and build loyalty — without spreadsheets or extra tools.",
      cta: "Start free",
      imgAlt: "Guest CRM showing guest profiles, stay history, and notes",
    },
    features: {
      badge: "What it can do",
      title: "Every guest detail, always at hand",
      items: [
        { title: "Guest profiles", desc: "Name, email, phone, language, visit history. Built automatically from every booking." },
        { title: "Returning guest detection", desc: "Returning guests are recognized by email. Info auto-filled, past stays visible at a glance." },
        { title: "Stay history", desc: "Every stay, room, extras, and payment tracked. See lifetime value per guest." },
        { title: "Notes & preferences", desc: "Add private notes: \"allergic to cats\", \"prefers room 3\", \"late check-in\". Visible on every future booking." },
        { title: "Smart search & filters", desc: "Find any guest instantly by name, email, phone, or booking date. Filter by visit count, language, or channel." },
        { title: "CSV export", desc: "Export your guest list anytime. Your data, your control. No lock-in." },
      ],
    },
    howItWorks: {
      badge: "Get started in minutes",
      title: "Zero data entry. It just works.",
      steps: [
        { title: "Guests book, CRM fills", desc: "Every booking creates or updates a guest profile automatically. Zero manual data entry." },
        { title: "See the full picture", desc: "Open any guest to see all stays, messages, documents, and notes in one timeline." },
        { title: "Personalize & retain", desc: "Use guest history to personalize communication, offer loyalty discounts, and turn one-time visitors into regulars." },
      ],
    },
    builtFor: {
      badge: "Built for hosts",
      title: "Your guests deserve to be remembered",
      subtitle: "Whether you run a 2-room B&B or a 10-room boutique hotel, the CRM adapts to you. No training, no setup, no extra cost.",
      items: [
        { title: "B&Bs with returning guests.", desc: "Recognize loyal guests and make them feel at home before they arrive." },
        { title: "Multi-language properties.", desc: "Guest language is stored automatically. Communicate in their preferred language." },
        { title: "Hosts who hate spreadsheets.", desc: "No Excel, no Google Sheets. Guest data lives in your dashboard, always up to date." },
        { title: "Growing properties.", desc: "From 1 to 10 rooms, the CRM scales with you. Free plan included." },
      ],
      imgAlt: "Host reviewing guest profiles on a tablet",
    },
    cta: { title: "Stop losing guest details between bookings.", subtitle: "Every stay, every preference, every note — in one place. Free forever for 1 room. No credit card required.", cta: "Create your booking page" },
    faq: [
      { q: "Is the CRM included in the free plan?", a: "Yes. Guest CRM is available on all plans — Free, Pro, and Business. You get full access to guest profiles, search, notes, and CSV export." },
      { q: "Do I need to enter guest data manually?", a: "No. Guest profiles are created automatically when a booking is made. Name, email, phone, and language are pulled from the booking form. Returning guests are matched by email." },
      { q: "Can I export my guest data?", a: "Yes. CSV export is available on all plans. You can download your full guest list anytime. Your data belongs to you — no lock-in." },
      { q: "How does returning guest detection work?", a: "Guests are matched by email address. When a returning guest books, their existing profile is linked automatically. You can see their full stay history, past notes, and preferences." },
      { q: "Is guest data GDPR compliant?", a: "Yes. All data is stored in the EU (Frankfurt, Germany), encrypted in transit and at rest, and deletable on request. Bedly complies with GDPR and the Swiss nFADP." },
    ],
  },
  it: {
    hero: {
      badge: "CRM Ospiti",
      title: "Conosci i tuoi ospiti. Prima ancora che arrivino.",
      subtitle: "Ogni prenotazione, preferenza e messaggio in un unico posto. Riconosci gli ospiti di ritorno automaticamente, personalizza il loro soggiorno e costruisci fedeltà — senza fogli di calcolo.",
      cta: "Inizia gratis",
      imgAlt: "CRM ospiti con profili, cronologia soggiorni e note",
    },
    features: {
      badge: "Cosa può fare",
      title: "Ogni dettaglio degli ospiti, sempre a portata di mano",
      items: [
        { title: "Profili ospiti", desc: "Nome, email, telefono, lingua, cronologia visite. Creati automaticamente da ogni prenotazione." },
        { title: "Riconoscimento ospiti di ritorno", desc: "Gli ospiti di ritorno vengono riconosciuti tramite email. Dati auto-compilati, soggiorni passati visibili a colpo d'occhio." },
        { title: "Cronologia soggiorni", desc: "Ogni soggiorno, camera, extra e pagamento tracciato. Vedi il valore totale per ospite." },
        { title: "Note e preferenze", desc: "Aggiungi note private: \"allergico ai gatti\", \"preferisce camera 3\", \"check-in tardivo\". Visibili su ogni futura prenotazione." },
        { title: "Ricerca e filtri smart", desc: "Trova qualsiasi ospite per nome, email, telefono o data. Filtra per numero visite, lingua o canale." },
        { title: "Esportazione CSV", desc: "Esporta la tua lista ospiti in qualsiasi momento. I tuoi dati, il tuo controllo. Nessun lock-in." },
      ],
    },
    howItWorks: {
      badge: "Inizia in pochi minuti",
      title: "Zero inserimento dati. Funziona e basta.",
      steps: [
        { title: "Gli ospiti prenotano, il CRM si compila", desc: "Ogni prenotazione crea o aggiorna automaticamente un profilo ospite. Zero inserimento manuale." },
        { title: "Vedi il quadro completo", desc: "Apri qualsiasi ospite per vedere tutti i soggiorni, messaggi, documenti e note in un'unica timeline." },
        { title: "Personalizza e fidelizza", desc: "Usa la cronologia per personalizzare la comunicazione, offrire sconti fedeltà e trasformare visitatori occasionali in abituali." },
      ],
    },
    builtFor: {
      badge: "Pensato per gli host",
      title: "I tuoi ospiti meritano di essere ricordati",
      subtitle: "Che tu gestisca un B&B con 2 camere o un boutique hotel con 10, il CRM si adatta a te. Nessun addestramento, nessun setup, nessun costo extra.",
      items: [
        { title: "B&B con ospiti di ritorno.", desc: "Riconosci gli ospiti fedeli e falli sentire a casa prima ancora che arrivino." },
        { title: "Strutture multilingue.", desc: "La lingua dell'ospite viene salvata automaticamente. Comunica nella loro lingua preferita." },
        { title: "Host che odiano i fogli di calcolo.", desc: "Niente Excel, niente Google Sheets. I dati degli ospiti vivono nella tua dashboard, sempre aggiornati." },
        { title: "Strutture in crescita.", desc: "Da 1 a 10 camere, il CRM cresce con te. Piano gratuito incluso." },
      ],
      imgAlt: "Host che consulta i profili ospiti su tablet",
    },
    cta: { title: "Smetti di perdere i dettagli degli ospiti tra una prenotazione e l'altra.", subtitle: "Ogni soggiorno, ogni preferenza, ogni nota — in un unico posto. Gratis per sempre per 1 camera. Nessuna carta di credito.", cta: "Crea la tua pagina di prenotazione" },
    faq: [
      { q: "Il CRM è incluso nel piano gratuito?", a: "Sì. Il CRM ospiti è disponibile su tutti i piani — Free, Pro e Business. Hai accesso completo a profili, ricerca, note ed esportazione CSV." },
      { q: "Devo inserire i dati degli ospiti manualmente?", a: "No. I profili vengono creati automaticamente quando viene fatta una prenotazione. Nome, email, telefono e lingua vengono presi dal modulo di prenotazione. Gli ospiti di ritorno vengono riconosciuti tramite email." },
      { q: "Posso esportare i dati degli ospiti?", a: "Sì. L'esportazione CSV è disponibile su tutti i piani. Puoi scaricare la tua lista ospiti completa in qualsiasi momento. I tuoi dati sono tuoi — nessun lock-in." },
      { q: "Come funziona il riconoscimento degli ospiti di ritorno?", a: "Gli ospiti vengono riconosciuti tramite indirizzo email. Quando un ospite di ritorno prenota, il suo profilo esistente viene collegato automaticamente. Puoi vedere la cronologia completa dei soggiorni, note e preferenze." },
      { q: "I dati degli ospiti sono conformi al GDPR?", a: "Sì. Tutti i dati sono archiviati nell'UE (Francoforte, Germania), crittografati in transito e a riposo, e cancellabili su richiesta. Bedly è conforme al GDPR e alla nFADP svizzera." },
    ],
  },
  de: {
    hero: {
      badge: "Gäste-CRM",
      title: "Kennen Sie Ihre Gäste. Bevor sie ankommen.",
      subtitle: "Jede Buchung, Präferenz und Nachricht an einem Ort. Wiederkehrende Gäste automatisch erkennen, ihren Aufenthalt personalisieren und Loyalität aufbauen — ohne Tabellen oder Zusatztools.",
      cta: "Kostenlos starten",
      imgAlt: "Gäste-CRM mit Profilen, Aufenthaltshistorie und Notizen",
    },
    features: {
      badge: "Was es kann",
      title: "Jedes Gästedetail, immer griffbereit",
      items: [
        { title: "Gästeprofile", desc: "Name, E-Mail, Telefon, Sprache, Besuchshistorie. Automatisch aus jeder Buchung erstellt." },
        { title: "Wiederkehrende Gäste erkennen", desc: "Wiederkehrende Gäste werden per E-Mail erkannt. Daten automatisch ausgefüllt, vergangene Aufenthalte auf einen Blick." },
        { title: "Aufenthaltshistorie", desc: "Jeder Aufenthalt, jedes Zimmer, Extras und Zahlungen nachverfolgt. Lebenszeitwert pro Gast einsehen." },
        { title: "Notizen & Präferenzen", desc: "Private Notizen hinzufügen: \"Katzenallergie\", \"bevorzugt Zimmer 3\", \"später Check-in\". Bei jeder künftigen Buchung sichtbar." },
        { title: "Intelligente Suche & Filter", desc: "Jeden Gast sofort finden — nach Name, E-Mail, Telefon oder Buchungsdatum. Filtern nach Besuchszahl, Sprache oder Kanal." },
        { title: "CSV-Export", desc: "Gästeliste jederzeit exportieren. Ihre Daten, Ihre Kontrolle. Kein Lock-in." },
      ],
    },
    howItWorks: {
      badge: "In Minuten starten",
      title: "Null Dateneingabe. Es funktioniert einfach.",
      steps: [
        { title: "Gäste buchen, CRM füllt sich", desc: "Jede Buchung erstellt oder aktualisiert automatisch ein Gästeprofil. Null manuelle Eingabe." },
        { title: "Das vollständige Bild sehen", desc: "Öffnen Sie einen Gast, um alle Aufenthalte, Nachrichten, Dokumente und Notizen in einer Timeline zu sehen." },
        { title: "Personalisieren & binden", desc: "Nutzen Sie die Gästehistorie für persönliche Kommunikation, Treuerabatte und machen Sie Einmalgäste zu Stammgästen." },
      ],
    },
    builtFor: {
      badge: "Für Gastgeber gebaut",
      title: "Ihre Gäste verdienen es, erinnert zu werden",
      subtitle: "Ob Sie eine 2-Zimmer-Pension oder ein 10-Zimmer-Boutique-Hotel betreiben — das CRM passt sich an. Kein Training, kein Setup, keine Extrakosten.",
      items: [
        { title: "Pensionen mit Stammgästen.", desc: "Treue Gäste erkennen und ihnen das Gefühl geben, zu Hause zu sein — bevor sie ankommen." },
        { title: "Mehrsprachige Unterkünfte.", desc: "Die Sprache des Gastes wird automatisch gespeichert. Kommunizieren Sie in der bevorzugten Sprache." },
        { title: "Gastgeber, die Tabellen hassen.", desc: "Kein Excel, kein Google Sheets. Gästedaten leben in Ihrem Dashboard, immer aktuell." },
        { title: "Wachsende Unterkünfte.", desc: "Von 1 bis 10 Zimmern — das CRM wächst mit Ihnen. Kostenloser Plan inklusive." },
      ],
      imgAlt: "Gastgeber prüft Gästeprofile auf einem Tablet",
    },
    cta: { title: "Verlieren Sie keine Gästedetails mehr zwischen Buchungen.", subtitle: "Jeder Aufenthalt, jede Präferenz, jede Notiz — an einem Ort. Für immer kostenlos für 1 Zimmer. Keine Kreditkarte.", cta: "Buchungsseite erstellen" },
    faq: [
      { q: "Ist das CRM im kostenlosen Plan enthalten?", a: "Ja. Das Gäste-CRM ist in allen Plänen verfügbar — Free, Pro und Business. Voller Zugang zu Profilen, Suche, Notizen und CSV-Export." },
      { q: "Muss ich Gästedaten manuell eingeben?", a: "Nein. Profile werden automatisch bei jeder Buchung erstellt. Name, E-Mail, Telefon und Sprache werden aus dem Buchungsformular übernommen. Wiederkehrende Gäste werden per E-Mail erkannt." },
      { q: "Kann ich meine Gästedaten exportieren?", a: "Ja. CSV-Export ist in allen Plänen verfügbar. Sie können Ihre vollständige Gästeliste jederzeit herunterladen. Ihre Daten gehören Ihnen — kein Lock-in." },
      { q: "Wie funktioniert die Erkennung wiederkehrender Gäste?", a: "Gäste werden anhand ihrer E-Mail-Adresse erkannt. Wenn ein wiederkehrender Gast bucht, wird sein bestehendes Profil automatisch verknüpft. Sie sehen die vollständige Aufenthaltshistorie, Notizen und Präferenzen." },
      { q: "Sind die Gästedaten DSGVO-konform?", a: "Ja. Alle Daten werden in der EU (Frankfurt, Deutschland) gespeichert, bei der Übertragung und im Ruhezustand verschlüsselt und auf Anfrage löschbar. Bedly ist DSGVO- und nFADP-konform." },
    ],
  },
  fr: {
    hero: {
      badge: "CRM Clients",
      title: "Connaissez vos clients. Avant même leur arrivée.",
      subtitle: "Chaque réservation, préférence et message en un seul endroit. Reconnaissez automatiquement les clients de retour, personnalisez leur séjour et fidélisez — sans tableurs ni outils supplémentaires.",
      cta: "Commencer gratuitement",
      imgAlt: "CRM clients avec profils, historique des séjours et notes",
    },
    features: {
      badge: "Ce qu'il peut faire",
      title: "Chaque détail client, toujours à portée de main",
      items: [
        { title: "Profils clients", desc: "Nom, email, téléphone, langue, historique des visites. Créés automatiquement à chaque réservation." },
        { title: "Détection des clients de retour", desc: "Les clients de retour sont reconnus par email. Infos pré-remplies, séjours passés visibles en un coup d'oeil." },
        { title: "Historique des séjours", desc: "Chaque séjour, chambre, extras et paiement suivi. Voir la valeur à vie par client." },
        { title: "Notes et préférences", desc: "Ajoutez des notes privées : \"allergique aux chats\", \"préfère chambre 3\", \"check-in tardif\". Visibles sur chaque future réservation." },
        { title: "Recherche et filtres intelligents", desc: "Trouvez n'importe quel client par nom, email, téléphone ou date. Filtrez par nombre de visites, langue ou canal." },
        { title: "Export CSV", desc: "Exportez votre liste clients à tout moment. Vos données, votre contrôle. Aucun verrouillage." },
      ],
    },
    howItWorks: {
      badge: "Commencez en minutes",
      title: "Zéro saisie de données. Ça fonctionne tout seul.",
      steps: [
        { title: "Les clients réservent, le CRM se remplit", desc: "Chaque réservation crée ou met à jour automatiquement un profil client. Zéro saisie manuelle." },
        { title: "Voir le tableau complet", desc: "Ouvrez n'importe quel client pour voir tous les séjours, messages, documents et notes dans une timeline." },
        { title: "Personnalisez et fidélisez", desc: "Utilisez l'historique pour personnaliser la communication, offrir des réductions fidélité et transformer les visiteurs occasionnels en habitués." },
      ],
    },
    builtFor: {
      badge: "Conçu pour les hôtes",
      title: "Vos clients méritent qu'on se souvienne d'eux",
      subtitle: "Que vous gériez un B&B de 2 chambres ou un hôtel boutique de 10, le CRM s'adapte à vous. Pas de formation, pas de configuration, pas de coût supplémentaire.",
      items: [
        { title: "B&B avec clients fidèles.", desc: "Reconnaissez les clients loyaux et faites-les se sentir chez eux avant même leur arrivée." },
        { title: "Propriétés multilingues.", desc: "La langue du client est enregistrée automatiquement. Communiquez dans leur langue préférée." },
        { title: "Hôtes qui détestent les tableurs.", desc: "Pas d'Excel, pas de Google Sheets. Les données clients vivent dans votre tableau de bord, toujours à jour." },
        { title: "Propriétés en croissance.", desc: "De 1 à 10 chambres, le CRM grandit avec vous. Plan gratuit inclus." },
      ],
      imgAlt: "Hôte consultant les profils clients sur tablette",
    },
    cta: { title: "Arrêtez de perdre les détails clients entre les réservations.", subtitle: "Chaque séjour, chaque préférence, chaque note — au même endroit. Gratuit pour toujours pour 1 chambre. Aucune carte de crédit.", cta: "Créer votre page de réservation" },
    faq: [
      { q: "Le CRM est-il inclus dans le plan gratuit ?", a: "Oui. Le CRM clients est disponible sur tous les plans — Free, Pro et Business. Accès complet aux profils, recherche, notes et export CSV." },
      { q: "Dois-je saisir les données manuellement ?", a: "Non. Les profils sont créés automatiquement lors de chaque réservation. Nom, email, téléphone et langue sont récupérés du formulaire. Les clients de retour sont reconnus par email." },
      { q: "Puis-je exporter mes données clients ?", a: "Oui. L'export CSV est disponible sur tous les plans. Téléchargez votre liste clients complète à tout moment. Vos données vous appartiennent — aucun verrouillage." },
      { q: "Comment fonctionne la détection des clients de retour ?", a: "Les clients sont reconnus par adresse email. Quand un client de retour réserve, son profil existant est lié automatiquement. Vous voyez l'historique complet des séjours, notes et préférences." },
      { q: "Les données clients sont-elles conformes au RGPD ?", a: "Oui. Toutes les données sont stockées dans l'UE (Francfort, Allemagne), chiffrées en transit et au repos, et supprimables sur demande. Bedly est conforme au RGPD et à la nFADP suisse." },
    ],
  },
};

const featureIcons = [Users, UserCheck, History, StickyNote, Search, Download];
const stepIcons = [ClipboardList, Sparkles, Heart];
const builtForIcons = [BedDouble, Globe, FileSpreadsheet, TrendingUp];

export function GuestCrmContent({ locale = "en" }: { locale?: Locale }) {
  const t = translations[locale];

  return (
    <div className="min-h-screen bg-background">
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

      {/* Hero — 2 columns like other feature pages */}
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <FadeIn>
            <p className="text-sm font-semibold text-primary mb-3">{t.hero.badge}</p>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
              {t.hero.title}
            </h1>
            <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-lg">
              {t.hero.subtitle}
            </p>
            <div className="mt-10">
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <a href="/signup">{t.hero.cta}</a>
              </Button>
            </div>
          </FadeIn>

          <FadeIn delay={200}>
            <img
              src="https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=900&q=80&auto=format&fit=crop"
              alt={t.hero.imgAlt}
              className="w-full max-w-none rounded-xl shadow-xl ring-1 ring-border object-cover h-[300px] sm:h-[400px] lg:h-[500px]"
            />
          </FadeIn>
        </div>
      </section>

      {/* Features grid — muted background */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{t.features.badge}</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
            {t.features.title}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {t.features.items.map((f, i) => {
              const Icon = featureIcons[i];
              return (
                <FadeIn key={f.title} delay={i * 100} className="h-full">
                  <Card className="h-full">
                    <CardContent className="p-6 space-y-3 h-full">
                      <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Icon size={20} className="text-primary" />
                      </div>
                      <h3 className="font-bold text-foreground">{f.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                    </CardContent>
                  </Card>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works — white background */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{t.howItWorks.badge}</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
            {t.howItWorks.title}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {t.howItWorks.steps.map((s, i) => {
              const Icon = stepIcons[i];
              return (
                <FadeIn key={s.title} delay={i * 150}>
                  <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                    <Icon size={24} className="text-primary" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{s.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* Built for hosts — muted background */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <FadeIn>
              <p className="text-sm font-semibold text-primary mb-3">{t.builtFor.badge}</p>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
                {t.builtFor.title}
              </h2>
              <p className="mt-6 text-base text-muted-foreground leading-relaxed">
                {t.builtFor.subtitle}
              </p>

              <div className="mt-10 space-y-6">
                {t.builtFor.items.map((f, i) => {
                  const Icon = builtForIcons[i];
                  return (
                    <div key={f.title} className="relative pl-9">
                      <Icon size={18} className="absolute top-1 left-0 text-primary" aria-hidden="true" />
                      <span className="font-semibold text-foreground">{f.title}</span>{" "}
                      <span className="text-muted-foreground">{f.desc}</span>
                    </div>
                  );
                })}
              </div>
            </FadeIn>

            <FadeIn delay={200}>
              <img
                src="https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=900&q=80&auto=format&fit=crop"
                alt={t.builtFor.imgAlt}
                className="w-full max-w-none rounded-xl shadow-xl ring-1 ring-border object-cover h-[300px] sm:h-[400px] lg:h-[500px]"
              />
            </FadeIn>
          </div>
        </div>
      </section>

      {/* CTA — dark */}
      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.cta, href: "/signup" }}
      />

      {/* FAQ — dark */}
      <MarketingFaq items={t.faq} dark />

      <MarketingFooter locale={locale} />
    </div>
  );
}
