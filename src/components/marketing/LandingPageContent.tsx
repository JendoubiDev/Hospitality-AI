"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { FadeIn } from "@/components/marketing/FadeIn";
import { CTASection } from "@/components/marketing/CTASection";
import { MissionSection } from "@/components/marketing/MissionSection";
import {
  ArrowRight,
  Check,
  X,
  Star,
  Bot,
  MessageCircle,
  Sparkles,
  Share2,
  CreditCard,
  BedDouble,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { getCurrency, formatPrice, type Currency } from "@/lib/geo-pricing";
import { mt, type MarketingLocale } from "@/lib/i18n/marketing-translations";
import { analytics } from "@/lib/analytics/events";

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

const AVATARS = [
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&q=80&auto=format&fit=crop&crop=face",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&q=80&auto=format&fit=crop&crop=face",
  "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&q=80&auto=format&fit=crop&crop=face",
];

type PricingFeatureKey = keyof typeof mt.en.pricingFeatures;

const PLANS_DATA: Array<{
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  descKey: "free" | "pro" | "business";
  featureKeys: PricingFeatureKey[];
  limitationKey: PricingFeatureKey | null;
  ctaKey: "free" | "pro" | "business";
  href: string;
  popular: boolean;
}> = [
  {
    name: "Free",
    monthlyPrice: 0,
    annualPrice: 0,
    descKey: "free",
    featureKeys: ["rooms1", "bookings10", "extras2", "bookingWidget", "dashboardCalendar", "guestCrm", "emailConfirmations"],
    limitationKey: "fee5",
    ctaKey: "free",
    href: "/signup",
    popular: false,
  },
  {
    name: "Pro",
    monthlyPrice: 29,
    annualPrice: 23,
    descKey: "pro",
    featureKeys: ["rooms5", "unlimitedBookings", "unlimitedExtras", "fee0", "team2", "aiConcierge", "guestGuide", "customBranding", "fullAnalytics", "taskManagement", "icalSync"],
    limitationKey: null,
    ctaKey: "pro",
    href: "/signup?plan=pro",
    popular: true,
  },
  {
    name: "Business",
    monthlyPrice: 59,
    annualPrice: 47,
    descKey: "business",
    featureKeys: ["rooms10", "team5", "multiProperty", "whiteLabel", "prioritySupport", "everythingInPro"],
    limitationKey: null,
    ctaKey: "business",
    href: "/signup?plan=business",
    popular: false,
  },
];

/* ─── COMPONENT ─── */

export function LandingPageContent({ locale }: { locale: MarketingLocale }) {
  const t = mt[locale];
  const [currency, setCurrency] = useState<Currency>(() => getCurrency());
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "annual">("monthly");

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

      <MarketingNav locale={locale} />

      {/* ─── HERO ─── */}
      <section className="relative">
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-12 lg:pt-32 lg:pb-20">
          <FadeIn className="max-w-2xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-extrabold text-foreground tracking-tight leading-[1.05]">
              {t.hero.title}
            </h1>
            <p className="mt-6 text-xl text-muted-foreground leading-relaxed max-w-lg">
              {t.hero.subtitle}
            </p>
            <div className="mt-10 flex flex-col sm:flex-row gap-4">
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <a href="/signup">{t.hero.cta}</a>
              </Button>
              <Button variant="ghost" size="lg" className="w-full sm:w-auto" asChild>
                <a href="/book/00000000-0000-0000-0000-000000000001" target="_blank" rel="noopener noreferrer">
                  {t.hero.demo} <ArrowRight size={16} />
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
            { num: 90, suffix: "s", label: t.stats.bookingTime },
            { num: 0, suffix: "%", label: t.stats.commissions },
            { num: 15, suffix: "min", label: t.stats.setupTime },
            { num: 4.9, suffix: "/5", label: t.stats.hostRating, decimal: true },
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

      {/* ─── AI CO-HOST ─── */}
      <section className="overflow-hidden bg-muted/50 py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-x-8 gap-y-16 lg:grid-cols-2 lg:gap-y-20">
            <div className="lg:pt-4 lg:pr-8">
              <div className="lg:max-w-lg">
                <p className="text-sm font-semibold text-primary mb-3">{t.aiCoHost.eyebrow}</p>
                <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
                  {t.aiCoHost.title}
                </h2>
                <p className="mt-6 text-base text-muted-foreground leading-relaxed">
                  {t.aiCoHost.intro}
                </p>

                <div className="mt-10 space-y-6">
                  <div className="relative pl-9">
                    <Bot size={18} className="absolute top-1 left-0 text-primary" aria-hidden="true" />
                    <span className="font-semibold text-foreground">{t.aiCoHost.conciergeLabel}</span>{" "}
                    <span className="text-muted-foreground">{t.aiCoHost.conciergeDesc}</span>
                  </div>
                  <div className="relative pl-9">
                    <MessageCircle size={18} className="absolute top-1 left-0 text-primary" aria-hidden="true" />
                    <span className="font-semibold text-foreground">{t.aiCoHost.repliesLabel}</span>{" "}
                    <span className="text-muted-foreground">{t.aiCoHost.repliesDesc}</span>
                  </div>
                  <div className="relative pl-9">
                    <Sparkles size={18} className="absolute top-1 left-0 text-primary" aria-hidden="true" />
                    <span className="font-semibold text-foreground">{t.aiCoHost.setupLabel}</span>{" "}
                    <span className="text-muted-foreground">{t.aiCoHost.setupDesc}</span>
                  </div>
                </div>
              </div>
            </div>

            <img
              src="https://images.unsplash.com/photo-1573497620053-ea5300f94f21?w=900&q=80&auto=format&fit=crop"
              alt="Host smiling while managing their property effortlessly"
              className="w-full max-w-none rounded-xl shadow-xl ring-1 ring-border object-cover h-[500px]"
            />
          </div>
        </div>
      </section>

      {/* ─── HOW IT WORKS ─── */}
      <section id="how" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{t.howItWorks.eyebrow}</p>
          <h2 className="text-3xl lg:text-5xl font-extrabold text-foreground tracking-tight max-w-lg mb-16">
            {t.howItWorks.title}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {[BedDouble, Share2, CreditCard].map((Icon, i) => (
              <FadeIn key={t.howItWorks.steps[i].title} delay={i * 150}>
                <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <Icon size={24} className="text-primary" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-2">{t.howItWorks.steps[i].title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{t.howItWorks.steps[i].desc}</p>
              </FadeIn>
            ))}
          </div>

          <FadeIn delay={500}>
            <div className="mt-12 text-center">
              <Button variant="outline" size="lg" className="w-full sm:w-auto" asChild>
                <a href="/features/booking-widget">
                  {t.common.tryBookingWidget} <ArrowRight size={16} />
                </a>
              </Button>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ─── MOBILE APP ─── */}
      <section className="overflow-hidden">
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-0 lg:pt-28">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-end">
            {/* Text — vertically centered */}
            <FadeIn className="pb-16 lg:pb-28">
              <h2 className="text-4xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
                {t.mobile.title}
              </h2>
              <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-md">
                {t.mobile.subtitle}
              </p>
              <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full">
                <Button size="lg" className="w-full sm:w-auto" asChild>
                  <a href="/signup">{t.mobile.cta}</a>
                </Button>
                <Button variant="outline" size="lg" className="w-full sm:w-auto" asChild>
                  <a href="/api/demo/create">
                    <Sparkles size={16} />
                    {t.mobile.demo}
                  </a>
                </Button>
              </div>
            </FadeIn>

            {/* iPhone — frame, cropped at bottom */}
            <div className="flex justify-center lg:justify-end">
              <div className="relative w-[260px] sm:w-[300px] lg:w-[320px] rounded-t-[2.8rem] border-[7px] border-b-0 border-foreground bg-foreground shadow-2xl">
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

      {/* ─── OUR MISSION ─── */}
      <MissionSection
        eyebrow={t.whatIs.title}
        title={t.whatIs.p1}
        paragraphs={[
          t.whatIs.p2,
          t.whatIs.p3,
        ]}
        quote={{
          text: t.founder.quote,
          name: t.founder.name,
          role: t.founder.role,
        }}
        image="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900&q=80&auto=format&fit=crop"
        background="muted"
      />

      {/* ─── TESTIMONIALS ─── */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">{t.testimonials.eyebrow}</p>
          <h2 className="text-3xl lg:text-5xl font-extrabold text-foreground tracking-tight max-w-lg mb-16">
            {t.testimonials.title}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {t.testimonialsContent.items.map((te, i) => (
              <FadeIn key={te.name} delay={i * 150}>
              <Card>
                <CardContent className="p-6 space-y-4">
                  <div className="flex gap-0.5" aria-label="5 out of 5 stars" role="img">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={16} className="text-primary fill-primary" />
                    ))}
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">&ldquo;{te.text}&rdquo;</p>
                  <div className="flex items-center gap-3">
                    <img src={AVATARS[i] || AVATARS[0]} alt={te.name} className="w-10 h-10 rounded-full object-cover" />
                    <div>
                      <div className="font-semibold text-foreground">{te.name}</div>
                      <div className="text-sm text-muted-foreground">{te.role}</div>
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
          <p className="text-sm font-semibold text-primary mb-3">{t.pricing.eyebrow}</p>
          <h2 className="text-3xl lg:text-5xl font-extrabold text-foreground tracking-tight max-w-lg mb-8">
            {t.pricing.title}
          </h2>

          {/* Billing period toggle */}
          <div className="flex items-center justify-center mb-16">
            <ToggleGroup
              type="single"
              value={billingPeriod}
              onValueChange={(v) => { if (v) { setBillingPeriod(v as "monthly" | "annual"); analytics.pricingToggle(v as "monthly" | "annual"); } }}
              className="inline-flex items-center rounded-full border border-border bg-muted/50 p-1.5"
            >
              <ToggleGroupItem
                value="monthly"
                className={cn(
                  "px-6 py-2.5 rounded-full text-base font-semibold transition-all data-[state=off]:bg-transparent data-[state=off]:text-muted-foreground hover:bg-transparent hover:text-foreground",
                  "data-[state=on]:bg-foreground data-[state=on]:text-background data-[state=on]:shadow-sm"
                )}
              >
                {t.common.monthly}
              </ToggleGroupItem>
              <ToggleGroupItem
                value="annual"
                className={cn(
                  "px-6 py-2.5 rounded-full text-base font-semibold transition-all flex items-center gap-2 data-[state=off]:bg-transparent data-[state=off]:text-muted-foreground hover:bg-transparent hover:text-foreground",
                  "data-[state=on]:bg-primary/15 data-[state=on]:text-primary data-[state=on]:shadow-sm"
                )}
              >
                {t.common.annual}
                <span className="text-sm font-bold text-primary">{t.common.savePercent}</span>
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PLANS_DATA.map((plan) => {
              const price = billingPeriod === "annual" ? plan.annualPrice : plan.monthlyPrice;
              const billingParam = billingPeriod === "annual" && plan.monthlyPrice > 0 ? "&billing=annual" : "";
              const href = `${plan.href}${billingParam}`;

              return (
              <a
                key={plan.name}
                href={href}
                className={cn(
                  "block rounded-2xl bg-card border transition-all hover:shadow-lg flex flex-col",
                  plan.popular ? "border-2 border-primary relative" : "border-border"
                )}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge>{t.common.mostPopular}</Badge>
                  </div>
                )}
                <div className="p-6 lg:p-8 flex flex-col flex-1">
                  <h3 className={cn("text-lg font-bold text-foreground mb-1", plan.popular && "text-primary")}>{plan.name}</h3>
                  <p className="text-sm text-muted-foreground mb-6">{t.pricing[plan.descKey]}</p>

                  <div className="flex items-baseline gap-1 mb-1">
                    <span className="text-5xl font-extrabold text-foreground">{formatPrice(price, currency)}</span>
                    {plan.monthlyPrice > 0 && <span className="text-muted-foreground">{t.common.perMonth}</span>}
                  </div>
                  {billingPeriod === "annual" && plan.monthlyPrice > 0 && (
                    <p className="text-xs text-muted-foreground mb-5">
                      {formatPrice(plan.annualPrice * 12, currency)}{t.common.perYear}
                    </p>
                  )}
                  {(billingPeriod === "monthly" || plan.monthlyPrice === 0) && <div className="mb-5" />}

                  <Button className="w-full mb-8" variant={plan.popular ? "default" : "outline"} asChild>
                    <a href={href}>{t.pricing.cta[plan.ctaKey]}</a>
                  </Button>

                  <ul className="space-y-3">
                    {plan.featureKeys.map((key) => (
                      <li key={key} className="flex items-start gap-2 text-sm">
                        <Check size={16} className="text-primary shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">{t.pricingFeatures[key]}</span>
                      </li>
                    ))}
                    {plan.limitationKey && (
                      <li className="flex items-start gap-2 text-sm">
                        <X size={16} className="text-muted-foreground shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">{t.pricingFeatures[plan.limitationKey]}</span>
                      </li>
                    )}
                  </ul>
                </div>
              </a>
              );
            })}
          </div>

          <div className="mt-10 text-center">
            <a href="/pricing" className="text-sm font-medium text-primary hover:underline">
              See full feature comparison →
            </a>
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
            mainEntity: t.faqContent.items.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />
      <div id="faq" className="scroll-mt-20">
        <MarketingFaq
          title={t.faq.title}
          subtitle={t.faq.subtitle}
          items={t.faqContent.items}
          dark
        />
      </div>

      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.button, href: "/signup" }}
      />

      <MarketingFooter locale={locale} />
    </div>
  );
}
