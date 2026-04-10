export const metadata = { title: "Cookie Policy — KeyStay" };

export default function CookiePage() {
  return (
    <article className="prose prose-neutral max-w-none">
      <h1>Cookie Policy</h1>
      <p className="text-muted-foreground">Last updated: April 10, 2026</p>

      <p>
        This Cookie Policy explains how KeyStay ("we", "our", "us") uses cookies
        and similar technologies on our website and platform.
      </p>

      <h2>1. What Are Cookies</h2>
      <p>
        Cookies are small text files stored on your device when you visit a website.
        They are widely used to make websites work, improve performance, and provide
        information to website owners.
      </p>

      <h2>2. Cookies We Use</h2>

      <h3>Strictly Necessary Cookies</h3>
      <p>These cookies are essential for the Service to function. They cannot be disabled.</p>
      <table>
        <thead>
          <tr><th>Cookie</th><th>Provider</th><th>Purpose</th><th>Duration</th></tr>
        </thead>
        <tbody>
          <tr><td>sb-*-auth-token</td><td>Supabase</td><td>Authentication session</td><td>7 days</td></tr>
          <tr><td>sb-*-auth-token-code-verifier</td><td>Supabase</td><td>PKCE auth flow</td><td>Session</td></tr>
        </tbody>
      </table>

      <h3>Functional Cookies</h3>
      <p>These cookies remember your preferences.</p>
      <table>
        <thead>
          <tr><th>Cookie/Storage</th><th>Purpose</th><th>Duration</th></tr>
        </thead>
        <tbody>
          <tr><td>locale (localStorage)</td><td>Language preference</td><td>Persistent</td></tr>
          <tr><td>keystay-welcome-seen (localStorage)</td><td>Welcome tour shown</td><td>Persistent</td></tr>
          <tr><td>onboarding-dismissed (localStorage)</td><td>Onboarding checklist hidden</td><td>Persistent</td></tr>
          <tr><td>keystay-recent-searches (localStorage)</td><td>Search history</td><td>Persistent</td></tr>
          <tr><td>booking-widget-state (localStorage)</td><td>Booking progress (30 min expiry)</td><td>30 minutes</td></tr>
        </tbody>
      </table>

      <h3>Analytics Cookies</h3>
      <p>
        We currently do not use any analytics or tracking cookies. If we add
        analytics in the future, we will update this policy and ask for your consent.
      </p>

      <h3>Third-Party Cookies</h3>
      <p>
        We do not use advertising cookies. Third-party services we use (Supabase,
        Stripe) may set their own cookies when you interact with their services
        (e.g., during payment). Please refer to their cookie policies:
      </p>
      <ul>
        <li><a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer">Supabase Privacy Policy</a></li>
        <li><a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer">Stripe Privacy Policy</a></li>
      </ul>

      <h2>3. Managing Cookies</h2>
      <p>
        You can control cookies through your browser settings. Note that disabling
        essential cookies will prevent you from using the Service.
      </p>
      <ul>
        <li><a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer">Chrome</a></li>
        <li><a href="https://support.mozilla.org/en-US/kb/clear-cookies-and-site-data-firefox" target="_blank" rel="noopener noreferrer">Firefox</a></li>
        <li><a href="https://support.apple.com/guide/safari/manage-cookies-sfri11471/mac" target="_blank" rel="noopener noreferrer">Safari</a></li>
      </ul>

      <h2>4. Changes</h2>
      <p>
        We may update this Cookie Policy from time to time. Material changes will
        be communicated through the Service.
      </p>

      <h2>5. Contact</h2>
      <p>
        For questions about cookies:<br />
        Email: <strong>privacy@keystay.io</strong>
      </p>
    </article>
  );
}
