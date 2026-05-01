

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
import { FeatureComparison } from "@/components/ui/feature-comparison";
import { BrowserMockup } from "@/components/ui/device-mockup";
import { FeatureStats } from "@/components/ui/feature-stats";
import {
  UserPlus,
  ShieldCheck,
  Bot,
  MessageCircle,
  History,
  Bell,
  Mail,
  Users,
  Heart,
  BedDouble,
  Brush,
  UserCog,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";

type Locale = "en" | "it" | "de" | "fr";

const translations: Record<Locale, {
  hero: { badge: string; title: string; subtitle: string; cta: string; demo: string; imgAlt: string };
  features: { badge: string; title: string; items: { title: string; desc: string }[] };
  howItWorks: { badge: string; title: string; steps: { title: string; desc: string }[] };
  comparison: { badge: string; title: string; before: { title: string; items: string[] }; after: { title: string; items: string[] } };
  showcase: { badge: string; title: string; members: { name: string; role: string; task: string }[]; invite: string; active: string };
  stats: { badge: string; items: { value: string; label: string }[] };
  builtFor: { badge: string; title: string; subtitle: string; items: { title: string; desc: string }[]; imgAlt: string };
  cta: { title: string; subtitle: string; cta: string };
  faq: { q: string; a: string }[];
}> = {
  en: {
    hero: {
      badge: "Team",
      title: "Run your B&B as a team. Not alone.",
      subtitle: "Invite your team, assign tasks, and control access. AI coordinates everything.",
      cta: "Start free",
      demo: "Try the demo",
      imgAlt: "Team collaborating on a B&B dashboard",
    },
    features: {
      badge: "What it can do",
      title: "Your team, organized and in sync",
      items: [
        { title: "Invite in 30 seconds", desc: "Add members by email. Credentials sent automatically." },
        { title: "Role-based access", desc: "Managers see all. Collaborators see tasks only." },
        { title: "AI task assignment", desc: "AI creates and assigns tasks when bookings arrive." },
        { title: "Shared inbox", desc: "Same guest messages, AI-suggested replies for everyone." },
        { title: "Activity timeline", desc: "See who did what and when." },
        { title: "Team notifications", desc: "Right task, right person, right time." },
      ],
    },
    howItWorks: {
      badge: "Get started in minutes",
      title: "Three steps to a coordinated team",
      steps: [
        { title: "Invite your team", desc: "Enter name, email, role. Credentials sent automatically." },
        { title: "Assign roles", desc: "Manager (full access) or Collaborator (tasks only)." },
        { title: "Let AI coordinate", desc: "AI creates tasks, assigns them, notifies the right person." },
      ],
    },
    comparison: {
      badge: "Why a team?",
      title: "Solo vs team",
      before: { title: "Solo", items: ["Everything depends on you — check-in, cleaning, messages", "If you're sick, nobody manages the property", "Missed messages while you're busy", "No visibility on room status"] },
      after: { title: "With a team", items: ["Tasks distributed — everyone has their role", "The property runs even without you", "Shared inbox — no message lost", "Room status updated in real-time"] },
    },
    showcase: {
      badge: "See it in action",
      title: "Manage your team from the dashboard",
      members: [
        { name: "Giuseppe Galati", role: "Manager", task: "Review bookings" },
        { name: "Elena Rossi", role: "Collaborator", task: "Clean Olive Suite" },
        { name: "Marco Bianchi", role: "Collaborator", task: "Fix A/C Lavender Room" },
      ],
      invite: "Invite",
      active: "Active",
    },
    stats: {
      badge: "By the numbers",
      items: [
        { value: "30s", label: "To invite a member" },
        { value: "2", label: "Roles available" },
        { value: "5", label: "Max members (Business)" },
      ],
    },
    builtFor: {
      badge: "Built for hosts",
      title: "Stop doing everything alone",
      subtitle: "Whether you\u2019re a family operation or a growing business, Bedly\u2019s team features adapt to your workflow. No training needed.",
      items: [
        { title: "Family-run B&Bs.", desc: "Everyone on the same page, different roles." },
        { title: "B&Bs with cleaning staff.", desc: "Cleaners see only their tasks and mark rooms ready." },
        { title: "Property managers with assistants.", desc: "Delegate tasks without giving access to finances." },
        { title: "Growing properties.", desc: "Free: 1. Pro: 2. Business: 5 members." },
      ],
      imgAlt: "Small team managing a B&B together",
    },
    cta: { title: "Your team is one invite away.", subtitle: "Invite your first team member today. Included in Pro and Business plans.", cta: "Start free" },
    faq: [
      { q: "How many team members can I add?", a: "Free: 1. Pro: 2. Business: 5." },
      { q: "What can collaborators see?", a: "Tasks and settings only. No bookings, revenue, or billing." },
      { q: "Do team members need to pay?", a: "No. Members are included in your plan." },
      { q: "Can I remove a team member?", a: "Yes, instantly. Access revoked immediately." },
      { q: "Does AI really assign tasks automatically?", a: "Yes. On confirmed bookings, Bedly creates and assigns tasks to available members." },
    ],
  },
  it: {
    hero: {
      badge: "Team",
      title: "Gestisci il tuo B&B in squadra. Non da solo.",
      subtitle: "Invita il team, assegna compiti e controlla gli accessi. L'AI coordina tutto.",
      cta: "Inizia gratis",
      demo: "Prova la demo",
      imgAlt: "Team che collabora sulla dashboard del B&B",
    },
    features: {
      badge: "Cosa pu\u00f2 fare",
      title: "Il tuo team, organizzato e sincronizzato",
      items: [
        { title: "Invito in 30 secondi", desc: "Aggiungi membri via email. Credenziali inviate automaticamente." },
        { title: "Accesso basato sui ruoli", desc: "Manager vedono tutto. Collaboratori solo attivit\u00e0." },
        { title: "Assegnazione attivit\u00e0 con AI", desc: "L'AI crea e assegna compiti quando arrivano prenotazioni." },
        { title: "Inbox condivisa", desc: "Stessi messaggi, risposte AI suggerite per tutti." },
        { title: "Timeline attivit\u00e0", desc: "Vedi chi ha fatto cosa e quando." },
        { title: "Notifiche team", desc: "Compito giusto, persona giusta, momento giusto." },
      ],
    },
    howItWorks: {
      badge: "Inizia in pochi minuti",
      title: "Tre passi per un team coordinato",
      steps: [
        { title: "Invita il tuo team", desc: "Nome, email, ruolo. Credenziali inviate automaticamente." },
        { title: "Assegna i ruoli", desc: "Manager (accesso completo) o Collaboratore (solo attivit\u00e0)." },
        { title: "Lascia coordinare l'AI", desc: "L'AI crea compiti, li assegna e notifica la persona giusta." },
      ],
    },
    comparison: {
      badge: "Perch\u00e9 un team?",
      title: "Da solo vs in squadra",
      before: { title: "Da solo", items: ["Tutto dipende da te \u2014 check-in, pulizie, messaggi", "Se sei malato, nessuno gestisce la struttura", "Messaggi persi mentre sei occupato", "Nessuna visibilit\u00e0 sullo stato delle camere"] },
      after: { title: "Con il team", items: ["Compiti distribuiti \u2014 ognuno ha il suo ruolo", "La struttura funziona anche senza di te", "Inbox condivisa \u2014 nessun messaggio perso", "Status camere aggiornato in tempo reale"] },
    },
    showcase: {
      badge: "Vedi in azione",
      title: "Gestisci il tuo team dalla dashboard",
      members: [
        { name: "Giuseppe Galati", role: "Manager", task: "Revisione prenotazioni" },
        { name: "Elena Rossi", role: "Collaboratore", task: "Pulire Suite Olivo" },
        { name: "Marco Bianchi", role: "Collaboratore", task: "Riparare A/C Lavanda" },
      ],
      invite: "Invita",
      active: "Attivo",
    },
    stats: {
      badge: "I numeri",
      items: [
        { value: "30s", label: "Per invitare un membro" },
        { value: "2", label: "Ruoli disponibili" },
        { value: "5", label: "Max membri (Business)" },
      ],
    },
    builtFor: {
      badge: "Pensato per gli host",
      title: "Smetti di fare tutto da solo",
      subtitle: "Che tu sia un\u2019attivit\u00e0 familiare o un business in crescita, le funzioni team di Bedly si adattano al tuo flusso di lavoro.",
      items: [
        { title: "B&B a conduzione familiare.", desc: "Tutti sulla stessa pagina, ruoli diversi." },
        { title: "B&B con staff di pulizia.", desc: "Addetti vedono solo i loro compiti e segnano le camere pronte." },
        { title: "Property manager con assistenti.", desc: "Delega compiti senza dare accesso alle finanze." },
        { title: "Strutture in crescita.", desc: "Free: 1. Pro: 2. Business: 5 membri." },
      ],
      imgAlt: "Piccolo team che gestisce un B&B insieme",
    },
    cta: { title: "Il tuo team è a un invito di distanza.", subtitle: "Invita il tuo primo membro del team oggi. Incluso nei piani Pro e Business.", cta: "Inizia gratis" },
    faq: [
      { q: "Quanti membri del team posso aggiungere?", a: "Free: 1. Pro: 2. Business: 5." },
      { q: "Cosa possono vedere i collaboratori?", a: "Solo attivit\u00e0 e impostazioni. Niente prenotazioni, ricavi o fatturazione." },
      { q: "I membri del team devono pagare?", a: "No. Sono inclusi nel tuo piano." },
      { q: "Posso rimuovere un membro del team?", a: "S\u00ec, immediatamente. Accesso revocato subito." },
      { q: "L'AI assegna davvero le attivit\u00e0 automaticamente?", a: "S\u00ec. Alla conferma, Bedly crea e assegna compiti ai membri disponibili." },
    ],
  },
  de: {
    hero: {
      badge: "Team",
      title: "F\u00fchren Sie Ihre Pension als Team. Nicht allein.",
      subtitle: "Team einladen, Aufgaben zuweisen, Zugang kontrollieren. KI koordiniert alles.",
      cta: "Kostenlos starten",
      demo: "Demo testen",
      imgAlt: "Team arbeitet gemeinsam am Pensions-Dashboard",
    },
    features: {
      badge: "Was es kann",
      title: "Ihr Team, organisiert und synchron",
      items: [
        { title: "Einladung in 30 Sekunden", desc: "Mitglieder per E-Mail hinzuf\u00fcgen. Zugangsdaten automatisch." },
        { title: "Rollenbasierter Zugang", desc: "Manager sehen alles. Mitarbeiter nur Aufgaben." },
        { title: "KI-Aufgabenzuweisung", desc: "KI erstellt und weist Aufgaben bei Buchungen zu." },
        { title: "Gemeinsamer Posteingang", desc: "Gleiche Nachrichten, KI-Antwortvorschl\u00e4ge f\u00fcr alle." },
        { title: "Aktivit\u00e4ts-Timeline", desc: "Sehen Sie, wer was wann getan hat." },
        { title: "Team-Benachrichtigungen", desc: "Richtige Aufgabe, richtige Person, richtiger Zeitpunkt." },
      ],
    },
    howItWorks: {
      badge: "In Minuten starten",
      title: "Drei Schritte zum koordinierten Team",
      steps: [
        { title: "Team einladen", desc: "Name, E-Mail, Rolle. Zugangsdaten automatisch gesendet." },
        { title: "Rollen zuweisen", desc: "Manager (Vollzugriff) oder Mitarbeiter (nur Aufgaben)." },
        { title: "KI koordinieren lassen", desc: "KI erstellt Aufgaben, weist sie zu, benachrichtigt die richtige Person." },
      ],
    },
    comparison: {
      badge: "Warum ein Team?",
      title: "Allein vs im Team",
      before: { title: "Allein", items: ["Alles h\u00e4ngt von Ihnen ab \u2014 Check-in, Reinigung, Nachrichten", "Wenn Sie krank sind, k\u00fcmmert sich niemand", "Verpasste Nachrichten, wenn Sie besch\u00e4ftigt sind", "Keine \u00dcbersicht \u00fcber den Zimmerstatus"] },
      after: { title: "Mit Team", items: ["Aufgaben verteilt \u2014 jeder hat seine Rolle", "Die Unterkunft l\u00e4uft auch ohne Sie", "Gemeinsamer Posteingang \u2014 keine verpassten Nachrichten", "Zimmerstatus in Echtzeit aktualisiert"] },
    },
    showcase: {
      badge: "In Aktion sehen",
      title: "Verwalten Sie Ihr Team vom Dashboard",
      members: [
        { name: "Giuseppe Galati", role: "Manager", task: "Buchungen pr\u00fcfen" },
        { name: "Elena Rossi", role: "Mitarbeiter", task: "Olive Suite reinigen" },
        { name: "Marco Bianchi", role: "Mitarbeiter", task: "Klimaanlage Lavender" },
      ],
      invite: "Einladen",
      active: "Aktiv",
    },
    stats: {
      badge: "Die Zahlen",
      items: [
        { value: "30s", label: "Um ein Mitglied einzuladen" },
        { value: "2", label: "Verf\u00fcgbare Rollen" },
        { value: "5", label: "Max Mitglieder (Business)" },
      ],
    },
    builtFor: {
      badge: "F\u00fcr Gastgeber gebaut",
      title: "H\u00f6ren Sie auf, alles allein zu machen",
      subtitle: "Ob Familienbetrieb oder wachsendes Unternehmen \u2014 Bedlys Team-Funktionen passen sich Ihrem Arbeitsablauf an.",
      items: [
        { title: "Familienpensionen.", desc: "Alle auf dem gleichen Stand, verschiedene Rollen." },
        { title: "Pensionen mit Reinigungspersonal.", desc: "Reinigungskr\u00e4fte sehen nur ihre Aufgaben und markieren Zimmer fertig." },
        { title: "Verwalter mit Assistenten.", desc: "Aufgaben delegieren ohne Zugang zu Finanzen." },
        { title: "Wachsende Unterk\u00fcnfte.", desc: "Free: 1. Pro: 2. Business: 5 Mitglieder." },
      ],
      imgAlt: "Kleines Team verwaltet eine Pension gemeinsam",
    },
    cta: { title: "Ihr Team ist nur eine Einladung entfernt.", subtitle: "Laden Sie heute Ihr erstes Teammitglied ein. In Pro- und Business-Pl\u00e4nen enthalten.", cta: "Kostenlos starten" },
    faq: [
      { q: "Wie viele Teammitglieder kann ich hinzuf\u00fcgen?", a: "Free: 1. Pro: 2. Business: 5." },
      { q: "Was k\u00f6nnen Mitarbeiter sehen?", a: "Nur Aufgaben und Einstellungen. Keine Buchungen, Ums\u00e4tze oder Abrechnung." },
      { q: "M\u00fcssen Teammitglieder bezahlen?", a: "Nein. In Ihrem Plan enthalten." },
      { q: "Kann ich ein Teammitglied entfernen?", a: "Ja, sofort. Zugang wird sofort entzogen." },
      { q: "Weist die KI wirklich Aufgaben automatisch zu?", a: "Ja. Bei Best\u00e4tigung erstellt und weist Bedly Aufgaben an verf\u00fcgbare Mitglieder zu." },
    ],
  },
  fr: {
    hero: {
      badge: "\u00c9quipe",
      title: "G\u00e9rez votre B&B en \u00e9quipe. Pas seul.",
      subtitle: "Invitez l'\u00e9quipe, assignez des t\u00e2ches, contr\u00f4lez les acc\u00e8s. L'IA coordonne tout.",
      cta: "Commencer gratuitement",
      demo: "Essayer la d\u00e9mo",
      imgAlt: "\u00c9quipe collaborant sur le tableau de bord du B&B",
    },
    features: {
      badge: "Ce qu\u2019il peut faire",
      title: "Votre \u00e9quipe, organis\u00e9e et synchronis\u00e9e",
      items: [
        { title: "Invitation en 30 secondes", desc: "Ajoutez par email. Identifiants envoy\u00e9s automatiquement." },
        { title: "Acc\u00e8s bas\u00e9 sur les r\u00f4les", desc: "Managers voient tout. Collaborateurs uniquement les t\u00e2ches." },
        { title: "Attribution de t\u00e2ches par IA", desc: "L'IA cr\u00e9e et assigne les t\u00e2ches \u00e0 chaque r\u00e9servation." },
        { title: "Messagerie partag\u00e9e", desc: "M\u00eames messages, r\u00e9ponses IA sugg\u00e9r\u00e9es pour tous." },
        { title: "Timeline d'activit\u00e9", desc: "Voyez qui a fait quoi et quand." },
        { title: "Notifications \u00e9quipe", desc: "Bonne t\u00e2che, bonne personne, bon moment." },
      ],
    },
    howItWorks: {
      badge: "Commencez en minutes",
      title: "Trois \u00e9tapes pour une \u00e9quipe coordonn\u00e9e",
      steps: [
        { title: "Invitez votre \u00e9quipe", desc: "Nom, email, r\u00f4le. Identifiants envoy\u00e9s automatiquement." },
        { title: "Assignez les r\u00f4les", desc: "Manager (acc\u00e8s complet) ou Collaborateur (t\u00e2ches uniquement)." },
        { title: "Laissez l'IA coordonner", desc: "L'IA cr\u00e9e les t\u00e2ches, les assigne et notifie la bonne personne." },
      ],
    },
    comparison: {
      badge: "Pourquoi une \u00e9quipe ?",
      title: "Seul vs en \u00e9quipe",
      before: { title: "Seul", items: ["Tout d\u00e9pend de vous \u2014 check-in, m\u00e9nage, messages", "Si vous \u00eates malade, personne ne g\u00e8re", "Messages manqu\u00e9s quand vous \u00eates occup\u00e9", "Aucune visibilit\u00e9 sur l'\u00e9tat des chambres"] },
      after: { title: "En \u00e9quipe", items: ["T\u00e2ches r\u00e9parties \u2014 chacun a son r\u00f4le", "L'\u00e9tablissement fonctionne m\u00eame sans vous", "Messagerie partag\u00e9e \u2014 aucun message manqu\u00e9", "Statut des chambres mis \u00e0 jour en temps r\u00e9el"] },
    },
    showcase: {
      badge: "Voir en action",
      title: "G\u00e9rez votre \u00e9quipe depuis le tableau de bord",
      members: [
        { name: "Giuseppe Galati", role: "Manager", task: "V\u00e9rifier r\u00e9servations" },
        { name: "Elena Rossi", role: "Collaborateur", task: "Nettoyer Suite Olive" },
        { name: "Marco Bianchi", role: "Collaborateur", task: "R\u00e9parer clim Lavande" },
      ],
      invite: "Inviter",
      active: "Actif",
    },
    stats: {
      badge: "Les chiffres",
      items: [
        { value: "30s", label: "Pour inviter un membre" },
        { value: "2", label: "R\u00f4les disponibles" },
        { value: "5", label: "Max membres (Business)" },
      ],
    },
    builtFor: {
      badge: "Con\u00e7u pour les h\u00f4tes",
      title: "Arr\u00eatez de tout faire seul",
      subtitle: "Que vous soyez une affaire familiale ou en croissance, les fonctions \u00e9quipe de Bedly s\u2019adaptent \u00e0 votre flux de travail.",
      items: [
        { title: "B&B familiaux.", desc: "Tout le monde sur la m\u00eame page, r\u00f4les diff\u00e9rents." },
        { title: "B&B avec personnel de m\u00e9nage.", desc: "Agents voient uniquement leurs t\u00e2ches et marquent les chambres pr\u00eates." },
        { title: "Gestionnaires avec assistants.", desc: "D\u00e9l\u00e9guez t\u00e2ches sans acc\u00e8s aux finances." },
        { title: "Propri\u00e9t\u00e9s en croissance.", desc: "Free : 1. Pro : 2. Business : 5 membres." },
      ],
      imgAlt: "Petite \u00e9quipe g\u00e9rant un B&B ensemble",
    },
    cta: { title: "Votre \u00e9quipe est \u00e0 une invitation pr\u00e8s.", subtitle: "Invitez votre premier membre d\u2019\u00e9quipe aujourd\u2019hui. Inclus dans les plans Pro et Business.", cta: "Commencer gratuitement" },
    faq: [
      { q: "Combien de membres puis-je ajouter ?", a: "Free : 1. Pro : 2. Business : 5." },
      { q: "Que peuvent voir les collaborateurs ?", a: "Uniquement t\u00e2ches et param\u00e8tres. Pas de r\u00e9servations, revenus ou facturation." },
      { q: "Les membres doivent-ils payer ?", a: "Non. Inclus dans votre plan." },
      { q: "Puis-je retirer un membre ?", a: "Oui, instantan\u00e9ment. Acc\u00e8s r\u00e9voqu\u00e9 imm\u00e9diatement." },
      { q: "L'IA assigne-t-elle vraiment les t\u00e2ches automatiquement ?", a: "Oui. \u00c0 la confirmation, Bedly cr\u00e9e et assigne les t\u00e2ches aux membres disponibles." },
    ],
  },
};

const featureIcons = [
  <UserPlus key="userplus" size={20} className="text-primary" />,
  <ShieldCheck key="shield" size={20} className="text-primary" />,
  <Bot key="bot" size={20} className="text-primary" />,
  <MessageCircle key="msg" size={20} className="text-primary" />,
  <History key="history" size={20} className="text-primary" />,
  <Bell key="bell" size={20} className="text-primary" />,
];

const stepIcons = [
  <Mail key="mail" size={24} className="text-primary" />,
  <Users key="users" size={24} className="text-primary" />,
  <Heart key="heart" size={24} className="text-primary" />,
];

const builtForIcons = [
  <BedDouble key="bed" size={18} />,
  <Brush key="brush" size={18} />,
  <UserCog key="cog" size={18} />,
  <TrendingUp key="trend" size={18} />,
];

export function TeamContent({ locale = "en" }: { locale?: Locale }) {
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
      <BreadcrumbSchema items={[{ name: "Home", href: "/" }, { name: "Features", href: "/features" }, { name: "Team", href: "/features/team" }]} />
      <FeatureSchema name="Team" description="Invite team members and assign roles." featureList="Team management, Role-based access, Collaborators, Email invites" />
      <MarketingNav locale={locale} />

      {/* 1. Hero with BrowserMockup — transparent */}
      <FeatureHero
        badge={t.hero.badge}
        title={t.hero.title}
        subtitle={t.hero.subtitle}
        visual={
          <BrowserMockup url="bedly.io/manager/settings/team">
            <div className="p-5 bg-background min-h-[280px]">
              <div className="flex items-center justify-between mb-5">
                <h3 className="font-semibold text-foreground text-sm">
                  {t.showcase.title.split(" ").slice(-1)[0] === "dashboard" ? "Team Members" : t.showcase.members ? "Team" : "Team"}
                </h3>
                <div className="px-3 py-1.5 bg-primary text-primary-foreground text-xs rounded-full font-medium flex items-center gap-1">
                  <UserPlus size={12} /> {t.showcase.invite}
                </div>
              </div>
              {t.showcase.members.map((member) => (
                <div key={member.name} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">
                      {member.name.split(" ").map(w => w[0]).join("")}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-foreground">{member.name}</div>
                      <div className="text-[11px] text-muted-foreground">{member.role}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-muted-foreground bg-muted rounded-md px-2 py-1">{member.task}</span>
                    <div className="flex items-center gap-1 text-[10px] text-success-foreground">
                      <CheckCircle2 size={10} /> {t.showcase.active}
                    </div>
                  </div>
                </div>
              ))}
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
        items={t.stats.items}
        bg="default"
      />

      {/* 6. BuiltFor — bg-muted/50 (built-in) */}
      <FeatureBuiltFor
        badge={t.builtFor.badge}
        title={t.builtFor.title}
        subtitle={t.builtFor.subtitle}
        image="/images/builtfor-team.jpg"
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
