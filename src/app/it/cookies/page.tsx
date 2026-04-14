import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export const metadata = { title: "Politica sui Cookie — Bedly" };

export default function CookiePolicyPageIT() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav locale="it" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <article className="space-y-8">
          <header>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Politica sui Cookie</h1>
            <p className="text-sm text-muted-foreground mt-2">Ultimo aggiornamento: 13 aprile 2026</p>
          </header>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">1. Cosa sono i cookie</h2>
            <p>
              I cookie sono piccoli file di testo memorizzati sul Suo dispositivo dai siti web che visita. Sono ampiamente utilizzati per far funzionare i siti web in modo efficiente, fornire informazioni ai proprietari dei siti e migliorare l&apos;esperienza dell&apos;utente.
            </p>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">2. Come utilizziamo i cookie</h2>
            <p>Bedly utilizza i seguenti tipi di cookie:</p>

            <h3 className="text-base font-semibold text-foreground mt-4">Cookie essenziali (sempre attivi)</h3>
            <p>Questi cookie sono necessari per il funzionamento del sito web. Non possono essere disattivati.</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Sessione di autenticazione</strong> &mdash; Gestita da Supabase Auth. La mantiene connessa al pannello di controllo. Scade al logout o dopo 7 giorni di inattivit&agrave;.</li>
              <li><strong>Consenso ai cookie</strong> &mdash; Memorizza la Sua preferenza sui cookie. Scade dopo 365 giorni.</li>
              <li><strong>Protezione CSRF</strong> &mdash; Previene attacchi cross-site request forgery. Basato sulla sessione.</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground mt-4">Cookie funzionali</h3>
            <p>Questi cookie consentono funzionalit&agrave; avanzate e personalizzazione.</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Preferenza lingua</strong> &mdash; Memorizza la lingua selezionata (EN, IT, DE, FR). Scade dopo 365 giorni.</li>
              <li><strong>Rilevamento Paese</strong> &mdash; Memorizza il Paese rilevato per i prezzi basati sulla posizione geografica (CHF/EUR). Impostato tramite header Vercel. Scade dopo 24 ore.</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground mt-4">Cookie analitici (opzionali)</h3>
            <p>Questi cookie ci aiutano a capire come i visitatori utilizzano il nostro sito web. Vengono impostati solo se Lei accetta i cookie non essenziali.</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Sentry</strong> &mdash; Monitoraggio errori. Registra errori tecnici per aiutarci a correggere i bug. Non vengono raccolti dati personali. Basato sulla sessione.</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground mt-4">Cookie che NON utilizziamo</h3>
            <ul className="list-disc list-inside space-y-1">
              <li>Nessun cookie pubblicitario o di tracciamento</li>
              <li>Nessun Google Analytics</li>
              <li>Nessun Facebook Pixel</li>
              <li>Nessun cookie di marketing di terze parti</li>
            </ul>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">3. Cookie di terze parti</h2>
            <p>Quando utilizza determinate funzionalit&agrave;, servizi di terze parti possono impostare i propri cookie:</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Stripe</strong> &mdash; Elaborazione pagamenti. Imposta cookie durante il checkout per la prevenzione delle frodi e la sicurezza dei pagamenti. Consultare l&apos;<a href="https://stripe.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Informativa sulla Privacy di Stripe</a>.</li>
              <li><strong>Supabase</strong> &mdash; Autenticazione e database. Imposta cookie di sessione per l&apos;autenticazione. Consultare l&apos;<a href="https://supabase.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Informativa sulla Privacy di Supabase</a>.</li>
            </ul>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">4. Gestione dei cookie</h2>
            <p>
              Pu&ograve; gestire le Sue preferenze sui cookie in qualsiasi momento utilizzando il banner dei cookie che appare alla prima visita del nostro sito. Pu&ograve; inoltre controllare i cookie tramite le impostazioni del browser:
            </p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Chrome:</strong> Impostazioni &rarr; Privacy e sicurezza &rarr; Cookie</li>
              <li><strong>Firefox:</strong> Impostazioni &rarr; Privacy e sicurezza &rarr; Cookie</li>
              <li><strong>Safari:</strong> Preferenze &rarr; Privacy &rarr; Gestisci dati siti web</li>
              <li><strong>Edge:</strong> Impostazioni &rarr; Privacy &rarr; Cookie</li>
            </ul>
            <p>
              Si prega di notare che la disattivazione dei cookie essenziali potrebbe impedirLe di utilizzare alcune funzionalit&agrave; di Bedly, come l&apos;accesso al pannello di controllo.
            </p>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">5. Archiviazione dei dati</h2>
            <p>
              Tutti i dati dei cookie sono elaborati nell&apos;Unione Europea (Francoforte, Germania). Siamo conformi al Regolamento Generale sulla Protezione dei Dati dell&apos;UE (GDPR) e alla Legge Federale Svizzera sulla Protezione dei Dati (nLPD).
            </p>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">6. Contatti</h2>
            <p>
              Per domande sull&apos;utilizzo dei cookie, ci contatti all&apos;indirizzo{" "}
              <a href="mailto:privacy@bedly.io" className="text-primary hover:underline">privacy@bedly.io</a>.
            </p>
          </section>
        </article>
      </main>
      <MarketingFooter locale="it" />
    </div>
  );
}
