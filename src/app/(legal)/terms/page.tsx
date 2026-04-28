export const metadata = {
  title: "Terms of Service — Bedly",
  description: "Terms of Service for the Bedly booking management platform. Plans, pricing, acceptable use, and data ownership.",
  alternates: { canonical: "https://bedly.io/terms" },
};

export default function TermsPage() {
  return (
    <article className="space-y-8">
      <header>
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Terms of Service</h1>
        <p className="text-sm text-muted-foreground mt-2">Last updated: April 10, 2026</p>
      </header>

      <p className="text-base text-muted-foreground leading-relaxed">
        These Terms of Service (&ldquo;Terms&rdquo;) govern your use of the Bedly platform
        (&ldquo;Service&rdquo;) operated by Bedly, Switzerland (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;). By
        creating an account or using the Service, you agree to these Terms.
      </p>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">1. The Service</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Bedly is a cloud-based booking management platform for small hospitality
          businesses. The Service includes: a booking management dashboard, guest
          booking widget, AI-powered features, communication tools, and related services.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">2. Account Registration</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>You must be at least 18 years old to create an account</li>
          <li>You must provide accurate and complete information</li>
          <li>You are responsible for maintaining the security of your account credentials</li>
          <li>You must notify us immediately of any unauthorized access</li>
          <li>One account per property manager (multiple properties allowed on Business plan)</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">3. Plans &amp; Pricing</h2>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50">
                <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Plan</th>
                <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Price</th>
                <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Key Limits</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              <tr className="border-b border-border"><td className="px-4 py-3">Free</td><td className="px-4 py-3">&euro;0/month</td><td className="px-4 py-3">1 room, 10 bookings/month</td></tr>
              <tr className="border-b border-border"><td className="px-4 py-3">Pro</td><td className="px-4 py-3">&euro;49/month</td><td className="px-4 py-3">15 rooms, unlimited bookings</td></tr>
              <tr><td className="px-4 py-3">Business</td><td className="px-4 py-3">&euro;149/month</td><td className="px-4 py-3">50 rooms, multi-property</td></tr>
            </tbody>
          </table>
        </div>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>Prices are in EUR and exclude applicable taxes (VAT/IVA)</li>
          <li>Billing is monthly, charged at the start of each billing period</li>
          <li>You may upgrade, downgrade, or cancel at any time</li>
          <li>Downgrades take effect at the end of the current billing period</li>
          <li>No refunds for partial months</li>
          <li>We reserve the right to change pricing with 30 days notice</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">4. Payment Processing</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Payments are processed by Stripe. By subscribing to a paid plan, you agree
          to Stripe&apos;s <a href="https://stripe.com/legal" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Terms of Service</a>.
          We do not store your credit card information.
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Guest payments processed through the booking widget are between the property
          manager and the guest. Bedly acts as a technology provider, not a payment
          intermediary. Standard Stripe processing fees apply.
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Guest payments are charged directly to the property manager&apos;s connected
          Stripe account via Stripe Connect. Bedly never holds, custodies, or transfers
          guest funds. The property manager is the merchant of record for each booking
          and is responsible for refunds, chargebacks, disputes, applicable taxes (VAT
          and otherwise), and compliance with payment-related regulations in their
          jurisdiction. Stripe processing fees are deducted from each payment by Stripe
          and are not collected by Bedly.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">5. Your Responsibilities</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">As a property manager using Bedly, you are responsible for:</p>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>The accuracy of your property information, pricing, and availability</li>
          <li>Compliance with local hospitality laws and regulations</li>
          <li>Guest data processing in accordance with GDPR (you are the data controller; we are the data processor)</li>
          <li>Reporting guest data to local authorities where required</li>
          <li>Collecting and remitting applicable tourist taxes</li>
          <li>Ensuring your property meets health and safety standards</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">6. AI Features</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>AI-generated content is provided as-is and should be reviewed before sending</li>
          <li>We do not guarantee the accuracy of AI-generated content</li>
          <li>AI features may be updated or modified without prior notice</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">7. Data Ownership</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li><strong className="text-foreground">Your data is yours.</strong> You retain all rights to your property information, guest data, bookings, and content</li>
          <li>We do not sell your data or use it for advertising</li>
          <li>You can export your data at any time (CSV export available)</li>
          <li>Upon account deletion, we delete your data within 30 days (except where retention is required by law)</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">8. Acceptable Use</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">You may not:</p>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>Use the Service for any illegal purpose</li>
          <li>Upload malicious content or exploit security vulnerabilities</li>
          <li>Resell or redistribute the Service without permission</li>
          <li>Create fake bookings or manipulate pricing/availability</li>
          <li>Use AI features to generate harmful or misleading content</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">9. Service Availability</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>We aim for 99.9% uptime but do not guarantee it</li>
          <li>We may perform maintenance with reasonable notice</li>
          <li>We are not liable for downtime caused by third-party services</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">10. Limitation of Liability</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>Bedly is provided &ldquo;as is&rdquo; without warranties of any kind</li>
          <li>We are not liable for lost bookings, revenue, or data resulting from interruptions</li>
          <li>Our total liability is limited to the amount you paid us in the 12 months preceding the claim</li>
          <li>We are not liable for indirect, incidental, or consequential damages</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">11. Termination</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          <li>You may cancel your account at any time from Settings</li>
          <li>We may suspend or terminate accounts that violate these Terms</li>
          <li>Upon termination, your data will be deleted within 30 days</li>
          <li>You can request a data export before account deletion</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">12. Changes to Terms</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          We may update these Terms from time to time. We will notify you of material
          changes at least 30 days in advance via email. Continued use after changes constitutes acceptance.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">13. Governing Law</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          These Terms are governed by the laws of Switzerland. Any disputes shall be
          resolved by the competent courts at the registered seat of Bedly in
          Switzerland. For EU consumers, mandatory consumer protection laws of your
          country of residence apply.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-foreground">14. Contact</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          For questions about these Terms: <strong className="text-foreground">legal@bedly.io</strong>
        </p>
      </section>
    </article>
  );
}
