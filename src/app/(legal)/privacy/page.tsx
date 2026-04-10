export const metadata = { title: "Privacy Policy — KeyStay" };

export default function PrivacyPage() {
  return (
    <article className="prose prose-neutral max-w-none">
      <h1>Privacy Policy</h1>
      <p className="text-muted-foreground">Last updated: April 10, 2026</p>

      <p>
        KeyStay ("we", "our", "us") operates the KeyStay booking management platform
        (the "Service"). This Privacy Policy explains how we collect, use, disclose,
        and safeguard your personal data when you use our Service, in compliance with
        the EU General Data Protection Regulation (GDPR), the Swiss Federal Act on
        Data Protection (nFADP/DSG), and other applicable data protection laws.
      </p>

      <h2>1. Data Controller</h2>
      <p>
        KeyStay<br />
        Switzerland<br />
        Email: privacy@keystay.io
      </p>

      <h2>2. Data We Collect</h2>

      <h3>2.1 Property Manager Data (Account Holders)</h3>
      <ul>
        <li><strong>Account information:</strong> Name, email address, password (hashed), phone number</li>
        <li><strong>Property information:</strong> Property name, address, description, photos, settings</li>
        <li><strong>Usage data:</strong> Login timestamps, features used, pages visited</li>
        <li><strong>Payment data:</strong> Processed by Stripe — we do not store credit card details</li>
      </ul>

      <h3>2.2 Guest Data (Processed on Behalf of Property Managers)</h3>
      <ul>
        <li><strong>Booking information:</strong> Name, email, phone, check-in/check-out dates, booking reference</li>
        <li><strong>Identity documents:</strong> Passport/ID photos uploaded for verification (stored encrypted, auto-deleted after checkout + 30 days)</li>
        <li><strong>Communication:</strong> Messages exchanged through the platform</li>
      </ul>

      <h3>2.3 Automatically Collected Data</h3>
      <ul>
        <li>IP address, browser type, device type</li>
        <li>Cookies and similar technologies (see our <a href="/cookies">Cookie Policy</a>)</li>
      </ul>

      <h2>3. How We Use Your Data</h2>
      <table>
        <thead>
          <tr><th>Purpose</th><th>Legal Basis (GDPR)</th></tr>
        </thead>
        <tbody>
          <tr><td>Provide and maintain the Service</td><td>Contract performance (Art. 6(1)(b))</td></tr>
          <tr><td>Process bookings and payments</td><td>Contract performance (Art. 6(1)(b))</td></tr>
          <tr><td>Send transactional emails (confirmations, verification links)</td><td>Contract performance (Art. 6(1)(b))</td></tr>
          <tr><td>AI-powered features (message suggestions, document verification, concierge)</td><td>Legitimate interest (Art. 6(1)(f))</td></tr>
          <tr><td>Improve the Service and fix bugs</td><td>Legitimate interest (Art. 6(1)(f))</td></tr>
          <tr><td>Comply with legal obligations (e.g., tax records)</td><td>Legal obligation (Art. 6(1)(c))</td></tr>
          <tr><td>Marketing communications (only with consent)</td><td>Consent (Art. 6(1)(a))</td></tr>
        </tbody>
      </table>

      <h2>4. AI Processing</h2>
      <p>
        Our Service uses AI (powered by Anthropic Claude) for:
      </p>
      <ul>
        <li>Generating suggested replies to guest messages</li>
        <li>Verifying identity documents via computer vision</li>
        <li>Answering guest questions through the AI concierge</li>
        <li>Generating property descriptions and translations</li>
      </ul>
      <p>
        AI processing is performed server-side. Data sent to the AI provider is not
        used for training their models. We have a Data Processing Agreement with
        Anthropic that ensures GDPR compliance.
      </p>

      <h2>5. Data Sharing</h2>
      <p>We share personal data only with:</p>
      <table>
        <thead>
          <tr><th>Recipient</th><th>Purpose</th><th>Location</th></tr>
        </thead>
        <tbody>
          <tr><td>Supabase (database)</td><td>Data storage & authentication</td><td>EU (AWS Frankfurt)</td></tr>
          <tr><td>Vercel (hosting)</td><td>Application hosting</td><td>EU/US</td></tr>
          <tr><td>Stripe (payments)</td><td>Payment processing</td><td>EU/US</td></tr>
          <tr><td>Resend (email)</td><td>Transactional emails</td><td>US</td></tr>
          <tr><td>Anthropic (AI)</td><td>AI features</td><td>US</td></tr>
        </tbody>
      </table>
      <p>
        For US-based processors, we rely on Standard Contractual Clauses (SCCs)
        and/or the EU-US Data Privacy Framework where applicable.
      </p>

      <h2>6. Data Retention</h2>
      <ul>
        <li><strong>Account data:</strong> Retained while account is active + 30 days after deletion</li>
        <li><strong>Guest booking data:</strong> Retained for the duration required by the property manager, minimum as required by tax law (typically 10 years for financial records)</li>
        <li><strong>Identity documents:</strong> Auto-deleted 30 days after check-out</li>
        <li><strong>Messages:</strong> Retained while account is active</li>
        <li><strong>Demo accounts:</strong> Auto-deleted after 24 hours</li>
      </ul>

      <h2>7. Your Rights</h2>
      <p>Under GDPR and nFADP, you have the right to:</p>
      <ul>
        <li><strong>Access</strong> your personal data</li>
        <li><strong>Rectify</strong> inaccurate data</li>
        <li><strong>Delete</strong> your data ("right to be forgotten")</li>
        <li><strong>Restrict</strong> processing</li>
        <li><strong>Port</strong> your data to another service</li>
        <li><strong>Object</strong> to processing based on legitimate interest</li>
        <li><strong>Withdraw consent</strong> at any time</li>
      </ul>
      <p>
        To exercise your rights, email us at <strong>privacy@keystay.io</strong>.
        We will respond within 30 days.
      </p>

      <h2>8. Data Security</h2>
      <ul>
        <li>All data encrypted in transit (TLS 1.3) and at rest</li>
        <li>Row Level Security (RLS) policies isolate data between tenants</li>
        <li>Authentication via Supabase Auth with secure session cookies</li>
        <li>Rate limiting on all API endpoints</li>
        <li>Input validation with Zod schemas</li>
        <li>Regular security audits</li>
      </ul>

      <h2>9. International Transfers</h2>
      <p>
        Some of our processors are located outside Switzerland/EU. We ensure adequate
        protection through Standard Contractual Clauses, adequacy decisions, or the
        EU-US Data Privacy Framework.
      </p>

      <h2>10. Children's Privacy</h2>
      <p>
        Our Service is not directed to individuals under 16. We do not knowingly
        collect data from children.
      </p>

      <h2>11. Changes to This Policy</h2>
      <p>
        We may update this policy from time to time. We will notify you of material
        changes via email or a notice in the Service.
      </p>

      <h2>12. Contact</h2>
      <p>
        For privacy inquiries:<br />
        Email: <strong>privacy@keystay.io</strong>
      </p>
      <p>
        You also have the right to lodge a complaint with a supervisory authority:
      </p>
      <ul>
        <li>Switzerland: <a href="https://www.edoeb.admin.ch" target="_blank" rel="noopener noreferrer">FDPIC</a></li>
        <li>Italy: <a href="https://www.garanteprivacy.it" target="_blank" rel="noopener noreferrer">Garante per la protezione dei dati personali</a></li>
      </ul>
    </article>
  );
}
