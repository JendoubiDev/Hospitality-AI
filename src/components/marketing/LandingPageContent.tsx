"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { MissionSection } from "@/components/marketing/MissionSection";
import { FeatureStats } from "@/components/ui/feature-stats";
import { FeatureSplit } from "@/components/ui/feature-split";
import { FeatureSteps } from "@/components/ui/feature-steps";
import { PhoneMockup } from "@/components/ui/device-mockup";
import {
  Check,
  X,
  Star,



  Share2,
  CreditCard,
  BedDouble,
} from "lucide-react";
import { useState } from "react";
import { getCurrency, formatPrice, type Currency } from "@/lib/geo-pricing";
import { mt, type MarketingLocale } from "@/lib/i18n/marketing-translations";
import { analytics } from "@/lib/analytics/events";

/* ─── DATA ─── */

const AVATARS = [
  "/images/avatar-1.jpg",
  "/images/avatar-2.jpg",
  "/images/avatar-3.jpg",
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
    monthlyPrice: 59,
    annualPrice: 47,
    descKey: "pro",
    featureKeys: ["rooms5", "unlimitedBookings", "unlimitedExtras", "fee0", "team2", "aiConcierge", "guestGuide", "customBranding", "fullAnalytics", "taskManagement", "icalSync"],
    limitationKey: null,
    ctaKey: "pro",
    href: "/signup?plan=pro",
    popular: true,
  },
  {
    name: "Business",
    monthlyPrice: 99,
    annualPrice: 79,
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
  const [currency] = useState<Currency>(() => getCurrency());
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "annual">("monthly");

  return (
    <main className="min-h-screen bg-background">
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
              { "@type": "Offer", price: "59", priceCurrency: "EUR", name: "Pro", description: "15 rooms, unlimited bookings, AI replies, custom branding, 0% fees", billingIncrement: "P1M" },
              { "@type": "Offer", price: "99", priceCurrency: "EUR", name: "Business", description: "50 rooms, multi-property, AI concierge, team management, priority support", billingIncrement: "P1M" },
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
            sameAs: [],
          }),
        }}
      />
      {/* JSON-LD: WebSite with SearchAction */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Bedly",
            url: "https://bedly.io",
            description: "Direct booking system for B&Bs and small hotels. AI-powered property management with booking widget, guest CRM, and concierge.",
            inLanguage: ["en", "it", "de", "fr"],
            potentialAction: {
              "@type": "SearchAction",
              target: "https://bedly.io/blog?q={search_term_string}",
              "query-input": "required name=search_term_string",
            },
          }),
        }}
      />

      <MarketingNav locale={locale} />

      {/* ─── HERO ─── */}
      <section className="relative">
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-12 lg:pt-32 lg:pb-20">
          <div className="max-w-2xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-extrabold text-foreground tracking-tight leading-[1.05]">
              {t.hero.title}
            </h1>
            <p className="mt-6 text-xl text-muted-foreground leading-relaxed max-w-lg">
              {t.hero.subtitle}
            </p>
            <div className="mt-10">
              <Button size="lg" asChild>
                <a href="/signup">{t.hero.cta}</a>
              </Button>
            </div>
          </div>
        </div>

        {/* Full-width hero image */}
        <div className="mx-auto max-w-6xl px-6">
          <div className="relative rounded-2xl overflow-hidden h-[300px] md:h-[440px] lg:h-[520px]">
            <Image
              src="/images/hero-property.jpg"
              alt="B&B host welcoming guests at a charming boutique property"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 1152px"
              priority
            />
          </div>
        </div>
      </section>

      {/* ─── STATS BAR ─── */}
      <FeatureStats
        items={[
          { value: "90s", label: t.stats.bookingTime },
          { value: "0%", label: t.stats.commissions },
          { value: "15min", label: t.stats.setupTime },
          { value: "4.9/5", label: t.stats.hostRating },
        ]}
        bg="default"
      />

      {/* ─── AI CO-HOST ─── */}
      <FeatureSplit
        badge={t.aiCoHost.eyebrow}
        title={t.aiCoHost.title}
        description={t.aiCoHost.intro}
        bullets={[
          `${t.aiCoHost.conciergeLabel} ${t.aiCoHost.conciergeDesc}`,
          `${t.aiCoHost.repliesLabel} ${t.aiCoHost.repliesDesc}`,
          `${t.aiCoHost.setupLabel} ${t.aiCoHost.setupDesc}`,
        ]}
        visual={
          <div className="relative w-full h-[400px] rounded-xl shadow-xl ring-1 ring-border overflow-hidden">
            <Image
              src="/images/host-managing.jpg"
              alt="Host smiling while managing their property effortlessly"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
              loading="lazy"
            />
          </div>
        }
        className="bg-muted/50"
      />

      {/* ─── HOW IT WORKS ─── */}
      <div id="how" className="scroll-mt-20">
        <FeatureSteps
          badge={t.howItWorks.eyebrow}
          title={t.howItWorks.title}
          steps={t.howItWorks.steps.map((step, i) => ({
            icon: [
              <BedDouble key="bed" size={24} className="text-primary" />,
              <Share2 key="share" size={24} className="text-primary" />,
              <CreditCard key="card" size={24} className="text-primary" />,
            ][i],
            title: step.title,
            desc: step.desc,
          }))}
        />
      </div>

      {/* ─── MOBILE APP ─── */}
      <FeatureSplit
        badge={t.mobile.title}
        title={t.mobile.subtitle}
        description=""
        visual={
          <PhoneMockup>
            <div className="bg-background h-full">
              <Image
                src="/app-screenshot-mobile.png"
                alt="Bedly mobile dashboard showing bookings, check-ins, and occupancy for a B&B"
                width={320}
                height={600}
                className="w-full object-cover object-top"
                loading="lazy"
              />
            </div>
          </PhoneMockup>
        }
        reversed
      >
        <Button size="lg" asChild>
          <a href="/signup">{t.mobile.cta}</a>
        </Button>
      </FeatureSplit>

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
        image="/images/mission-property.jpg"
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
              <Card key={te.name}>
                <CardContent className="p-6 space-y-4">
                  <div className="flex gap-0.5" aria-label="5 out of 5 stars" role="img">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} size={16} className="text-primary fill-primary" />
                    ))}
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">&ldquo;{te.text}&rdquo;</p>
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full overflow-hidden shrink-0">
                      <Image src={AVATARS[i] || AVATARS[0]} alt={te.name} width={40} height={40} className="h-full w-full object-cover" loading="lazy" />
                    </div>
                    <div>
                      <div className="font-semibold text-foreground">{te.name}</div>
                      <div className="text-sm text-muted-foreground">{te.role}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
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
              className="inline-flex items-center rounded-full border border-border bg-muted p-1.5"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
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
                <div className="p-6 flex flex-col flex-1">
                  <h3 className={cn("text-base font-bold text-foreground mb-1", plan.popular && "text-primary")}>{plan.name}</h3>
                  <p className="text-sm text-muted-foreground mb-5 flex-1">{t.pricing[plan.descKey]}</p>

                  <div className="flex items-baseline gap-1 mb-1">
                    <span className="text-4xl font-extrabold text-foreground">{formatPrice(price, currency)}</span>
                    {plan.monthlyPrice > 0 && <span className="text-sm text-muted-foreground">{t.common.perMonth}</span>}
                  </div>
                  {billingPeriod === "annual" && plan.monthlyPrice > 0 && (
                    <p className="text-xs text-muted-foreground mb-4">
                      {formatPrice(plan.annualPrice * 12, currency)}{t.common.perYear}
                    </p>
                  )}
                  {(billingPeriod === "monthly" || plan.monthlyPrice === 0) && <div className="mb-4" />}

                  <Button className="w-full" variant={plan.popular ? "default" : "outline"} asChild>
                    <a href={href}>{t.pricing.cta[plan.ctaKey]}</a>
                  </Button>
                </div>
              </a>
              );
            })}

            {/* Enterprise */}
            <div className="rounded-2xl bg-card border border-border flex flex-col">
              <div className="p-6 flex flex-col flex-1">
                <h3 className="text-base font-bold text-foreground mb-1">Enterprise</h3>
                <p className="text-sm text-muted-foreground mb-5 flex-1">{t.pricing.enterpriseDesc || "For luxury hotels and chains"}</p>

                <div className="flex items-baseline gap-1 mb-1">
                  <span className="text-4xl font-extrabold text-foreground">Custom</span>
                </div>
                <div className="mb-4" />

                <Button className="w-full" variant="outline" asChild>
                  <a href="/partners">{t.pricing.cta.contact || "Contact us"}</a>
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-8 text-center">
            <a href="/pricing" className="text-sm font-medium text-primary hover:underline">
              {t.pricing.compareLink || "See full feature comparison →"}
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
      <CTASection
        title={t.cta.title}
        subtitle={t.cta.subtitle}
        cta={{ label: t.cta.button, href: "/signup" }}
      />

      <div id="faq" className="scroll-mt-20">
        <MarketingFaq
          title={t.faq.title}
          subtitle={t.faq.subtitle}
          items={t.faqContent.items}
          dark
        />
      </div>

      <MarketingFooter locale={locale} />
    </main>
  );
}
