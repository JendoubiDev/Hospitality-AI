import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export const metadata = { title: "Cookie-Richtlinie — Bedly" };

export default function CookiePolicyPageDE() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav locale="de" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <article className="space-y-8">
          <header>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Cookie-Richtlinie</h1>
            <p className="text-sm text-muted-foreground mt-2">Letzte Aktualisierung: 13. April 2026</p>
          </header>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">1. Was sind Cookies</h2>
            <p>
              Cookies sind kleine Textdateien, die von Websites, die Sie besuchen, auf Ihrem Ger&auml;t gespeichert werden. Sie werden h&auml;ufig eingesetzt, um Websites effizient zu betreiben, den Websitebetreibern Informationen bereitzustellen und die Nutzererfahrung zu verbessern.
            </p>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">2. Wie wir Cookies verwenden</h2>
            <p>Bedly verwendet die folgenden Arten von Cookies:</p>

            <h3 className="text-base font-semibold text-foreground mt-4">Essenzielle Cookies (immer aktiv)</h3>
            <p>Diese Cookies sind f&uuml;r die Funktion der Website notwendig. Sie k&ouml;nnen nicht deaktiviert werden.</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Authentifizierungssitzung</strong> &mdash; Verwaltet von Supabase Auth. H&auml;lt Sie in Ihrem Dashboard angemeldet. L&auml;uft bei Abmeldung oder nach 7 Tagen Inaktivit&auml;t ab.</li>
              <li><strong>Cookie-Einwilligung</strong> &mdash; Speichert Ihre Cookie-Pr&auml;ferenz. L&auml;uft nach 365 Tagen ab.</li>
              <li><strong>CSRF-Schutz</strong> &mdash; Verhindert Cross-Site-Request-Forgery-Angriffe. Sitzungsbasiert.</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground mt-4">Funktionale Cookies</h3>
            <p>Diese Cookies erm&ouml;glichen erweiterte Funktionalit&auml;t und Personalisierung.</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Sprachpr&auml;ferenz</strong> &mdash; Speichert Ihre gew&auml;hlte Sprache (EN, IT, DE, FR). L&auml;uft nach 365 Tagen ab.</li>
              <li><strong>L&auml;ndererkennung</strong> &mdash; Speichert Ihr erkanntes Land f&uuml;r standortbasierte Preise (CHF/EUR). &Uuml;ber Vercel-Header gesetzt. L&auml;uft nach 24 Stunden ab.</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground mt-4">Analyse-Cookies (optional)</h3>
            <p>Diese Cookies helfen uns zu verstehen, wie Besucher unsere Website nutzen. Sie werden nur gesetzt, wenn Sie nicht-essenzielle Cookies akzeptieren.</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Sentry</strong> &mdash; Fehler&uuml;berwachung. Erfasst technische Fehler, um uns bei der Fehlerbehebung zu helfen. Es werden keine personenbezogenen Daten erhoben. Sitzungsbasiert.</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground mt-4">Cookies, die wir NICHT verwenden</h3>
            <ul className="list-disc list-inside space-y-1">
              <li>Keine Werbe- oder Tracking-Cookies</li>
              <li>Kein Google Analytics</li>
              <li>Kein Facebook Pixel</li>
              <li>Keine Marketing-Cookies von Drittanbietern</li>
            </ul>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">3. Cookies von Drittanbietern</h2>
            <p>Bei der Nutzung bestimmter Funktionen k&ouml;nnen Drittanbieter eigene Cookies setzen:</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Stripe</strong> &mdash; Zahlungsabwicklung. Setzt w&auml;hrend des Bezahlvorgangs Cookies zur Betrugserkennung und Zahlungssicherheit. Siehe <a href="https://stripe.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Stripe-Datenschutzerkl&auml;rung</a>.</li>
              <li><strong>Supabase</strong> &mdash; Authentifizierung und Datenbank. Setzt Sitzungscookies f&uuml;r die Authentifizierung. Siehe <a href="https://supabase.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Supabase-Datenschutzerkl&auml;rung</a>.</li>
            </ul>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">4. Cookies verwalten</h2>
            <p>
              Sie k&ouml;nnen Ihre Cookie-Pr&auml;ferenzen jederzeit &uuml;ber das Cookie-Banner verwalten, das bei Ihrem ersten Besuch unserer Website erscheint. Sie k&ouml;nnen Cookies auch &uuml;ber Ihre Browser-Einstellungen steuern:
            </p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Chrome:</strong> Einstellungen &rarr; Datenschutz und Sicherheit &rarr; Cookies</li>
              <li><strong>Firefox:</strong> Einstellungen &rarr; Datenschutz &amp; Sicherheit &rarr; Cookies</li>
              <li><strong>Safari:</strong> Einstellungen &rarr; Datenschutz &rarr; Website-Daten verwalten</li>
              <li><strong>Edge:</strong> Einstellungen &rarr; Datenschutz &rarr; Cookies</li>
            </ul>
            <p>
              Bitte beachten Sie, dass das Deaktivieren essenzieller Cookies dazu f&uuml;hren kann, dass Sie bestimmte Funktionen von Bedly nicht nutzen k&ouml;nnen, z.B. die Anmeldung in Ihrem Dashboard.
            </p>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">5. Datenspeicherung</h2>
            <p>
              Alle Cookie-Daten werden in der Europ&auml;ischen Union (Frankfurt, Deutschland) verarbeitet. Wir halten die EU-Datenschutz-Grundverordnung (DSGVO) und das Schweizer Bundesgesetz &uuml;ber den Datenschutz (nDSG) ein.
            </p>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">6. Kontakt</h2>
            <p>
              Bei Fragen zur Verwendung von Cookies kontaktieren Sie uns unter{" "}
              <a href="mailto:privacy@bedly.io" className="text-primary hover:underline">privacy@bedly.io</a>.
            </p>
          </section>
        </article>
      </main>
      <MarketingFooter locale="de" />
    </div>
  );
}
