export const metadata = { title: "Terms of Service — KeyStay" };

export default function TermsPage() {
  return (
    <article className="prose prose-neutral max-w-none">
      <h1>Terms of Service</h1>
      <p className="text-muted-foreground">Last updated: April 10, 2026</p>

      <p>
        These Terms of Service ("Terms") govern your use of the KeyStay platform
        ("Service") operated by KeyStay, Switzerland ("we", "our", "us"). By
        creating an account or using the Service, you agree to these Terms.
      </p>

      <h2>1. The Service</h2>
      <p>
        KeyStay is a cloud-based booking management platform for small hospitality
        businesses. The Service includes: a booking management dashboard, guest
        booking widget, AI-powered features, communication tools, and related
        services.
      </p>

      <h2>2. Account Registration</h2>
      <ul>
        <li>You must be at least 18 years old to create an account</li>
        <li>You must provide accurate and complete information</li>
        <li>You are responsible for maintaining the security of your account credentials</li>
        <li>You must notify us immediately of any unauthorized access</li>
        <li>One account per property manager (multiple properties allowed on Business plan)</li>
      </ul>

      <h2>3. Plans & Pricing</h2>
      <table>
        <thead>
          <tr><th>Plan</th><th>Price</th><th>Key Limits</th></tr>
        </thead>
        <tbody>
          <tr><td>Free</td><td>€0/month</td><td>1 property, 3 rooms</td></tr>
          <tr><td>Pro</td><td>€29/month</td><td>1 property, unlimited rooms</td></tr>
          <tr><td>Business</td><td>€59/month</td><td>Unlimited properties & rooms</td></tr>
        </tbody>
      </table>
      <ul>
        <li>Prices are in EUR and exclude applicable taxes (VAT/IVA)</li>
        <li>Billing is monthly, charged at the start of each billing period</li>
        <li>You may upgrade, downgrade, or cancel at any time</li>
        <li>Downgrades take effect at the end of the current billing period</li>
        <li>No refunds for partial months</li>
        <li>We reserve the right to change pricing with 30 days notice</li>
      </ul>

      <h2>4. Payment Processing</h2>
      <p>
        Payments are processed by Stripe. By subscribing to a paid plan, you agree
        to Stripe's <a href="https://stripe.com/legal" target="_blank" rel="noopener noreferrer">Terms of Service</a>.
        We do not store your credit card information.
      </p>
      <p>
        Guest payments processed through the booking widget are between the property
        manager and the guest. KeyStay acts as a technology provider, not a payment
        intermediary. Standard Stripe processing fees apply (1.4% + €0.25 per
        transaction for European cards).
      </p>

      <h2>5. Your Responsibilities</h2>
      <p>As a property manager using KeyStay, you are responsible for:</p>
      <ul>
        <li>The accuracy of your property information, pricing, and availability</li>
        <li>Compliance with local hospitality laws and regulations</li>
        <li>Guest data processing in accordance with GDPR (you are the data controller for guest data; we are the data processor)</li>
        <li>Reporting guest data to local authorities where required (e.g., Alloggiati Web in Italy)</li>
        <li>Collecting and remitting applicable tourist taxes</li>
        <li>Ensuring your property meets health and safety standards</li>
      </ul>

      <h2>6. AI Features</h2>
      <ul>
        <li>AI-generated content (message suggestions, descriptions, translations) is provided as-is and should be reviewed before sending to guests</li>
        <li>AI document verification is an assistance tool — you remain responsible for verifying guest identities as required by law</li>
        <li>We do not guarantee the accuracy of AI-generated content</li>
        <li>AI features may be updated or modified without prior notice</li>
      </ul>

      <h2>7. Data Ownership</h2>
      <ul>
        <li><strong>Your data is yours.</strong> You retain all rights to your property information, guest data, bookings, and content</li>
        <li>We do not sell your data or use it for advertising</li>
        <li>You can export your data at any time (CSV export available in the dashboard)</li>
        <li>Upon account deletion, we delete your data within 30 days (except where retention is required by law)</li>
      </ul>

      <h2>8. Acceptable Use</h2>
      <p>You may not:</p>
      <ul>
        <li>Use the Service for any illegal purpose</li>
        <li>Upload malicious content or attempt to exploit security vulnerabilities</li>
        <li>Resell or redistribute the Service without permission</li>
        <li>Create fake bookings or manipulate pricing/availability</li>
        <li>Use the AI features to generate harmful, discriminatory, or misleading content</li>
        <li>Exceed rate limits or abuse API endpoints</li>
      </ul>

      <h2>9. Service Availability</h2>
      <ul>
        <li>We aim for 99.9% uptime but do not guarantee it</li>
        <li>We may perform maintenance with reasonable notice</li>
        <li>We are not liable for downtime caused by third-party services (Supabase, Stripe, Vercel)</li>
        <li>Force majeure events are excluded from availability commitments</li>
      </ul>

      <h2>10. Limitation of Liability</h2>
      <p>
        To the maximum extent permitted by applicable law:
      </p>
      <ul>
        <li>KeyStay is provided "as is" without warranties of any kind</li>
        <li>We are not liable for lost bookings, revenue, or data resulting from Service interruptions</li>
        <li>Our total liability is limited to the amount you paid us in the 12 months preceding the claim</li>
        <li>We are not liable for indirect, incidental, or consequential damages</li>
      </ul>

      <h2>11. Termination</h2>
      <ul>
        <li>You may cancel your account at any time from Settings → Account</li>
        <li>We may suspend or terminate accounts that violate these Terms</li>
        <li>Upon termination, your data will be deleted within 30 days</li>
        <li>You can request a data export before account deletion</li>
      </ul>

      <h2>12. Changes to Terms</h2>
      <p>
        We may update these Terms from time to time. We will notify you of material
        changes at least 30 days in advance via email. Continued use after changes
        constitutes acceptance.
      </p>

      <h2>13. Governing Law & Disputes</h2>
      <p>
        These Terms are governed by the laws of Switzerland. Any disputes shall be
        resolved by the competent courts at the registered seat of KeyStay in
        Switzerland. For EU consumers, mandatory consumer protection laws of your
        country of residence apply.
      </p>

      <h2>14. Contact</h2>
      <p>
        For questions about these Terms:<br />
        Email: <strong>legal@keystay.io</strong>
      </p>
    </article>
  );
}
