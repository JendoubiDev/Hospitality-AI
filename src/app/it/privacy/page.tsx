import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export const metadata = { title: "Informativa sulla Privacy — Bedly" };

export default function PrivacyPageIT() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav locale="it" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <article className="space-y-8">
          <header>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Informativa sulla Privacy</h1>
            <p className="text-sm text-muted-foreground mt-2">Ultimo aggiornamento: 10 aprile 2026</p>
          </header>

          <p className="text-base text-muted-foreground leading-relaxed">
            Bedly (&ldquo;noi&rdquo;, &ldquo;nostro/a&rdquo;, &ldquo;ci&rdquo;) gestisce la piattaforma di gestione
            delle prenotazioni Bedly (il &ldquo;Servizio&rdquo;). La presente Informativa sulla Privacy
            spiega come raccogliamo, utilizziamo, divulghiamo e proteggiamo i Suoi dati
            personali quando utilizza il nostro Servizio, in conformit&agrave; al Regolamento
            Generale sulla Protezione dei Dati dell&apos;UE (GDPR), alla Legge Federale
            Svizzera sulla Protezione dei Dati (nLPD/DSG) e alle altre leggi applicabili
            in materia di protezione dei dati.
          </p>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">1. Titolare del trattamento</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Bedly<br />
              Svizzera<br />
              Email: privacy@bedly.io
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">2. Dati che raccogliamo</h2>

            <h3 className="text-base font-semibold text-foreground">2.1 Dati del gestore della struttura (titolari di account)</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Informazioni sull&apos;account:</strong> Nome, indirizzo email, password (con hash), numero di telefono</li>
              <li><strong className="text-foreground">Informazioni sulla struttura:</strong> Nome della struttura, indirizzo, descrizione, foto, impostazioni</li>
              <li><strong className="text-foreground">Dati di utilizzo:</strong> Data e ora di accesso, funzionalit&agrave; utilizzate, pagine visitate</li>
              <li><strong className="text-foreground">Dati di pagamento:</strong> Elaborati da Stripe &mdash; non memorizziamo i dati della carta di credito</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground">2.2 Dati degli ospiti (trattati per conto dei gestori)</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Informazioni sulla prenotazione:</strong> Nome, email, telefono, date di check-in/check-out, riferimento prenotazione</li>
              <li><strong className="text-foreground">Documenti di identit&agrave;:</strong> Foto di passaporto/carta d&apos;identit&agrave; caricate dagli ospiti adulti tramite link personale firmato. Conservate cifrate in un bucket privato; l&apos;accesso &egrave; concesso solo all&apos;host (titolare del trattamento). Conservate per 6 mesi dal check-out come richiesto dalla legge italiana, poi cancellate automaticamente.</li>
              <li><strong className="text-foreground">Comunicazioni:</strong> Messaggi scambiati attraverso la piattaforma</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground">2.3 Dati raccolti automaticamente</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Indirizzo IP, tipo di browser, tipo di dispositivo</li>
              <li>Cookie e tecnologie similari (consultare la nostra <a href="/it/cookies" className="text-primary hover:underline">Politica sui Cookie</a>)</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">3. Come utilizziamo i Suoi dati</h2>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Finalit&agrave;</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Base giuridica (GDPR)</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border"><td className="px-4 py-3">Fornire e mantenere il Servizio</td><td className="px-4 py-3">Esecuzione del contratto (Art. 6(1)(b))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Elaborare prenotazioni e pagamenti</td><td className="px-4 py-3">Esecuzione del contratto (Art. 6(1)(b))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Inviare email transazionali</td><td className="px-4 py-3">Esecuzione del contratto (Art. 6(1)(b))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Funzionalit&agrave; basate sull&apos;IA (suggerimenti messaggi, concierge)</td><td className="px-4 py-3">Interesse legittimo (Art. 6(1)(f))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Migliorare il Servizio e correggere errori</td><td className="px-4 py-3">Interesse legittimo (Art. 6(1)(f))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Adempiere ad obblighi di legge (es. documentazione fiscale)</td><td className="px-4 py-3">Obbligo legale (Art. 6(1)(c))</td></tr>
                  <tr><td className="px-4 py-3">Comunicazioni di marketing (solo con consenso)</td><td className="px-4 py-3">Consenso (Art. 6(1)(a))</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">4. Trattamento con intelligenza artificiale</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Il nostro Servizio utilizza l&apos;IA per:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Generare risposte suggerite ai messaggi degli ospiti (Anthropic Claude)</li>
              <li>Rispondere alle domande degli ospiti tramite il concierge IA (Anthropic Claude)</li>
              <li>Generare descrizioni delle strutture e traduzioni (Anthropic Claude)</li>
              <li>Estrarre i campi di conformit&agrave; dai documenti di identit&agrave; al check-in (Anthropic Claude Vision)</li>
              <li>Confrontare il selfie dell&apos;ospite con la foto sul documento di identit&agrave; per la verifica de visu prevista dalla legge &mdash; art. 109 TULPS (Didit face-compare + Anthropic Claude Vision)</li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Il trattamento tramite IA avviene lato server. I dati inviati ai fornitori di IA
              non vengono utilizzati per addestrare i loro modelli. Abbiamo stipulato Accordi
              per il Trattamento dei Dati sia con Anthropic che con Didit
              che garantiscono la conformit&agrave; al GDPR. Le foto del documento di identit&agrave;
              e il selfie utilizzati per il riconoscimento facciale sono trattati nella regione
              UE e cancellati dal fornitore IA dopo la risposta (Bedly li conserva
              solo per gli obblighi di conformit&agrave;, cifrati a riposo).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">5. Condivisione dei dati</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Condividiamo i dati personali solo con:</p>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Destinatario</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Finalit&agrave;</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Ubicazione</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border"><td className="px-4 py-3">Supabase</td><td className="px-4 py-3">Archiviazione dati e autenticazione</td><td className="px-4 py-3">UE (AWS Francoforte)</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Vercel</td><td className="px-4 py-3">Hosting dell&apos;applicazione</td><td className="px-4 py-3">UE/USA</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Stripe</td><td className="px-4 py-3">Elaborazione pagamenti</td><td className="px-4 py-3">UE/USA</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Resend</td><td className="px-4 py-3">Email transazionali</td><td className="px-4 py-3">USA</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Anthropic</td><td className="px-4 py-3">Funzionalit&agrave; IA (messaggi, concierge, estrazione dati documenti, riconoscimento facciale)</td><td className="px-4 py-3">USA</td></tr>
                  <tr><td className="px-4 py-3">Didit</td><td className="px-4 py-3">Riconoscimento facciale e rilevamento liveness per la verifica di identit&agrave; al check-in (art. 109 TULPS)</td><td className="px-4 py-3">UE</td></tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Per i responsabili del trattamento con sede negli USA, ci avvaliamo delle Clausole
              Contrattuali Standard (SCC) e/o del Quadro UE-USA sulla Privacy dei Dati, ove applicabile.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">6. Conservazione dei dati</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Dati dell&apos;account:</strong> Conservati finch&eacute; l&apos;account &egrave; attivo + 30 giorni dopo la cancellazione</li>
              <li><strong className="text-foreground">Dati delle prenotazioni degli ospiti:</strong> Conservati come richiesto dalla normativa fiscale (tipicamente 10 anni per i documenti finanziari)</li>
              <li><strong className="text-foreground">Documenti di identit&agrave;:</strong> Cancellati automaticamente 6 mesi dopo il check-out (come richiesto dalla legge italiana)</li>
              <li><strong className="text-foreground">Messaggi:</strong> Conservati finch&eacute; l&apos;account &egrave; attivo</li>
              <li><strong className="text-foreground">Account demo:</strong> Cancellati automaticamente dopo 24 ore</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">7. I Suoi diritti</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Ai sensi del GDPR e della nLPD, Lei ha il diritto di:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Accedere</strong> ai Suoi dati personali</li>
              <li><strong className="text-foreground">Rettificare</strong> dati inesatti</li>
              <li><strong className="text-foreground">Cancellare</strong> i Suoi dati (&ldquo;diritto all&apos;oblio&rdquo;)</li>
              <li><strong className="text-foreground">Limitare</strong> il trattamento</li>
              <li><strong className="text-foreground">Portare</strong> i Suoi dati presso un altro servizio</li>
              <li><strong className="text-foreground">Opporsi</strong> al trattamento basato sull&apos;interesse legittimo</li>
              <li><strong className="text-foreground">Revocare il consenso</strong> in qualsiasi momento</li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Per esercitare i Suoi diritti, ci scriva all&apos;indirizzo <strong className="text-foreground">privacy@bedly.io</strong>. Risponderemo entro 30 giorni.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">8. Sicurezza dei dati</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Tutti i dati sono crittografati in transito (TLS 1.3) e a riposo</li>
              <li>Le policy di Row Level Security (RLS) isolano i dati tra i diversi tenant</li>
              <li>Autenticazione tramite Supabase Auth con cookie di sessione sicuri</li>
              <li>Limitazione delle richieste (rate limiting) su tutti gli endpoint API</li>
              <li>Validazione degli input con schemi Zod</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">9. Trasferimenti internazionali</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Alcuni dei nostri responsabili del trattamento si trovano al di fuori della Svizzera/UE.
              Garantiamo una protezione adeguata tramite Clausole Contrattuali Standard, decisioni
              di adeguatezza o il Quadro UE-USA sulla Privacy dei Dati.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">10. Privacy dei minori</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Il nostro Servizio non &egrave; rivolto a soggetti di et&agrave; inferiore ai 16 anni. Non raccogliamo consapevolmente dati di minori.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">11. Dati di Google Business Profile</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Se collega il Suo profilo Google Business Profile a Bedly, accediamo
              alle recensioni delle sedi che Lei seleziona espressamente, tramite
              le API Google Business Profile e l&apos;ambito (scope){" "}
              <code className="text-foreground">business.manage</code>, al solo
              scopo di (a) mostrare tali recensioni nella Sua dashboard Bedly e
              (b) pubblicare le risposte che Lei scrive o approva. Non modifichiamo
              alcun altro dato del profilo e non accediamo alle sedi che non ha
              collegato. I token di aggiornamento (refresh token) sono cifrati a
              riposo e utilizzati esclusivamente per la sincronizzazione delle
              recensioni e per le risposte da Lei avviate. Questi dati utente di
              Google sono visibili solo a Lei, in qualit&agrave; di titolare della
              struttura autenticato; non vengono mai venduti n&eacute; condivisi
              con terzi; e l&apos;utilizzo e il trasferimento da parte di Bedly
              delle informazioni ricevute dalle API di Google sono conformi alla{" "}
              <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Google API Services User Data Policy</a>,
              ivi compresi i requisiti Limited Use (uso limitato). Pu&ograve;
              revocare l&apos;accesso in qualsiasi momento da Impostazioni &rarr;
              Integrazioni o dalle autorizzazioni del Suo Account Google.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">12. Modifiche alla presente Informativa</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Potremmo aggiornare periodicamente la presente informativa. La informeremo di eventuali modifiche sostanziali tramite email o avviso nel Servizio.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">13. Contatti</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Per richieste relative alla privacy: <strong className="text-foreground">privacy@bedly.io</strong>
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">Lei ha inoltre il diritto di presentare un reclamo presso un&apos;autorit&agrave; di controllo:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Svizzera: <a href="https://www.edoeb.admin.ch" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">IFPDT</a></li>
              <li>Italia: <a href="https://www.garanteprivacy.it" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Garante per la protezione dei dati personali</a></li>
            </ul>
          </section>
        </article>
      </main>
      <MarketingFooter locale="it" />
    </div>
  );
}
