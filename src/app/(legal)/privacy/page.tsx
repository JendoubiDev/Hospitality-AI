export const metadata = {
  title: "Privacy Policy — Bedly",
  description: "Learn how Bedly collects, uses, and protects your personal data. GDPR and Swiss nFADP compliant.",
  alternates: { canonical: "https://bedly.io/privacy" },
};

export default function PrivacyPage() {
  return (
    <article className="space-y-8">
      <header>
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground mt-2">Last updated: April 10, 2026</p>
      </header>

      <p className="text-base text-muted-foreground leading-relaxed">
        Bedly (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) operates the Bedly booking management platform
        (the &ldquo;Service&rdquo;). This Privacy Policy explains how we collect, use, disclose,
        and safeguard your personal data when you use our Service, in compliance with
        the EU General Data Protection Regulation (GDPR), the Swiss Federal Act on
        Data Protection (nFADP/DSG), and other applicable data protection laws.
      </p>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">1. Data Controller</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Bedly<br />
          Switzerland<br />
          Email: privacy@bedly.io
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">2. Data We Collect</h2>

        <h3 className="text-base font-semibold text-foreground">2.1 Property Manager Data (Account Holders)</h3>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li><strong className="text-foreground">Account information:</strong> Name, email address, password (hashed), phone number</li>
          <li><strong className="text-foreground">Property information:</strong> Property name, address, description, photos, settings</li>
          <li><strong className="text-foreground">Usage data:</strong> Login timestamps, features used, pages visited</li>
          <li><strong className="text-foreground">Payment data:</strong> Processed by Stripe — we do not store credit card details</li>
        </ul>

        <h3 className="text-base font-semibold text-foreground">2.2 Guest Data (Processed on Behalf of Property Managers)</h3>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li><strong className="text-foreground">Booking information:</strong> Name, email, phone, check-in/check-out dates, booking reference</li>
          <li><strong className="text-foreground">Guest manifest (Italian properties):</strong> For stays in Italy, every overnight guest is registered as required by TULPS Art. 109 / Alloggiati Web. We collect full name, date of birth, place of birth, nationality, and (for adults) email. Minors do not require a document; their data is recorded for the manifest only.</li>
          <li><strong className="text-foreground">Identity documents:</strong> Passport/ID photos uploaded by adult guests via a personal signed link. Stored encrypted in a private bucket; access is granted to the host (data controller) only. Retained for 6 months from check-out as required by Italian law, then automatically deleted.</li>
          <li><strong className="text-foreground">Communication:</strong> Messages exchanged through the platform</li>
        </ul>

        <h3 className="text-base font-semibold text-foreground">2.2bis Roles for Guest Manifest Data</h3>
        <p className="text-sm text-muted-foreground">
          For the per-guest manifest collected to comply with Italian law (TULPS
          Art. 109), the property manager (host) is the <strong className="text-foreground">data controller</strong> —
          they decide the purpose (compliance with municipal registration
          requirements) and remain responsible for transmission to the
          competent authorities. Bedly acts solely as a <strong className="text-foreground">data processor</strong>
          (Art. 28 GDPR), providing the collection, storage, and export tools
          under documented instructions in the host&apos;s Data Processing
          Agreement.
        </p>

        <h3 className="text-base font-semibold text-foreground">2.3 Automatically Collected Data</h3>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>IP address, browser type, device type</li>
          <li>Cookies and similar technologies (see our <a href="/cookies" className="text-primary hover:underline">Cookie Policy</a>)</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">3. How We Use Your Data</h2>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50">
                <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Purpose</th>
                <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Legal Basis (GDPR)</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border"><td className="px-4 py-3">Provide and maintain the Service</td><td className="px-4 py-3">Contract performance (Art. 6(1)(b))</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Process bookings and payments</td><td className="px-4 py-3">Contract performance (Art. 6(1)(b))</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Send transactional emails</td><td className="px-4 py-3">Contract performance (Art. 6(1)(b))</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">AI-powered features (message suggestions, concierge)</td><td className="px-4 py-3">Legitimate interest (Art. 6(1)(f))</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Improve the Service and fix bugs</td><td className="px-4 py-3">Legitimate interest (Art. 6(1)(f))</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Comply with legal obligations (e.g., tax records)</td><td className="px-4 py-3">Legal obligation (Art. 6(1)(c))</td></tr>
              <tr><td className="px-4 py-3">Marketing communications (only with consent)</td><td className="px-4 py-3">Consent (Art. 6(1)(a))</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">4. AI Processing</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">Our Service uses AI for:</p>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>Generating suggested replies to guest messages (Anthropic Claude)</li>
          <li>Answering guest questions through the AI concierge (Anthropic Claude)</li>
          <li>Generating property descriptions and translations (Anthropic Claude)</li>
          <li>Extracting compliance fields from identity documents at check-in (Anthropic Claude Vision)</li>
          <li>Comparing the guest&apos;s selfie with the photo on their identity document for legal de visu verification &mdash; Italian TULPS Art. 109 (Didit face-compare + Anthropic Claude Vision)</li>
        </ul>
        <p className="text-sm text-muted-foreground leading-relaxed">
          AI processing is performed server-side. Data sent to AI providers is not
          used to train their models. We have Data Processing Agreements with both
          Anthropic and Didit that ensure GDPR compliance.
          Identity document photos and selfies used for face-match are processed in
          the EU and deleted from the AI provider after the
          response is returned (they are retained by Bedly only as required for
          compliance audit, encrypted at rest).
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">5. Data Sharing</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">We share personal data only with:</p>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50">
                <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Recipient</th>
                <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Purpose</th>
                <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Location</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border"><td className="px-4 py-3">Supabase</td><td className="px-4 py-3">Data storage &amp; authentication</td><td className="px-4 py-3">EU (AWS Frankfurt)</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Vercel</td><td className="px-4 py-3">Application hosting &amp; serverless functions</td><td className="px-4 py-3">EU/US</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Stripe</td><td className="px-4 py-3">Payment processing</td><td className="px-4 py-3">EU/US</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Resend</td><td className="px-4 py-3">Transactional emails</td><td className="px-4 py-3">US</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Anthropic</td><td className="px-4 py-3">AI features (messaging, concierge, document field extraction, face-match)</td><td className="px-4 py-3">US</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Didit</td><td className="px-4 py-3">Face-match and liveness detection for legal identity verification at check-in (TULPS Art. 109)</td><td className="px-4 py-3">EU</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Sentry</td><td className="px-4 py-3">Error monitoring and crash reporting (no PII in payloads — emails truncated to domain)</td><td className="px-4 py-3">US</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">PostHog</td><td className="px-4 py-3">Product analytics (session events, feature flags — only with cookie consent)</td><td className="px-4 py-3">EU (PostHog Cloud EU)</td></tr>
              <tr><td className="px-4 py-3">Twilio Verify</td><td className="px-4 py-3">Phone number verification via SMS OTP</td><td className="px-4 py-3">US</td></tr>
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          For US-based processors, we rely on Standard Contractual Clauses (SCCs)
          and/or the EU-US Data Privacy Framework where applicable.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">6. Data Retention</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li><strong className="text-foreground">Account data:</strong> Retained while account is active + 30 days after deletion</li>
          <li><strong className="text-foreground">Guest booking data:</strong> Retained as required by tax law (typically 10 years for financial records)</li>
          <li><strong className="text-foreground">Identity documents:</strong> Auto-deleted 6 months after check-out (as required by Italian law)</li>
          <li><strong className="text-foreground">Messages:</strong> Retained while account is active</li>
          <li><strong className="text-foreground">Demo accounts:</strong> Auto-deleted after 24 hours</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">7. Your Rights</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">Under GDPR and nFADP, you have the right to:</p>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li><strong className="text-foreground">Access</strong> your personal data</li>
          <li><strong className="text-foreground">Rectify</strong> inaccurate data</li>
          <li><strong className="text-foreground">Delete</strong> your data (&ldquo;right to be forgotten&rdquo;)</li>
          <li><strong className="text-foreground">Restrict</strong> processing</li>
          <li><strong className="text-foreground">Port</strong> your data to another service</li>
          <li><strong className="text-foreground">Object</strong> to processing based on legitimate interest</li>
          <li><strong className="text-foreground">Withdraw consent</strong> at any time</li>
        </ul>
        <p className="text-sm text-muted-foreground leading-relaxed">
          To exercise your rights, email us at <strong className="text-foreground">privacy@bedly.io</strong>. We will respond within 30 days.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">8. Data Security</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>All data encrypted in transit (TLS 1.3) and at rest</li>
          <li>Row Level Security (RLS) policies isolate data between tenants</li>
          <li>Authentication via Supabase Auth with secure session cookies</li>
          <li>Rate limiting on all API endpoints</li>
          <li>Input validation with Zod schemas</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">9. International Transfers</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Some of our processors are located outside Switzerland/EU. We ensure adequate
          protection through Standard Contractual Clauses, adequacy decisions, or the
          EU-US Data Privacy Framework.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">10. Children&apos;s Privacy</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Our Service is not directed to individuals under 16. We do not knowingly collect data from children.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">11. Google Business Profile Data</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          If you connect your Google Business Profile to Bedly, we access the
          reviews of the location(s) you explicitly select, using Google&apos;s
          Business Profile APIs and the <code className="text-foreground">business.manage</code> scope,
          solely to (a) display those reviews in your Bedly dashboard and
          (b) post replies you write or approve. We do not modify any other
          Business Profile data, and we do not access locations you have not
          connected. Refresh tokens are encrypted at rest and used only for
          review sync and replies you initiate. This Google user data is shown
          only to you, the authenticated property owner; it is never sold or
          shared with third parties; and Bedly&apos;s use and transfer of
          information received from Google APIs adheres to the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Google API Services User Data Policy</a>,
          including the Limited Use requirements. You can revoke access at any
          time from Settings &rarr; Integrations or from your Google Account
          permissions.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">12. Changes to This Policy</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          We may update this policy from time to time. We will notify you of material changes via email or a notice in the Service.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">13. Contact</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          For privacy inquiries: <strong className="text-foreground">privacy@bedly.io</strong>
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">You also have the right to lodge a complaint with a supervisory authority:</p>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>Switzerland: <a href="https://www.edoeb.admin.ch" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">FDPIC</a></li>
          <li>Italy: <a href="https://www.garanteprivacy.it" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Garante per la protezione dei dati personali</a></li>
        </ul>
      </section>
    </article>
  );
}
