import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export const metadata = { title: "Condizioni di Servizio — Bedly" };

export default function TermsPageIT() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav locale="it" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <article className="space-y-8">
          <header>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Condizioni di Servizio</h1>
            <p className="text-sm text-muted-foreground mt-2">Ultimo aggiornamento: 10 aprile 2026</p>
          </header>

          <p className="text-base text-muted-foreground leading-relaxed">
            Le presenti Condizioni di Servizio (&ldquo;Condizioni&rdquo;) disciplinano l&apos;utilizzo
            della piattaforma Bedly (&ldquo;Servizio&rdquo;) gestita da Bedly, Svizzera (&ldquo;noi&rdquo;,
            &ldquo;nostro/a&rdquo;, &ldquo;ci&rdquo;). Creando un account o utilizzando il Servizio, Lei accetta
            le presenti Condizioni.
          </p>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">1. Il Servizio</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Bedly &egrave; una piattaforma cloud di gestione delle prenotazioni per piccole attivit&agrave;
              ricettive. Il Servizio include: un pannello di gestione delle prenotazioni, un widget
              di prenotazione per gli ospiti, funzionalit&agrave; basate sull&apos;intelligenza artificiale,
              strumenti di comunicazione e servizi correlati.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">2. Registrazione dell&apos;account</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Per creare un account &egrave; necessario avere almeno 18 anni</li>
              <li>Deve fornire informazioni accurate e complete</li>
              <li>&Egrave; responsabile della sicurezza delle Sue credenziali di accesso</li>
              <li>Deve comunicarci immediatamente qualsiasi accesso non autorizzato</li>
              <li>Un account per gestore di struttura (pi&ugrave; strutture consentite con il piano Business)</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">3. Piani e prezzi</h2>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Piano</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Prezzo</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Limiti principali</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border"><td className="px-4 py-3">Free</td><td className="px-4 py-3">&euro;0/mese</td><td className="px-4 py-3">1 camera, 10 prenotazioni/mese</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Pro</td><td className="px-4 py-3">&euro;49/mese</td><td className="px-4 py-3">15 camere, prenotazioni illimitate</td></tr>
                  <tr><td className="px-4 py-3">Business</td><td className="px-4 py-3">&euro;149/mese</td><td className="px-4 py-3">50 camere, multi-struttura</td></tr>
                </tbody>
              </table>
            </div>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>I prezzi sono in EUR e non includono le imposte applicabili (IVA)</li>
              <li>La fatturazione &egrave; mensile, addebitata all&apos;inizio di ogni periodo di fatturazione</li>
              <li>Pu&ograve; effettuare upgrade, downgrade o disdetta in qualsiasi momento</li>
              <li>I downgrade hanno effetto alla fine del periodo di fatturazione in corso</li>
              <li>Non sono previsti rimborsi per mesi parziali</li>
              <li>Ci riserviamo il diritto di modificare i prezzi con un preavviso di 30 giorni</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">4. Elaborazione dei pagamenti</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              I pagamenti sono elaborati da Stripe. Sottoscrivendo un piano a pagamento, Lei accetta
              le <a href="https://stripe.com/legal" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Condizioni di Servizio</a> di Stripe.
              Non memorizziamo i dati della Sua carta di credito.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              I pagamenti degli ospiti elaborati tramite il widget di prenotazione avvengono tra il
              gestore della struttura e l&apos;ospite. Bedly agisce come fornitore tecnologico, non come
              intermediario di pagamento. Si applicano le commissioni standard di elaborazione di Stripe.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              I pagamenti degli ospiti sono addebitati direttamente sul conto Stripe collegato del
              gestore della struttura tramite Stripe Connect. Bedly non detiene, custodisce o trasferisce
              in alcun momento i fondi degli ospiti. Il gestore della struttura &egrave; il venditore di
              riferimento (merchant of record) per ogni prenotazione ed &egrave; responsabile dei rimborsi,
              degli storni (chargeback), delle contestazioni, delle imposte applicabili (IVA e altre)
              e della conformit&agrave; alle normative sui pagamenti vigenti nella propria giurisdizione.
              Le commissioni di elaborazione di Stripe sono trattenute da Stripe su ciascun pagamento
              e non sono incassate da Bedly.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">5. Le Sue responsabilit&agrave;</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">In qualit&agrave; di gestore di struttura che utilizza Bedly, Lei &egrave; responsabile di:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>L&apos;accuratezza delle informazioni sulla struttura, dei prezzi e della disponibilit&agrave;</li>
              <li>La conformit&agrave; alle leggi e ai regolamenti locali in materia di ospitalit&agrave;</li>
              <li>Il trattamento dei dati degli ospiti in conformit&agrave; al GDPR (Lei &egrave; il titolare del trattamento; noi siamo il responsabile del trattamento)</li>
              <li>La comunicazione dei dati degli ospiti alle autorit&agrave; locali ove richiesto</li>
              <li>La riscossione e il versamento delle tasse di soggiorno applicabili</li>
              <li>La garanzia che la Sua struttura rispetti gli standard di salute e sicurezza</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">6. Funzionalit&agrave; IA</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>I contenuti generati dall&apos;IA sono forniti &ldquo;cos&igrave; come sono&rdquo; e devono essere verificati prima dell&apos;invio</li>
              <li>Non garantiamo l&apos;accuratezza dei contenuti generati dall&apos;IA</li>
              <li>Le funzionalit&agrave; IA possono essere aggiornate o modificate senza preavviso</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">7. Propriet&agrave; dei dati</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">I Suoi dati sono Suoi.</strong> Lei conserva tutti i diritti sulle informazioni della struttura, sui dati degli ospiti, sulle prenotazioni e sui contenuti</li>
              <li>Non vendiamo i Suoi dati n&eacute; li utilizziamo a fini pubblicitari</li>
              <li>Pu&ograve; esportare i Suoi dati in qualsiasi momento (esportazione CSV disponibile)</li>
              <li>In caso di cancellazione dell&apos;account, cancelleremo i Suoi dati entro 30 giorni (salvo ove la conservazione sia richiesta dalla legge)</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">8. Uso accettabile</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">&Egrave; vietato:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Utilizzare il Servizio per scopi illegali</li>
              <li>Caricare contenuti dannosi o sfruttare vulnerabilit&agrave; di sicurezza</li>
              <li>Rivendere o ridistribuire il Servizio senza autorizzazione</li>
              <li>Creare prenotazioni false o manipolare prezzi/disponibilit&agrave;</li>
              <li>Utilizzare le funzionalit&agrave; IA per generare contenuti dannosi o fuorvianti</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">9. Disponibilit&agrave; del Servizio</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Puntiamo a un uptime del 99,9% ma non lo garantiamo</li>
              <li>Potremmo effettuare manutenzione con ragionevole preavviso</li>
              <li>Non siamo responsabili per interruzioni causate da servizi di terze parti</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">10. Limitazione di responsabilit&agrave;</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Bedly &egrave; fornito &ldquo;cos&igrave; com&apos;&egrave;&rdquo; senza garanzie di alcun tipo</li>
              <li>Non siamo responsabili per prenotazioni perse, mancati ricavi o perdita di dati derivanti da interruzioni</li>
              <li>La nostra responsabilit&agrave; totale &egrave; limitata all&apos;importo che ci ha corrisposto nei 12 mesi precedenti il reclamo</li>
              <li>Non siamo responsabili per danni indiretti, incidentali o consequenziali</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">11. Risoluzione</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Pu&ograve; cancellare il Suo account in qualsiasi momento dalle Impostazioni</li>
              <li>Possiamo sospendere o chiudere gli account che violano le presenti Condizioni</li>
              <li>In caso di risoluzione, i Suoi dati saranno cancellati entro 30 giorni</li>
              <li>Pu&ograve; richiedere un&apos;esportazione dei dati prima della cancellazione dell&apos;account</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">12. Modifiche alle Condizioni</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Potremmo aggiornare periodicamente le presenti Condizioni. La informeremo di eventuali
              modifiche sostanziali con almeno 30 giorni di preavviso via email. L&apos;uso continuato
              del Servizio dopo le modifiche costituisce accettazione delle stesse.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">13. Legge applicabile</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le presenti Condizioni sono disciplinate dal diritto svizzero. Eventuali controversie
              saranno risolte dai tribunali competenti presso la sede legale di Bedly in Svizzera.
              Per i consumatori dell&apos;UE, si applicano le norme imperative a tutela dei consumatori
              del Paese di residenza.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">14. Contatti</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Per domande sulle presenti Condizioni: <strong className="text-foreground">legal@bedly.io</strong>
            </p>
          </section>
        </article>
      </main>
      <MarketingFooter locale="it" />
    </div>
  );
}
