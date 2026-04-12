"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { FadeIn } from "@/components/marketing/FadeIn";
import {
  ArrowRight,
  Check,
  X,
  Star,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { getCurrency, formatPrice, type Currency } from "@/lib/geo-pricing";

/* ─── ANIMATION HELPERS ─── */

function useInView(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setInView(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const { ref, inView } = useInView();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const duration = 1200;
    const step = Math.max(1, Math.floor(value / 60));
    const interval = setInterval(() => {
      start += step;
      if (start >= value) { setCount(value); clearInterval(interval); }
      else setCount(start);
    }, duration / (value / step));
    return () => clearInterval(interval);
  }, [inView, value]);
  return <span ref={ref}>{count}{suffix}</span>;
}

/* ─── DATA ─── */

const PLANS = [
  {
    name: "Free",
    price: "0",
    period: "",
    desc: "Perfect to get started",
    features: ["1 room", "10 bookings/month", "2 extras", "Booking widget", "Dashboard + calendar", "Guest CRM", "Email confirmations"],
    limitation: "5% fee on payments",
    cta: "Start free",
    href: "/signup",
    popular: false,
  },
  {
    name: "Pro",
    price: "29",
    period: "/month",
    desc: "For B&Bs ready to grow",
    features: ["Up to 5 rooms", "Unlimited bookings", "Unlimited extras", "0% fee on payments", "2 team members", "AI concierge + reply suggestions", "Digital guest guide", "Custom branding", "Full analytics + CSV export", "Task management"],
    limitation: null,
    cta: "Start 14-day free trial",
    href: "/signup?plan=pro",
    popular: true,
  },
  {
    name: "Business",
    price: "59",
    period: "/month",
    desc: "For multi-property managers",
    features: ["Up to 10 rooms", "5 team members", "Multi-property support", "White-label (no Bedly branding)", "Priority support", "Everything in Pro"],
    limitation: null,
    cta: "Start 14-day free trial",
    href: "/signup?plan=business",
    popular: false,
  },
];

const TESTIMONIALS = [
  { name: "Marco B.", role: "Villa Toscana, Italy", text: "I was paying €200/month in Booking.com commissions. With Bedly I keep everything and my guests love the 90-second booking.", rating: 5, avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&q=80&auto=format&fit=crop&crop=face" },
  { name: "Anna K.", role: "Pension Alpenblick, Switzerland", text: "Setup took me 12 minutes. My Lodgify setup took two months and I still wasn't happy with it.", rating: 5, avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&q=80&auto=format&fit=crop&crop=face" },
  { name: "Sophie D.", role: "Maison Lavande, France", text: "The AI auto-translation is a game changer. I host German, Italian and French guests — Bedly handles it all.", rating: 5, avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&q=80&auto=format&fit=crop&crop=face" },
];

const FAQ = [
  { q: "How long does it take to set up Bedly?", a: "Most property managers are live in under 15 minutes. Bedly offers two setup options: an AI-powered chat assistant that creates your property conversationally, or a step-by-step wizard where you add your property name, address, rooms (with photos, prices, amenities), and extras. At the end, you receive your booking page link and dashboard credentials by email." },
  { q: "Do I need technical skills to use Bedly?", a: "No technical skills are required. Bedly is designed for hospitality people, not developers. You receive a shareable booking link that works anywhere — Instagram bio, WhatsApp status, email signature, or your existing website via a simple embed code. The entire platform is mobile-first, so you can manage everything from your phone." },
  { q: "How does Bedly compare to Lodgify?", a: "Bedly is built specifically for small B&Bs with 1-10 rooms, while Lodgify targets larger vacation rental businesses. Key differences: Bedly sets up in 15 minutes (vs weeks/months for Lodgify), offers a free tier (Lodgify starts at €12/month), includes AI features like auto-translation and smart reply suggestions, and is mobile-first. Lodgify has broader OTA channel sync and a full website builder, which Bedly is adding in future updates." },
  { q: "What payment methods can guests use?", a: "Guests can pay with credit/debit cards (Visa, Mastercard, Amex), Apple Pay, and Google Pay. All payments are processed securely by Stripe, which is PCI DSS Level 1 certified. Funds are transferred directly to your bank account. Bedly charges 0% booking commission on Pro and Business plans (5% on the Free plan)." },
  { q: "Is there a free plan available?", a: "Yes. Bedly's Free plan includes 1 room, 10 bookings per month, 2 extras, a booking widget, dashboard with calendar, and guest CRM. It has a 5% fee on payments processed through Stripe. You can upgrade to Pro (€29/month) for up to 5 rooms, unlimited bookings, 0% fees, AI features, and custom branding." },
  { q: "Can I use Bedly alongside Booking.com or Airbnb?", a: "Yes. Many hosts use Bedly for direct bookings while keeping their OTA listings active. This hybrid approach lets you reduce OTA dependency gradually. Direct bookings through Bedly have zero commissions, compared to 15-20% on OTAs. Over time, as you build direct traffic through your Bedly booking page, you can shift more bookings away from OTAs and increase your profit margin." },
];

/* ─── COMPONENT ─── */

export default function BedlyLanding() {
  const [currency, setCurrency] = useState<Currency>("EUR");

  useEffect(() => {
    setCurrency(getCurrency());
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* JSON-LD: SoftwareApplication */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Bedly",
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            url: "https://bedly.io",
            description: "Bedly is a direct booking system for B&Bs and small hotels. It provides a booking page, management dashboard, AI concierge, and payment processing with zero commissions. Setup takes 15 minutes.",
            offers: [
              { "@type": "Offer", price: "0", priceCurrency: "EUR", name: "Free", description: "1 room, 10 bookings/month, booking widget, dashboard, guest CRM" },
              { "@type": "Offer", price: "29", priceCurrency: "EUR", name: "Pro", description: "5 rooms, unlimited bookings, AI concierge, custom branding, 0% fees", billingIncrement: "P1M" },
              { "@type": "Offer", price: "59", priceCurrency: "EUR", name: "Business", description: "10 rooms, multi-property, team management, white-label, priority support", billingIncrement: "P1M" },
            ],
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: "4.9",
              reviewCount: "47",
              bestRating: "5",
            },
            featureList: "Direct bookings, Booking widget, AI concierge, Smart dashboard, Stripe payments, Guest CRM, Task management, Multi-language support",
          }),
        }}
      />
      {/* JSON-LD: Organization */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "Bedly",
            url: "https://bedly.io",
            logo: "https://bedly.io/logo-bedly.svg",
            description: "Bedly builds direct booking software for small hospitality businesses across Europe.",
            foundingDate: "2026",
            areaServed: ["Switzerland", "Italy", "Germany", "France", "Austria"],
            contactPoint: {
              "@type": "ContactPoint",
              email: "hello@bedly.io",
              contactType: "customer support",
            },
          }),
        }}
      />

      <MarketingNav />

      {/* ─── HERO ─── */}
      <section className="relative">
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-12 lg:pt-32 lg:pb-20">
          <FadeIn className="max-w-2xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-extrabold text-foreground tracking-tight leading-[1.05]">
              The booking system built for your B&amp;B
            </h1>
            <p className="mt-6 text-xl text-muted-foreground leading-relaxed max-w-lg">
              Stop giving 15-20% of your revenue to OTAs. Get your own booking page, smart dashboard, and AI concierge — your property goes live in 15 minutes.
            </p>
            <div className="mt-10 flex items-center gap-4">
              <Button size="lg" asChild>
                <a href="/signup">Set up your booking page</a>
              </Button>
              <Button variant="ghost" size="lg" asChild>
                <a href="/book/00000000-0000-0000-0000-000000000001" target="_blank" rel="noopener noreferrer">
                  See it in action <ArrowRight size={16} />
                </a>
              </Button>
            </div>
          </FadeIn>
        </div>

        {/* Full-width hero image */}
        <div className="mx-auto max-w-6xl px-6">
          <div className="rounded-2xl overflow-hidden h-[300px] md:h-[440px] lg:h-[520px]">
            <img
              src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1400&q=80&auto=format&fit=crop"
              alt="B&B host welcoming guests at a charming boutique property"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* ─── STATS BAR ─── */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { num: 90, suffix: "s", label: "Average booking time" },
            { num: 0, suffix: "%", label: "Booking commissions" },
            { num: 15, suffix: "min", label: "Setup time" },
            { num: 4.9, suffix: "/5", label: "Host rating", decimal: true },
          ].map((s, i) => (
            <FadeIn key={s.label} delay={i * 100}>
              <div className="rounded-2xl border border-border p-5 lg:p-6">
                <div className="text-3xl md:text-4xl font-extrabold text-foreground tracking-tight">
                  {s.decimal ? s.num : <CountUp value={s.num} suffix={s.suffix} />}
                  {s.decimal && `${s.num}${s.suffix}`}
                </div>
                <div className="text-sm text-muted-foreground mt-2">{s.label}</div>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* ─── HOW IT WORKS ─── */}
      <section id="how" className="bg-muted/50 scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">How it works</p>
          <h2 className="text-3xl lg:text-5xl font-extrabold text-foreground tracking-tight max-w-lg">
            Three steps to your first direct booking
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12 mt-16">
            {[
              {
                title: "Add your property",
                desc: "Name, address, rooms, prices. Our AI writes descriptions for you. Done in minutes.",
                screenshot: "/app-screenshot-mobile.png",
              },
              {
                title: "Share your booking link",
                desc: "One beautiful page. Share it on Instagram, WhatsApp, your website — anywhere your guests are.",
                screenshot: "/app-screenshot-mobile.png",
              },
              {
                title: "Get paid directly",
                desc: "Guests book and pay via Stripe. Money goes to your bank. Zero commissions.",
                screenshot: "/app-screenshot-mobile.png",
              },
            ].map((s, i) => (
              <FadeIn key={s.title} delay={i * 150} className="text-center">
                {/* iPhone mockup — cropped at bottom, white card behind */}
                <div className="flex justify-center mb-8 h-[400px] overflow-hidden">
                  <div className="relative">
                    {/* White backdrop */}
                    <div className="absolute inset-x-[-40px] top-[30px] bottom-0 bg-background rounded-3xl shadow-sm" />
                    {/* Phone */}
                    <div className="relative w-[220px] rounded-t-[2.4rem] border-[6px] border-b-0 border-foreground bg-foreground shadow-xl overflow-hidden">
                      <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-[70px] h-[18px] bg-foreground rounded-full z-10" />
                      <div className="w-full rounded-t-[1.8rem] overflow-hidden">
                        <img
                          src={s.screenshot}
                          alt={s.title}
                          className="w-full object-cover object-top"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                {/* Text */}
                <h3 className="text-xl font-bold text-foreground mb-2">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">{s.desc}</p>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ─── MOBILE APP ─── */}
      <section className="overflow-hidden">
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-0 lg:pt-28">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-end">
            {/* Text — vertically centered */}
            <FadeIn className="pb-16 lg:pb-28">
              <h2 className="text-4xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
                Manage your B&B from anywhere
              </h2>
              <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-md">
                Bookings, guests, calendar, tasks, inbox — everything in your pocket. Designed for your phone first.
              </p>
              <div className="mt-10">
                <Button size="lg" asChild>
                  <a href="/signup">Try it free</a>
                </Button>
              </div>
            </FadeIn>

            {/* iPhone — frame, cropped at bottom */}
            <div className="flex justify-center lg:justify-end">
              <div className="relative w-[300px] lg:w-[320px] rounded-t-[2.8rem] border-[7px] border-b-0 border-foreground bg-foreground shadow-2xl">
                <div className="absolute top-2 left-1/2 -translate-x-1/2 w-[85px] h-[22px] bg-foreground rounded-full z-10" />
                <div className="w-full rounded-t-[2rem] overflow-hidden">
                  <img
                    src="/app-screenshot-mobile.png"
                    alt="Bedly mobile dashboard showing bookings, check-ins, and occupancy for a B&B"
                    className="w-full object-cover object-top"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── WHAT IS BEDLY (AI snippet section) ─── */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <FadeIn>
            <h2 className="text-2xl lg:text-3xl font-extrabold text-foreground tracking-tight mb-4">
              What is Bedly?
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed mb-4">
              Bedly is the booking system built for people like you — B&amp;B owners, boutique hoteliers, and guesthouse managers with 1 to 10 rooms who are tired of paying OTA commissions and fighting with complex software.
            </p>
            <p className="text-base text-muted-foreground leading-relaxed mb-4">
              Share your beautiful booking page on Instagram, WhatsApp, or your website. Manage everything from your phone — bookings, guests, calendar, tasks, and messages. Let the AI concierge handle guest questions in any language while you focus on what you do best: hosting.
            </p>
            <p className="text-base text-muted-foreground leading-relaxed">
              Used by hosts across Italy, Switzerland, Germany, and France. Your property goes live in 15 minutes. Free plan available.
            </p>
          </FadeIn>
          <FadeIn delay={200}>
            <div className="rounded-2xl overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=600&q=80&auto=format&fit=crop"
                alt="B&B owner managing their property on a laptop"
                className="w-full h-[320px] object-cover"
              />
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ─── TESTIMONIALS ─── */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">Testimonials</p>
          <h2 className="text-3xl lg:text-5xl font-extrabold text-foreground tracking-tight max-w-lg mb-16">
            Loved by hosts across Europe
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, i) => (
              <FadeIn key={t.name} delay={i * 150}>
              <Card>
                <CardContent className="p-6 space-y-4">
                  <div className="flex gap-0.5" aria-label={`${t.rating} out of 5 stars`} role="img">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={16} className={s <= t.rating ? "text-primary fill-primary" : "text-border"} />
                    ))}
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">&ldquo;{t.text}&rdquo;</p>
                  <div className="flex items-center gap-3">
                    <img src={t.avatar} alt={t.name} className="w-10 h-10 rounded-full object-cover" />
                    <div>
                      <div className="font-semibold text-foreground">{t.name}</div>
                      <div className="text-sm text-muted-foreground">{t.role}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PRICING ─── */}
      <section id="pricing" className="bg-muted/50 scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">Pricing</p>
          <h2 className="text-3xl lg:text-5xl font-extrabold text-foreground tracking-tight max-w-lg mb-16">
            Simple pricing, no surprises
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PLANS.map((plan) => (
              <a
                key={plan.name}
                href={plan.href}
                className={cn(
                  "block rounded-2xl bg-card border transition-all hover:shadow-lg flex flex-col",
                  plan.popular ? "border-2 border-primary relative" : "border-border"
                )}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge>Most popular</Badge>
                  </div>
                )}
                <div className="p-6 lg:p-8 flex flex-col flex-1">
                  <h3 className={cn("text-lg font-bold text-foreground mb-1", plan.popular && "text-primary")}>{plan.name}</h3>
                  <p className="text-sm text-muted-foreground mb-6">{plan.desc}</p>

                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="text-5xl font-extrabold text-foreground">{formatPrice(Number(plan.price), currency)}</span>
                    {plan.period && <span className="text-muted-foreground">{plan.period}</span>}
                  </div>

                  <Button className="w-full mb-8" variant={plan.popular ? "default" : "outline"} asChild>
                    <a href={plan.href}>{plan.cta}</a>
                  </Button>

                  <ul className="space-y-3">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check size={16} className="text-primary shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">{f}</span>
                      </li>
                    ))}
                    {plan.limitation && (
                      <li className="flex items-start gap-2 text-sm">
                        <X size={16} className="text-muted-foreground shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">{plan.limitation}</span>
                      </li>
                    )}
                  </ul>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQ.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />
      <div id="faq" className="scroll-mt-20">
        <MarketingFaq
          title="Frequently asked questions"
          subtitle="Everything you need to know about Bedly. Can't find the answer? Contact us."
          items={FAQ}
          dark
        />
      </div>

      {/* ─── FOUNDER NOTE ─── */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <FadeIn>
          <div className="max-w-2xl mx-auto text-center space-y-6">
            <img
              src="https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=120&q=80&auto=format&fit=crop&crop=face"
              alt="Giuseppe, founder of Bedly"
              className="w-16 h-16 rounded-full object-cover mx-auto"
            />
            <blockquote className="text-lg text-foreground leading-relaxed italic">
              &ldquo;I built Bedly because I saw too many small B&B owners paying 20% commissions to OTAs while struggling with software designed for big hotel chains. Your property is personal — your tools should be too.&rdquo;
            </blockquote>
            <div>
              <div className="font-semibold text-foreground">Giuseppe</div>
              <div className="text-sm text-muted-foreground">Founder, Bedly</div>
            </div>
          </div>
        </FadeIn>
      </section>

      {/* ─── FINAL CTA ─── */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="relative isolate overflow-hidden bg-foreground rounded-3xl px-8 py-16 lg:px-16 lg:py-24 text-center">
            {/* Gradient blob */}
            <svg
              viewBox="0 0 1024 1024"
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 -z-10 h-[64rem] w-[64rem] -translate-x-1/2 -translate-y-1/2 opacity-20"
              style={{ maskImage: "radial-gradient(closest-side, white, transparent)" }}
            >
              <circle r={512} cx={512} cy={512} fill="url(#cta-gradient)" fillOpacity="0.7" />
              <defs>
                <radialGradient id="cta-gradient">
                  <stop stopColor="hsl(349, 100%, 44%)" />
                  <stop offset={1} stopColor="hsl(349, 100%, 64%)" />
                </radialGradient>
              </defs>
            </svg>

            <h2 className="text-3xl lg:text-4xl font-extrabold text-background tracking-tight max-w-xl mx-auto">
              Your guests are waiting. Give them a better way to book.
            </h2>
            <p className="mt-4 text-base text-background/60 leading-relaxed max-w-md mx-auto">
              Set up your booking page in 15 minutes. Free forever for 1 room. No credit card required.
            </p>
            <div className="mt-8 flex items-center justify-center gap-4">
              <Button size="lg" asChild>
                <a href="/signup">Create your booking page</a>
              </Button>
              <Button size="lg" variant="ghost" asChild>
                <a href="#pricing" className="text-background hover:text-background">
                  See pricing <ArrowRight size={16} />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
