import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export const metadata = { title: "Datenschutzerkl\u00e4rung — Bedly" };

export default function PrivacyPageDE() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav locale="de" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <article className="space-y-8">
          <header>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Datenschutzerkl&auml;rung</h1>
            <p className="text-sm text-muted-foreground mt-2">Letzte Aktualisierung: 10. April 2026</p>
          </header>

          <p className="text-base text-muted-foreground leading-relaxed">
            Bedly (&bdquo;wir&ldquo;, &bdquo;unser&ldquo;, &bdquo;uns&ldquo;) betreibt die Bedly-Plattform zur
            Buchungsverwaltung (der &bdquo;Dienst&ldquo;). Diese Datenschutzerkl&auml;rung erl&auml;utert,
            wie wir Ihre personenbezogenen Daten erheben, verwenden, offenlegen und
            sch&uuml;tzen, wenn Sie unseren Dienst nutzen, in &Uuml;bereinstimmung mit der
            EU-Datenschutz-Grundverordnung (DSGVO), dem Schweizer Bundesgesetz &uuml;ber
            den Datenschutz (nDSG) und anderen anwendbaren Datenschutzgesetzen.
          </p>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">1. Verantwortliche Stelle</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Bedly<br />
              Schweiz<br />
              E-Mail: privacy@bedly.io
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">2. Daten, die wir erheben</h2>

            <h3 className="text-base font-semibold text-foreground">2.1 Daten von Unterkunftsverwaltern (Kontoinhaber)</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Kontoinformationen:</strong> Name, E-Mail-Adresse, Passwort (gehasht), Telefonnummer</li>
              <li><strong className="text-foreground">Unterkunftsinformationen:</strong> Name der Unterkunft, Adresse, Beschreibung, Fotos, Einstellungen</li>
              <li><strong className="text-foreground">Nutzungsdaten:</strong> Anmeldezeitpunkte, genutzte Funktionen, besuchte Seiten</li>
              <li><strong className="text-foreground">Zahlungsdaten:</strong> Werden von Stripe verarbeitet &mdash; wir speichern keine Kreditkartendaten</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground">2.2 G&auml;stedaten (im Auftrag der Unterkunftsverwalter verarbeitet)</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Buchungsinformationen:</strong> Name, E-Mail, Telefon, Check-in-/Check-out-Daten, Buchungsreferenz</li>
              <li><strong className="text-foreground">Identit&auml;tsdokumente:</strong> Reisepass-/Ausweisfotos, die von erwachsenen G&auml;sten &uuml;ber einen pers&ouml;nlichen signierten Link hochgeladen werden. Verschl&uuml;sselt in einem privaten Bucket gespeichert; der Zugriff wird ausschliesslich dem Gastgeber (Verantwortlicher) gew&auml;hrt. Aufbewahrt f&uuml;r 6 Monate nach Check-out gem&auml;ss italienischem Recht, danach automatisch gel&ouml;scht.</li>
              <li><strong className="text-foreground">Kommunikation:</strong> &Uuml;ber die Plattform ausgetauschte Nachrichten</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground">2.3 Automatisch erhobene Daten</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>IP-Adresse, Browsertyp, Ger&auml;tetyp</li>
              <li>Cookies und &auml;hnliche Technologien (siehe unsere <a href="/de/cookies" className="text-primary hover:underline">Cookie-Richtlinie</a>)</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">3. Wie wir Ihre Daten verwenden</h2>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Zweck</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Rechtsgrundlage (DSGVO)</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border"><td className="px-4 py-3">Bereitstellung und Wartung des Dienstes</td><td className="px-4 py-3">Vertragserf&uuml;llung (Art. 6 Abs. 1 lit. b)</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Verarbeitung von Buchungen und Zahlungen</td><td className="px-4 py-3">Vertragserf&uuml;llung (Art. 6 Abs. 1 lit. b)</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Versand transaktionaler E-Mails</td><td className="px-4 py-3">Vertragserf&uuml;llung (Art. 6 Abs. 1 lit. b)</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">KI-gest&uuml;tzte Funktionen (Nachrichtenvorschl&auml;ge, Concierge)</td><td className="px-4 py-3">Berechtigtes Interesse (Art. 6 Abs. 1 lit. f)</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Verbesserung des Dienstes und Fehlerbehebung</td><td className="px-4 py-3">Berechtigtes Interesse (Art. 6 Abs. 1 lit. f)</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Erf&uuml;llung gesetzlicher Pflichten (z.B. Steuerunterlagen)</td><td className="px-4 py-3">Rechtliche Verpflichtung (Art. 6 Abs. 1 lit. c)</td></tr>
                  <tr><td className="px-4 py-3">Marketingkommunikation (nur mit Einwilligung)</td><td className="px-4 py-3">Einwilligung (Art. 6 Abs. 1 lit. a)</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">4. KI-Verarbeitung</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Unser Dienst nutzt KI f&uuml;r:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Erstellung vorgeschlagener Antworten auf G&auml;stenachrichten (Anthropic Claude)</li>
              <li>Beantwortung von G&auml;stefragen &uuml;ber den KI-Concierge (Anthropic Claude)</li>
              <li>Erstellung von Unterkunftsbeschreibungen und &Uuml;bersetzungen (Anthropic Claude)</li>
              <li>Extraktion von Compliance-Feldern aus Ausweisdokumenten beim Check-in (Anthropic Claude Vision)</li>
              <li>Abgleich des Selfies des Gastes mit dem Foto auf dem Ausweisdokument zur gesetzlichen De-visu-Identit&auml;tspr&uuml;fung &mdash; italienisches TULPS Art. 109 (Didit face-compare + Anthropic Claude Vision)</li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Die KI-Verarbeitung erfolgt serverseitig. An KI-Anbieter &uuml;bermittelte Daten
              werden nicht zum Training ihrer Modelle verwendet. Wir haben
              Auftragsverarbeitungsvertr&auml;ge sowohl mit Anthropic als auch mit Didit
              abgeschlossen, die die DSGVO-Konformit&auml;t sicherstellen.
              Ausweisfotos und Selfies, die f&uuml;r den Gesichtsabgleich verwendet werden,
              werden in der EU verarbeitet und nach der R&uuml;ckmeldung
              vom KI-Anbieter gel&ouml;scht (Bedly speichert sie ausschliesslich zu
              Compliance-Pr&uuml;fzwecken verschl&uuml;sselt).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">5. Datenweitergabe</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Wir geben personenbezogene Daten nur an folgende Empf&auml;nger weiter:</p>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Empf&auml;nger</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Zweck</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Standort</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border"><td className="px-4 py-3">Supabase</td><td className="px-4 py-3">Datenspeicherung und Authentifizierung</td><td className="px-4 py-3">EU (AWS Frankfurt)</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Vercel</td><td className="px-4 py-3">Anwendungshosting</td><td className="px-4 py-3">EU/USA</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Stripe</td><td className="px-4 py-3">Zahlungsabwicklung</td><td className="px-4 py-3">EU/USA</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Resend</td><td className="px-4 py-3">Transaktionale E-Mails</td><td className="px-4 py-3">USA</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Anthropic</td><td className="px-4 py-3">KI-Funktionen (Nachrichten, Concierge, Dokumentenfeld-Extraktion, Gesichtsabgleich)</td><td className="px-4 py-3">USA</td></tr>
                  <tr><td className="px-4 py-3">Didit</td><td className="px-4 py-3">Gesichtsabgleich und Liveness-Erkennung zur gesetzlichen Identit&auml;tspr&uuml;fung beim Check-in (TULPS Art. 109)</td><td className="px-4 py-3">EU</td></tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              F&uuml;r Auftragsverarbeiter mit Sitz in den USA st&uuml;tzen wir uns auf
              Standardvertragsklauseln (SCC) und/oder das EU-US-Datenschutzrahmenwerk,
              soweit anwendbar.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">6. Datenspeicherung</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Kontodaten:</strong> Gespeichert, solange das Konto aktiv ist + 30 Tage nach L&ouml;schung</li>
              <li><strong className="text-foreground">G&auml;ste-Buchungsdaten:</strong> Gem&auml;ss steuerrechtlichen Anforderungen aufbewahrt (in der Regel 10 Jahre f&uuml;r Finanzunterlagen)</li>
              <li><strong className="text-foreground">Identit&auml;tsdokumente:</strong> 6 Monate nach Check-out automatisch gel&ouml;scht (gem&auml;ss italienischem Recht)</li>
              <li><strong className="text-foreground">Nachrichten:</strong> Gespeichert, solange das Konto aktiv ist</li>
              <li><strong className="text-foreground">Demo-Konten:</strong> Nach 24 Stunden automatisch gel&ouml;scht</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">7. Ihre Rechte</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Gem&auml;ss DSGVO und nDSG haben Sie das Recht auf:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Auskunft</strong> &uuml;ber Ihre personenbezogenen Daten</li>
              <li><strong className="text-foreground">Berichtigung</strong> unrichtiger Daten</li>
              <li><strong className="text-foreground">L&ouml;schung</strong> Ihrer Daten (&bdquo;Recht auf Vergessenwerden&ldquo;)</li>
              <li><strong className="text-foreground">Einschr&auml;nkung</strong> der Verarbeitung</li>
              <li><strong className="text-foreground">Daten&uuml;bertragbarkeit</strong> an einen anderen Dienst</li>
              <li><strong className="text-foreground">Widerspruch</strong> gegen die Verarbeitung auf Basis berechtigter Interessen</li>
              <li><strong className="text-foreground">Widerruf der Einwilligung</strong> jederzeit</li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Um Ihre Rechte auszu&uuml;ben, schreiben Sie uns an <strong className="text-foreground">privacy@bedly.io</strong>. Wir werden innerhalb von 30 Tagen antworten.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">8. Datensicherheit</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Alle Daten sind w&auml;hrend der &Uuml;bertragung (TLS 1.3) und im Ruhezustand verschl&uuml;sselt</li>
              <li>Row Level Security (RLS)-Richtlinien isolieren Daten zwischen Mandanten</li>
              <li>Authentifizierung &uuml;ber Supabase Auth mit sicheren Sitzungscookies</li>
              <li>Ratenbegrenzung auf allen API-Endpunkten</li>
              <li>Eingabevalidierung mit Zod-Schemas</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">9. Internationale Daten&uuml;bermittlungen</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Einige unserer Auftragsverarbeiter befinden sich ausserhalb der Schweiz/EU.
              Wir stellen einen angemessenen Schutz durch Standardvertragsklauseln,
              Angemessenheitsbeschl&uuml;sse oder das EU-US-Datenschutzrahmenwerk sicher.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">10. Datenschutz von Kindern</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Unser Dienst richtet sich nicht an Personen unter 16 Jahren. Wir erheben wissentlich keine Daten von Kindern.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">11. Google-Business-Profile-Daten</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Wenn Sie Ihr Google Business Profile mit Bedly verbinden, greifen wir
              auf die Bewertungen der von Ihnen ausdr&uuml;cklich ausgew&auml;hlten
              Standorte zu, und zwar &uuml;ber die Google-Business-Profile-APIs und
              den Berechtigungsbereich (Scope){" "}
              <code className="text-foreground">business.manage</code>,
              ausschliesslich um (a) diese Bewertungen in Ihrem Bedly-Dashboard
              anzuzeigen und (b) Antworten zu ver&ouml;ffentlichen, die Sie
              verfassen oder freigeben. Wir &auml;ndern keine anderen Daten des
              Business Profile und greifen nicht auf Standorte zu, die Sie nicht
              verbunden haben. Aktualisierungstoken (Refresh-Token) werden
              verschl&uuml;sselt gespeichert und ausschliesslich f&uuml;r die
              Synchronisierung von Bewertungen und die von Ihnen veranlassten
              Antworten verwendet. Diese Google-Nutzerdaten werden nur Ihnen, dem
              authentifizierten Unterkunftsinhaber, angezeigt; sie werden niemals
              verkauft oder an Dritte weitergegeben; und die Verwendung und
              &Uuml;bermittlung der von den Google-APIs erhaltenen Informationen
              durch Bedly entspricht der{" "}
              <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Google API Services User Data Policy</a>,
              einschliesslich der Limited-Use-Anforderungen (eingeschr&auml;nkte
              Nutzung). Sie k&ouml;nnen den Zugriff jederzeit unter Einstellungen
              &rarr; Integrationen oder &uuml;ber die Berechtigungen Ihres
              Google-Kontos widerrufen.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">12. &Auml;nderungen dieser Erkl&auml;rung</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Wir k&ouml;nnen diese Erkl&auml;rung von Zeit zu Zeit aktualisieren. Wir werden Sie &uuml;ber wesentliche &Auml;nderungen per E-Mail oder durch einen Hinweis im Dienst informieren.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">13. Kontakt</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              F&uuml;r Datenschutzanfragen: <strong className="text-foreground">privacy@bedly.io</strong>
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">Sie haben zudem das Recht, eine Beschwerde bei einer Aufsichtsbeh&ouml;rde einzureichen:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Schweiz: <a href="https://www.edoeb.admin.ch" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">ED&Ouml;B</a></li>
              <li>Deutschland: <a href="https://www.bfdi.bund.de" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">BfDI &mdash; Bundesbeauftragter f&uuml;r den Datenschutz und die Informationsfreiheit</a></li>
            </ul>
          </section>
        </article>
      </main>
      <MarketingFooter locale="de" />
    </div>
  );
}
