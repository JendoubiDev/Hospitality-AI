export const metadata = {
  title: "Cookie Policy — Bedly",
  description: "How Bedly uses cookies. Essential, functional, and optional analytics cookies explained. No advertising trackers.",
  alternates: { canonical: "https://bedly.io/cookies" },
};

export default function CookiePolicyPage() {
  return (
    <article className="space-y-8">
      <header>
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Cookie Policy</h1>
        <p className="text-sm text-muted-foreground mt-2">Last updated: April 13, 2026</p>
      </header>

      <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">1. What Are Cookies</h2>
        <p>
          Cookies are small text files placed on your device by websites you visit. They are widely used to make websites work efficiently, provide information to site owners, and improve the user experience.
        </p>
      </section>

      <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">2. How We Use Cookies</h2>
        <p>Bedly uses the following types of cookies:</p>

        <h3 className="text-base font-semibold text-foreground mt-4">Essential Cookies (Always Active)</h3>
        <p>These cookies are necessary for the website to function. They cannot be disabled.</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Authentication session</strong> — Managed by Supabase Auth. Keeps you logged in to your dashboard. Expires when you log out or after 7 days of inactivity.</li>
          <li><strong>Cookie consent</strong> — Stores your cookie preference. Expires after 365 days.</li>
          <li><strong>CSRF protection</strong> — Prevents cross-site request forgery. Session-based.</li>
        </ul>

        <h3 className="text-base font-semibold text-foreground mt-4">Functional Cookies</h3>
        <p>These cookies enable enhanced functionality and personalization.</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Language preference</strong> — Stores your selected language (EN, IT, DE, FR). Expires after 365 days.</li>
          <li><strong>Country detection</strong> — Stores your detected country for geo-based pricing (CHF/EUR). Set via Vercel header. Expires after 24 hours.</li>
        </ul>

        <h3 className="text-base font-semibold text-foreground mt-4">Analytics Cookies (Optional)</h3>
        <p>These cookies help us understand how visitors use our website. They are only set if you accept non-essential cookies.</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>PostHog</strong> — Product analytics. Tracks page views and feature interactions to help us improve the product. Only activated with your consent. Stores a session identifier. Hosted on PostHog Cloud EU.</li>
        </ul>

        <h3 className="text-base font-semibold text-foreground mt-4">Error Monitoring (Server-side only)</h3>
        <p>Sentry captures application errors on our servers. It runs server-side only and does not set browser cookies. Emails are truncated to domain level (e.g. @gmail.com) in error reports.</p>

        <h3 className="text-base font-semibold text-foreground mt-4">Cookies We Do NOT Use</h3>
        <ul className="list-disc list-inside space-y-1">
          <li>No advertising or tracking cookies</li>
          <li>No Google Analytics</li>
          <li>No Facebook Pixel</li>
          <li>No third-party marketing cookies</li>
        </ul>
      </section>

      <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">3. Third-Party Cookies</h2>
        <p>When you use certain features, third-party services may set their own cookies:</p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Stripe</strong> — Payment processing. Sets cookies during checkout for fraud prevention and payment security. See <a href="https://stripe.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Stripe Privacy Policy</a>.</li>
          <li><strong>Supabase</strong> — Authentication and database. Sets session cookies for authentication. See <a href="https://supabase.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Supabase Privacy Policy</a>.</li>
        </ul>
      </section>

      <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">4. Managing Cookies</h2>
        <p>
          You can manage your cookie preferences at any time using the cookie banner that appears when you first visit our site. You can also control cookies through your browser settings:
        </p>
        <ul className="list-disc list-inside space-y-1">
          <li><strong>Chrome:</strong> Settings &rarr; Privacy and Security &rarr; Cookies</li>
          <li><strong>Firefox:</strong> Settings &rarr; Privacy &amp; Security &rarr; Cookies</li>
          <li><strong>Safari:</strong> Preferences &rarr; Privacy &rarr; Manage Website Data</li>
          <li><strong>Edge:</strong> Settings &rarr; Privacy &rarr; Cookies</li>
        </ul>
        <p>
          Please note that disabling essential cookies may prevent you from using certain features of Bedly, such as logging in to your dashboard.
        </p>
      </section>

      <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">5. Data Storage</h2>
        <p>
          All cookie data is processed in the European Union (Frankfurt, Germany). We comply with the EU General Data Protection Regulation (GDPR) and the Swiss Federal Act on Data Protection (nFADP).
        </p>
      </section>

      <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
        <h2 className="text-xl font-bold text-foreground">6. Contact</h2>
        <p>
          If you have questions about our use of cookies, contact us at{" "}
          <a href="mailto:privacy@bedly.io" className="text-primary hover:underline">privacy@bedly.io</a>.
        </p>
      </section>
    </article>
  );
}
