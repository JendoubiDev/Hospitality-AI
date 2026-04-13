"use client";

import { useState } from "react";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { FadeIn } from "@/components/marketing/FadeIn";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  {
    id: "getting-started",
    label: "Getting started",
    items: [
      { q: "How long does it take to set up Bedly?", a: "Most property managers are live in under 15 minutes. Bedly offers two setup options: an AI-powered chat assistant that creates your property conversationally, or a step-by-step wizard where you add your property name, address, rooms (with photos, prices, amenities), and extras. At the end, you receive your booking page link and dashboard credentials by email." },
      { q: "Do I need technical skills?", a: "No technical skills are required. Bedly is designed for hospitality people, not developers. You receive a shareable booking link that works anywhere — Instagram bio, WhatsApp status, email signature, or your existing website via a simple embed code." },
      { q: "How do I share my booking page?", a: "You get a unique link (e.g. bedly.io/book/your-property). Share it anywhere: Instagram bio, WhatsApp status, your website, email signature, QR code at your reception, or Google Business profile." },
      { q: "Can I customize my booking page?", a: "Yes. On Pro and Business plans you can add your logo, brand colors, and tagline. The booking widget automatically matches your branding." },
    ],
  },
  {
    id: "pricing",
    label: "Pricing & Billing",
    items: [
      { q: "Is there a free plan?", a: "Yes. The Free plan includes 1 room, 10 bookings per month, 2 extras, a booking widget, dashboard with calendar, and guest CRM. It has a 5% fee on payments. Upgrade to Pro (€29/month) for up to 5 rooms, unlimited bookings, 0% fees, and AI features." },
      { q: "What are the paid plans?", a: "Pro (€29/month): 5 rooms, unlimited bookings, 0% fees, AI concierge, custom branding, team management. Business (€59/month): 10 rooms, multi-property, white-label, priority support. All plans include a 14-day free trial." },
      { q: "How does billing work?", a: "Monthly billing via Stripe. You can upgrade, downgrade, or cancel at any time from your account settings. Downgrades take effect at the end of the billing period." },
      { q: "Are there any hidden fees?", a: "No hidden fees. The only costs are your monthly plan + standard Stripe processing fees (1.4% + €0.25 per transaction) which are charged by Stripe, not Bedly." },
      { q: "What happens if I cancel?", a: "Your data is retained for 30 days after cancellation. You can export everything (CSV) before deleting. After 30 days, data is permanently removed." },
    ],
  },
  {
    id: "booking",
    label: "Bookings & Guests",
    items: [
      { q: "How does the booking process work for guests?", a: "Guests click your booking link, select dates, choose a room, optionally add extras, enter their name/email/phone (no account needed), review the summary, and pay via Stripe (card, Apple Pay, Google Pay). The whole process takes about 90 seconds." },
      { q: "What payment methods can guests use?", a: "Credit/debit cards (Visa, Mastercard, Amex), Apple Pay, and Google Pay. All processed securely by Stripe (PCI DSS Level 1 certified)." },
      { q: "Can I use Bedly alongside Booking.com or Airbnb?", a: "Yes. Many hosts use Bedly for direct bookings while keeping OTA listings. This hybrid approach lets you reduce OTA dependency gradually. Direct bookings have zero commissions vs 15-20% on OTAs." },
      { q: "What is the cancellation policy?", a: "You set your own cancellation policy. The default is free cancellation up to 48 hours before check-in. You can customize this in your property settings." },
      { q: "Do guests need to create an account?", a: "No. Guests book without creating an account. We only ask for name, email, and phone number. Returning guests are recognized by email and their info is auto-filled." },
    ],
  },
  {
    id: "features",
    label: "Features",
    items: [
      { q: "What is the AI concierge?", a: "The AI concierge is a chat assistant on your guest guide page. It answers guest questions about your property, local recommendations, check-in procedures — in any language, 24/7. Available on Pro and Business plans." },
      { q: "How does the AI reply suggestion work?", a: "When you receive a guest message in the inbox, Bedly suggests a reply using AI. You can accept, edit, or ignore the suggestion. It also auto-translates messages between languages." },
      { q: "What languages does Bedly support?", a: "The dashboard supports English, Italian, German, and French. The AI concierge can communicate with guests in any language automatically." },
      { q: "How does the calendar work?", a: "The calendar shows week and month views with all your rooms. You can see bookings at a glance, click to view details, and manage check-ins/check-outs. Availability updates in real-time." },
    ],
  },
  {
    id: "partners",
    label: "Partner Program",
    items: [
      { q: "How much can I earn as a partner?", a: "20% of the referred B&B's monthly plan, for 12 months. A single Pro referral earns you €69.60 over a year. 10 referrals can earn over €1,000/year." },
      { q: "When do I get paid?", a: "Monthly, by bank transfer, once your balance reaches €50." },
      { q: "Is there a limit on referrals?", a: "No limit. The more you refer, the more you earn." },
      { q: "How do I track my referrals?", a: "You receive a monthly email report with all your referrals, their status, and your total earnings." },
    ],
  },
  {
    id: "security",
    label: "Security & Privacy",
    items: [
      { q: "Is my data secure?", a: "Yes. We use Supabase with row-level security, Stripe for PCI-compliant payments, and all data is encrypted in transit (TLS 1.3) and at rest. We comply with GDPR and the Swiss nFADP." },
      { q: "Where is my data stored?", a: "Your data is stored in the EU (Frankfurt, Germany) on Supabase infrastructure powered by AWS. No data leaves the EU." },
      { q: "Do you sell my data?", a: "No. We never sell, share, or use your data for advertising. Your data is yours — you can export or delete it at any time." },
      { q: "Does Bedly support two-factor authentication?", a: "Yes. You can enable MFA/2FA with any TOTP authenticator app (Google Authenticator, Authy) from Settings → Account." },
    ],
  },
];

export default function HelpPage() {
  const [activeCategory, setActiveCategory] = useState("getting-started");
  const [openItem, setOpenItem] = useState<string | null>(null);

  const currentCategory = CATEGORIES.find((c) => c.id === activeCategory);

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: CATEGORIES.flatMap((cat) =>
              cat.items.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: { "@type": "Answer", text: item.a },
              }))
            ),
          }),
        }}
      />
      <MarketingNav />

      <section className="mx-auto max-w-6xl px-6 pt-20 pb-8 lg:pt-28">
        <FadeIn>
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground tracking-tight">
            Help center
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-lg">
            Find answers to common questions about Bedly. Can&apos;t find what you need? Email us at <a href="mailto:hello@bedly.io" className="text-primary hover:underline">hello@bedly.io</a>.
          </p>
        </FadeIn>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Category sidebar */}
          <div className="lg:col-span-1">
            <nav className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => { setActiveCategory(cat.id); setOpenItem(null); }}
                  className={cn(
                    "text-sm font-medium px-4 py-2 rounded-lg whitespace-nowrap text-left transition-colors",
                    activeCategory === cat.id
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </nav>
          </div>

          {/* FAQ items */}
          <div className="lg:col-span-3">
            <h2 className="text-xl font-bold text-foreground mb-6">{currentCategory?.label}</h2>
            <div className="divide-y divide-border">
              {currentCategory?.items.map((item, i) => {
                const key = `${activeCategory}-${i}`;
                return (
                  <div key={key} className="py-5">
                    <button
                      type="button"
                      className="w-full flex items-center justify-between gap-6 text-left"
                      onClick={() => setOpenItem(openItem === key ? null : key)}
                      aria-expanded={openItem === key}
                    >
                      <h3 className="font-semibold text-foreground text-sm">{item.q}</h3>
                      <span className="text-muted-foreground shrink-0 text-xl leading-none">
                        {openItem === key ? "−" : "+"}
                      </span>
                    </button>
                    <div className={cn(
                      "grid transition-all duration-300 ease-out",
                      openItem === key ? "grid-rows-[1fr] opacity-100 mt-3" : "grid-rows-[0fr] opacity-0"
                    )}>
                      <div className="overflow-hidden">
                        <p className="text-sm text-muted-foreground leading-relaxed">{item.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
