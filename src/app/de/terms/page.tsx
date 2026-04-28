import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export const metadata = { title: "Nutzungsbedingungen — Bedly" };

export default function TermsPageDE() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav locale="de" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <article className="space-y-8">
          <header>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Nutzungsbedingungen</h1>
            <p className="text-sm text-muted-foreground mt-2">Letzte Aktualisierung: 10. April 2026</p>
          </header>

          <p className="text-base text-muted-foreground leading-relaxed">
            Diese Nutzungsbedingungen (&bdquo;Bedingungen&ldquo;) regeln Ihre Nutzung der
            Bedly-Plattform (&bdquo;Dienst&ldquo;), betrieben von Bedly, Schweiz (&bdquo;wir&ldquo;,
            &bdquo;unser&ldquo;, &bdquo;uns&ldquo;). Durch die Erstellung eines Kontos oder die Nutzung des
            Dienstes stimmen Sie diesen Bedingungen zu.
          </p>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">1. Der Dienst</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Bedly ist eine cloudbasierte Buchungsverwaltungsplattform f&uuml;r kleine
              Beherbergungsbetriebe. Der Dienst umfasst: ein Buchungsverwaltungs-Dashboard,
              ein G&auml;ste-Buchungswidget, KI-gest&uuml;tzte Funktionen, Kommunikationstools
              und verwandte Dienste.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">2. Kontoregistrierung</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Sie m&uuml;ssen mindestens 18 Jahre alt sein, um ein Konto zu erstellen</li>
              <li>Sie m&uuml;ssen genaue und vollst&auml;ndige Angaben machen</li>
              <li>Sie sind f&uuml;r die Sicherheit Ihrer Zugangsdaten verantwortlich</li>
              <li>Sie m&uuml;ssen uns jeden unbefugten Zugriff unverz&uuml;glich melden</li>
              <li>Ein Konto pro Unterkunftsverwalter (mehrere Unterk&uuml;nfte im Business-Plan m&ouml;glich)</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">3. Pl&auml;ne und Preise</h2>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Plan</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Preis</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Wichtige Limits</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border"><td className="px-4 py-3">Free</td><td className="px-4 py-3">&euro;0/Monat</td><td className="px-4 py-3">1 Zimmer, 10 Buchungen/Monat</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Pro</td><td className="px-4 py-3">&euro;49/Monat</td><td className="px-4 py-3">15 Zimmer, unbegrenzte Buchungen</td></tr>
                  <tr><td className="px-4 py-3">Business</td><td className="px-4 py-3">&euro;149/Monat</td><td className="px-4 py-3">50 Zimmer, Multi-Unterkunft</td></tr>
                </tbody>
              </table>
            </div>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Preise in EUR, zuz&uuml;glich anfallender Steuern (MwSt.)</li>
              <li>Die Abrechnung erfolgt monatlich zu Beginn jedes Abrechnungszeitraums</li>
              <li>Sie k&ouml;nnen jederzeit upgraden, downgraden oder k&uuml;ndigen</li>
              <li>Downgrades werden zum Ende des aktuellen Abrechnungszeitraums wirksam</li>
              <li>Keine R&uuml;ckerstattung f&uuml;r angebrochene Monate</li>
              <li>Wir behalten uns das Recht vor, die Preise mit einer Frist von 30 Tagen zu &auml;ndern</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">4. Zahlungsabwicklung</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Zahlungen werden von Stripe abgewickelt. Mit dem Abschluss eines kostenpflichtigen Plans
              stimmen Sie den <a href="https://stripe.com/legal" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Nutzungsbedingungen</a> von Stripe zu.
              Wir speichern Ihre Kreditkartendaten nicht.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              G&auml;stezahlungen, die &uuml;ber das Buchungswidget abgewickelt werden, erfolgen zwischen
              dem Unterkunftsverwalter und dem Gast. Bedly fungiert als Technologieanbieter, nicht
              als Zahlungsvermittler. Es gelten die &uuml;blichen Stripe-Transaktionsgeb&uuml;hren.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              G&auml;stezahlungen werden &uuml;ber Stripe Connect direkt dem verkn&uuml;pften
              Stripe-Konto des Unterkunftsverwalters belastet. Bedly h&auml;lt, verwahrt oder
              transferiert zu keinem Zeitpunkt G&auml;steguthaben. Der Unterkunftsverwalter ist
              der Merchant of Record f&uuml;r jede Buchung und verantwortlich f&uuml;r
              R&uuml;ckerstattungen, R&uuml;ckbuchungen, Streitf&auml;lle, anfallende Steuern
              (Umsatzsteuer und andere) sowie die Einhaltung der zahlungsrechtlichen Vorschriften
              in seiner Gerichtsbarkeit. Stripe-Transaktionsgeb&uuml;hren werden von Stripe direkt
              von jeder Zahlung einbehalten und nicht von Bedly erhoben.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">5. Ihre Pflichten</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Als Unterkunftsverwalter, der Bedly nutzt, sind Sie verantwortlich f&uuml;r:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Die Richtigkeit Ihrer Unterkunftsinformationen, Preise und Verf&uuml;gbarkeiten</li>
              <li>Die Einhaltung lokaler Gesetze und Vorschriften im Beherbergungsgewerbe</li>
              <li>Die Verarbeitung von G&auml;stedaten in &Uuml;bereinstimmung mit der DSGVO (Sie sind der Verantwortliche; wir sind der Auftragsverarbeiter)</li>
              <li>Die Meldung von G&auml;stedaten an die lokalen Beh&ouml;rden, soweit erforderlich</li>
              <li>Die Erhebung und Abf&uuml;hrung anfallender Kurtaxen bzw. Tourismusabgaben</li>
              <li>Die Gew&auml;hrleistung, dass Ihre Unterkunft die Gesundheits- und Sicherheitsstandards erf&uuml;llt</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">6. KI-Funktionen</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>KI-generierte Inhalte werden ohne Gew&auml;hr bereitgestellt und sollten vor dem Versand &uuml;berpr&uuml;ft werden</li>
              <li>Wir garantieren nicht die Richtigkeit KI-generierter Inhalte</li>
              <li>KI-Funktionen k&ouml;nnen ohne Vorank&uuml;ndigung aktualisiert oder ge&auml;ndert werden</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">7. Dateneigentum</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Ihre Daten geh&ouml;ren Ihnen.</strong> Sie behalten alle Rechte an Ihren Unterkunftsinformationen, G&auml;stedaten, Buchungen und Inhalten</li>
              <li>Wir verkaufen Ihre Daten nicht und verwenden sie nicht f&uuml;r Werbezwecke</li>
              <li>Sie k&ouml;nnen Ihre Daten jederzeit exportieren (CSV-Export verf&uuml;gbar)</li>
              <li>Nach Kontol&ouml;schung werden Ihre Daten innerhalb von 30 Tagen gel&ouml;scht (ausser wenn eine gesetzliche Aufbewahrungspflicht besteht)</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">8. Zul&auml;ssige Nutzung</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Es ist untersagt:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Den Dienst f&uuml;r illegale Zwecke zu nutzen</li>
              <li>Sch&auml;dliche Inhalte hochzuladen oder Sicherheitsl&uuml;cken auszunutzen</li>
              <li>Den Dienst ohne Genehmigung weiterzuverkaufen oder weiterzuverbreiten</li>
              <li>Falsche Buchungen zu erstellen oder Preise/Verf&uuml;gbarkeiten zu manipulieren</li>
              <li>KI-Funktionen zur Erstellung sch&auml;dlicher oder irref&uuml;hrender Inhalte zu verwenden</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">9. Verf&uuml;gbarkeit des Dienstes</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Wir streben eine Verf&uuml;gbarkeit von 99,9 % an, garantieren diese jedoch nicht</li>
              <li>Wir k&ouml;nnen Wartungsarbeiten mit angemessener Vorank&uuml;ndigung durchf&uuml;hren</li>
              <li>Wir haften nicht f&uuml;r Ausf&auml;lle, die durch Drittanbieter verursacht werden</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">10. Haftungsbeschr&auml;nkung</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Bedly wird ohne Gew&auml;hrleistung jeglicher Art bereitgestellt</li>
              <li>Wir haften nicht f&uuml;r verlorene Buchungen, Einnahmeausf&auml;lle oder Datenverluste infolge von Unterbrechungen</li>
              <li>Unsere Gesamthaftung ist auf den Betrag begrenzt, den Sie uns in den 12 Monaten vor dem Anspruch gezahlt haben</li>
              <li>Wir haften nicht f&uuml;r indirekte, beil&auml;ufige oder Folgesch&auml;den</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">11. K&uuml;ndigung</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Sie k&ouml;nnen Ihr Konto jederzeit &uuml;ber die Einstellungen k&uuml;ndigen</li>
              <li>Wir k&ouml;nnen Konten, die gegen diese Bedingungen verstossen, sperren oder k&uuml;ndigen</li>
              <li>Nach K&uuml;ndigung werden Ihre Daten innerhalb von 30 Tagen gel&ouml;scht</li>
              <li>Sie k&ouml;nnen vor der Kontol&ouml;schung einen Datenexport anfordern</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">12. &Auml;nderungen der Bedingungen</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Wir k&ouml;nnen diese Bedingungen von Zeit zu Zeit aktualisieren. Wir werden Sie &uuml;ber
              wesentliche &Auml;nderungen mindestens 30 Tage im Voraus per E-Mail informieren.
              Die fortgesetzte Nutzung nach &Auml;nderungen gilt als Zustimmung.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">13. Anwendbares Recht</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Diese Bedingungen unterliegen dem Schweizer Recht. Streitigkeiten werden von
              den zust&auml;ndigen Gerichten am Sitz von Bedly in der Schweiz entschieden.
              F&uuml;r EU-Verbraucher gelten die zwingenden Verbraucherschutzgesetze ihres
              Wohnsitzlandes.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">14. Kontakt</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Bei Fragen zu diesen Bedingungen: <strong className="text-foreground">legal@bedly.io</strong>
            </p>
          </section>
        </article>
      </main>
      <MarketingFooter locale="de" />
    </div>
  );
}
