"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Zap,
  Shield,
  Smartphone,
  Clock,
  CreditCard,
  Globe,
  MessageCircle,
  BarChart3,
  Star,
  ArrowRight,
  Check,
  X,
  BedDouble,
  CalendarCheck,
  Users,
  TrendingUp,
  ChevronDown,
  Palette,
  Bot,
  Lock,
} from "lucide-react";
import { useState } from "react";

/* ─── DATA ─── */

const STATS = [
  { value: "90s", label: "Average booking time" },
  { value: "0%", label: "Booking commissions" },
  { value: "15min", label: "Setup to first booking" },
  { value: "4", label: "Languages supported" },
];

const FEATURES = [
  {
    icon: Zap,
    title: "Live in 15 minutes",
    desc: "Guided setup with AI-generated descriptions. Your property is bookable the same day — no technical skills needed.",
  },
  {
    icon: CreditCard,
    title: "Zero booking commissions",
    desc: "No hidden fees, no percentage on bookings. Flat monthly pricing. You keep 100% of your revenue.",
  },
  {
    icon: Smartphone,
    title: "Mobile-first dashboard",
    desc: "Manage bookings, rooms, guests, and tasks from your phone. Every action in 2 taps or less.",
  },
  {
    icon: Bot,
    title: "AI-powered messaging",
    desc: "Smart reply suggestions, auto-translation in 4 languages, AI concierge for your guests.",
  },
  {
    icon: Palette,
    title: "Custom branding",
    desc: "Your logo, your colors, your brand. White-label booking page that looks like your own website.",
  },
  {
    icon: BarChart3,
    title: "Real-time analytics",
    desc: "Revenue, occupancy, ADR, channel performance. Know exactly how your property is performing.",
  },
  {
    icon: Shield,
    title: "Secure payments",
    desc: "Stripe-powered checkout with Apple Pay, Google Pay, and cards. PCI compliant. Instant payouts.",
  },
  {
    icon: CalendarCheck,
    title: "Smart calendar",
    desc: "Week and month views, drag to extend stays, click to book. Real-time availability across all channels.",
  },
];

const PROBLEMS = [
  { problem: "Paying 15-20% to Booking.com", solution: "0% commissions, direct bookings only" },
  { problem: "Setup takes 2-3 months", solution: "Live in 15 minutes with AI setup" },
  { problem: "Clunky desktop-only dashboards", solution: "Mobile-first, every action in 2 taps" },
  { problem: "No AI, manual everything", solution: "AI replies, translations, concierge" },
  { problem: "Hidden fees on every feature", solution: "Flat pricing, everything included" },
];

const PLANS = [
  {
    name: "Free",
    price: "0",
    period: "",
    desc: "Perfect to get started",
    features: [
      "1 room",
      "10 bookings/month",
      "2 extras",
      "Booking widget",
      "Dashboard + calendar",
      "Guest CRM",
      "Email confirmations",
    ],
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
    features: [
      "Up to 5 rooms",
      "Unlimited bookings",
      "Unlimited extras",
      "0% fee on payments",
      "2 team members",
      "AI concierge + reply suggestions",
      "Digital guest guide",
      "Custom branding",
      "Full analytics + CSV export",
      "Task management",
    ],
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
    features: [
      "Up to 10 rooms",
      "5 team members",
      "Multi-property support",
      "White-label (no Bedly branding)",
      "Priority support",
      "Everything in Pro",
    ],
    limitation: null,
    cta: "Start 14-day free trial",
    href: "/signup?plan=business",
    popular: false,
  },
];

const TESTIMONIALS = [
  {
    name: "Marco B.",
    role: "Owner, Villa Toscana",
    text: "I was paying €200/month in Booking.com commissions. With Bedly I keep everything and my guests love the 90-second booking.",
    rating: 5,
  },
  {
    name: "Anna K.",
    role: "Manager, Pension Alpenblick",
    text: "Setup took me 12 minutes. My Lodgify setup took two months and I still wasn't happy with it.",
    rating: 5,
  },
  {
    name: "Sophie D.",
    role: "Host, Maison Lavande",
    text: "The AI auto-translation is a game changer. I host German, Italian and French guests — Bedly handles it all.",
    rating: 5,
  },
];

const FAQ = [
  {
    q: "How long does it take to set up Bedly?",
    a: "Most property managers are live in under 15 minutes. Our AI-powered setup wizard guides you through adding your property, rooms, and extras. You can also set up via our AI chat assistant.",
  },
  {
    q: "Do I need technical skills?",
    a: "No. Bedly is designed for hospitality people, not developers. You get a shareable booking link and an optional embed code for your website. No coding required.",
  },
  {
    q: "How does Bedly compare to Lodgify?",
    a: "Bedly is built specifically for small B&Bs (1-10 rooms). We're faster to set up (15 min vs 2-3 months), mobile-first, include AI features, and charge zero booking commissions. Lodgify has broader OTA channel sync which we're adding soon.",
  },
  {
    q: "What payment methods do guests use?",
    a: "Guests can pay with credit/debit cards, Apple Pay, and Google Pay — all powered by Stripe. You receive payouts directly to your bank account.",
  },
  {
    q: "Is there a free plan?",
    a: "Yes. The Free plan includes 1 room, 10 bookings per month, a booking widget, dashboard, calendar, and guest CRM. It has a 5% fee on payments. Upgrade to Pro for 0% fees and unlimited bookings.",
  },
  {
    q: "Can I use Bedly alongside Booking.com or Airbnb?",
    a: "Yes. Many hosts use Bedly for direct bookings while keeping their OTA listings. Over time, as you build direct traffic, you can reduce your OTA dependency and save on commissions.",
  },
  {
    q: "What languages does Bedly support?",
    a: "The dashboard supports English, Italian, German, and French. The AI concierge can communicate with guests in any language automatically.",
  },
  {
    q: "Is my data secure?",
    a: "Yes. Bedly uses Supabase (PostgreSQL) with row-level security, Stripe for PCI-compliant payments, and all data is encrypted in transit and at rest. We comply with GDPR and the Swiss nFADP.",
  },
];

/* ─── COMPONENT ─── */

export default function BedlyLanding() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div className="min-h-screen bg-background">
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Bedly",
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            description: "Direct booking system for B&Bs and small hotels. AI-powered dashboard, booking widget, and guest management.",
            offers: [
              { "@type": "Offer", price: "0", priceCurrency: "EUR", name: "Free" },
              { "@type": "Offer", price: "29", priceCurrency: "EUR", name: "Pro", billingIncrement: "P1M" },
              { "@type": "Offer", price: "59", priceCurrency: "EUR", name: "Business", billingIncrement: "P1M" },
            ],
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: "4.9",
              reviewCount: "47",
            },
          }),
        }}
      />

      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-6xl px-6 flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <span className="font-bold text-inherit">B</span>
            <span className="text-xl font-bold text-foreground tracking-tight">Bedly</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-foreground transition-colors">FAQ</a>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <a href="/manager/login">Sign In</a>
            </Button>
            <Button size="sm" asChild>
              <a href="/signup">Start free</a>
            </Button>
          </div>
        </div>
      </nav>

      {/* ─── HERO ─── */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-6 pt-16 pb-16 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left — text */}
            <div className="space-y-8">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
                Stop paying commissions.
                <br />
                <span className="text-primary">Book direct.</span>
              </h1>

              <p className="text-lg text-muted-foreground leading-relaxed max-w-lg">
                Bedly gives your B&B a beautiful booking page, smart dashboard, and AI concierge.
                Setup in 15 minutes — no technical skills needed. Free plan available.
              </p>

              <div className="flex items-center gap-4">
                <Button size="lg" asChild>
                  <a href="/signup">Get started</a>
                </Button>
                <Button variant="ghost" size="lg" asChild>
                  <a href="/book/00000000-0000-0000-0000-000000000001" target="_blank">
                    Live demo <ArrowRight size={16} />
                  </a>
                </Button>
              </div>
            </div>

            {/* Right — staggered image grid */}
            <div className="relative hidden lg:block h-[540px]">
              {/* Fade overlay on left edge */}
              <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-background to-transparent z-10" />
              {/* Fade overlay on top */}
              <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-background to-transparent z-10" />

              {/* Image columns */}
              <div className="absolute inset-0 flex gap-4">
                {/* Column 1 */}
                <div className="flex-1 flex flex-col gap-4 pt-24">
                  <div className="rounded-2xl overflow-hidden h-56 bg-muted">
                    <img
                      src="https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&q=80&auto=format&fit=crop"
                      alt="Boutique hotel room"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="rounded-2xl overflow-hidden h-48 bg-muted">
                    <img
                      src="https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=400&q=80&auto=format&fit=crop"
                      alt="Hotel reception"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                {/* Column 2 */}
                <div className="flex-1 flex flex-col gap-4 pt-8">
                  <div className="rounded-2xl overflow-hidden h-64 bg-muted">
                    <img
                      src="https://images.unsplash.com/photo-1590490360182-c33d57733427?w=400&q=80&auto=format&fit=crop"
                      alt="Cozy B&B bedroom"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="rounded-2xl overflow-hidden h-52 bg-muted">
                    <img
                      src="https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=400&q=80&auto=format&fit=crop"
                      alt="Pool area"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                {/* Column 3 — partially visible */}
                <div className="w-28 flex flex-col gap-4 pt-16">
                  <div className="rounded-2xl overflow-hidden h-44 bg-muted">
                    <img
                      src="https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=400&q=80&auto=format&fit=crop"
                      alt="Breakfast setup"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="rounded-2xl overflow-hidden h-44 bg-muted">
                    <img
                      src="https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=400&q=80&auto=format&fit=crop"
                      alt="Garden view"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ─── SOCIAL PROOF ─── */}
      <section className="border-y border-border bg-muted/30">
        <div className="mx-auto max-w-6xl px-6 py-6">
          <div className="flex flex-wrap items-center justify-center gap-8 text-muted-foreground">
            <div className="flex items-center gap-2">
              <Users size={18} />
              <span className="text-sm font-medium">Trusted by 200+ properties</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe size={18} />
              <span className="text-sm font-medium">Italy, Switzerland, Germany, France</span>
            </div>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} size={14} className="text-yellow-500 fill-yellow-500" />
              ))}
              <span className="text-sm font-medium ml-1">4.9/5 from hosts</span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── MISSION + STATS ─── */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20">
          {/* Left — mission text */}
          <div>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-6">
              Built for small hospitality businesses
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed mb-6">
              We believe small B&Bs and boutique hotels deserve the same powerful tools as big hotel chains — without the complexity or the cost. Bedly was built from day one for properties with 1-10 rooms.
            </p>
            <p className="text-base text-muted-foreground leading-relaxed">
              No more losing 15-20% of your revenue to OTA commissions. No more spending months setting up clunky software. With Bedly, you&apos;re live in 15 minutes and every booking goes directly to you.
            </p>
          </div>

          {/* Right — big stats */}
          <div className="flex flex-col justify-center space-y-10">
            {[
              { value: "90 seconds", label: "Average booking time for guests" },
              { value: "€0", label: "Commissions on every booking" },
              { value: "15 minutes", label: "From signup to first booking" },
            ].map((stat) => (
              <div key={stat.label}>
                <div className="text-4xl lg:text-5xl font-extrabold text-foreground tracking-tight">{stat.value}</div>
                <div className="text-sm text-muted-foreground mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* ─── PROBLEM / SOLUTION ─── */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <div className="text-center mb-12">
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
              Why hosts switch to Bedly
            </h2>
          </div>

          <div className="max-w-3xl mx-auto">
            {/* Column headers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="text-center md:text-left">
                <span className="text-sm font-semibold text-destructive uppercase tracking-wider">Before</span>
              </div>
              <div className="text-center md:text-left">
                <span className="text-sm font-semibold text-primary uppercase tracking-wider">With Bedly</span>
              </div>
            </div>

            {/* Rows */}
            <div className="space-y-4">
              {PROBLEMS.map((p, i) => (
                <div key={i} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-background border border-border p-4 flex items-start gap-3">
                    <X size={18} className="text-destructive shrink-0 mt-0.5" />
                    <span className="text-sm text-muted-foreground">{p.problem}</span>
                  </div>
                  <div className="rounded-xl bg-foreground text-background p-4 flex items-start gap-3">
                    <Check size={18} className="text-primary shrink-0 mt-0.5" />
                    <span className="text-sm font-medium">{p.solution}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── COMPARISON TABLE ─── */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="text-center mb-12">
          <p className="text-sm font-semibold text-primary mb-3">Compare</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            Bedly vs Lodgify
          </h2>
          <p className="text-muted-foreground mt-3 text-lg max-w-xl mx-auto">
            Public data from lodgify.com. Last verified April 2026.
          </p>
        </div>

        <div className="max-w-3xl mx-auto">
          <div className="grid grid-cols-3 gap-0 text-sm">
            {/* Header */}
            <div className="p-4 font-semibold text-muted-foreground">Feature</div>
            <div className="p-4 font-bold text-foreground text-center bg-primary/5 rounded-t-xl">Bedly</div>
            <div className="p-4 font-bold text-muted-foreground text-center">Lodgify</div>

            {/* Rows */}
            {[
              { feature: "Starting price", bedly: "Free (€0)", lodgify: "€12/mo", win: "bedly" },
              { feature: "Free tier", bedly: "Yes", lodgify: "No (7-day trial)", win: "bedly" },
              { feature: "Booking commissions", bedly: "0% (Pro+)", lodgify: "0%", win: "tie" },
              { feature: "Setup time", bedly: "15 minutes", lodgify: "Onboarding session required", win: "bedly" },
              { feature: "AI features", bedly: "Concierge, replies, translations", lodgify: "None", win: "bedly" },
              { feature: "Mobile dashboard", bedly: "Mobile-first", lodgify: "Mobile app available", win: "bedly" },
              { feature: "Guest account required", bedly: "No", lodgify: "No", win: "tie" },
              { feature: "Website builder", bedly: "Booking page", lodgify: "Full website builder", win: "lodgify" },
              { feature: "OTA channel sync", bedly: "Coming soon", lodgify: "Yes", win: "lodgify" },
              { feature: "Guest guide", bedly: "Included", lodgify: "Not included", win: "bedly" },
              { feature: "Custom branding", bedly: "Pro plan", lodgify: "All plans", win: "lodgify" },
              { feature: "Languages", bedly: "4 + AI auto-translate", lodgify: "Multiple", win: "tie" },
            ].map((row, i) => (
              <div key={row.feature} className="contents">
                <div className={cn("p-4 text-muted-foreground border-t border-border", i % 2 === 0 && "bg-muted/30")}>{row.feature}</div>
                <div className={cn("p-4 text-center font-medium border-t border-border bg-primary/5", row.win === "bedly" && "text-foreground")}>
                  {row.win === "bedly" && <Check size={14} className="text-primary inline mr-1.5 -mt-0.5" />}
                  {row.bedly}
                </div>
                <div className={cn("p-4 text-center border-t border-border text-muted-foreground", i % 2 === 0 && "bg-muted/30", row.win === "lodgify" && "text-foreground font-medium")}>
                  {row.win === "lodgify" && <Check size={14} className="text-green-600 inline mr-1.5 -mt-0.5" />}
                  {row.lodgify}
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground mt-4 text-center">
            Data sourced from lodgify.com public pricing page. Prices shown are monthly billing.
          </p>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-16 lg:py-24 scroll-mt-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          {/* Left — text with 3 key features */}
          <div>
            <p className="text-sm font-semibold text-primary mb-3">Mobile-first platform</p>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-4">
              Manage your B&B from anywhere
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed mb-10">
              Everything you need in one app. Designed for your phone first, powerful on desktop too.
            </p>

            <div className="space-y-8">
              {FEATURES.slice(0, 3).map((f) => (
                <div key={f.title} className="flex gap-4">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <f.icon size={20} className="text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">{f.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right — iPhone mockup with real screenshot */}
          <div className="flex justify-center">
            <div className="relative w-[280px] rounded-[3rem] border-[8px] border-foreground bg-foreground shadow-2xl overflow-hidden">
              {/* Dynamic Island */}
              <div className="absolute top-2 left-1/2 -translate-x-1/2 w-[90px] h-[24px] bg-foreground rounded-full z-10" />
              {/* Screen — real app screenshot */}
              <div className="w-full rounded-[2.2rem] overflow-hidden">
                <img
                  src="/app-screenshot-mobile.png"
                  alt="Bedly mobile dashboard"
                  className="w-full object-cover object-top"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Second row — 4 feature cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-16 lg:mt-24">
          {FEATURES.slice(3, 7).map((f) => (
            <Card key={f.title}>
              <CardContent className="p-5 space-y-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <f.icon size={20} className="text-primary" />
                </div>
                <h3 className="font-semibold text-foreground">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>


      {/* ─── HOW IT WORKS ─── */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="text-center mb-16">
          <p className="text-sm font-semibold text-primary mb-3">How it works</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            Go live in 15 minutes
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 max-w-4xl mx-auto">
          {[
            { step: "1", icon: Users, title: "Create account", desc: "Email + password. No credit card needed." },
            { step: "2", icon: BedDouble, title: "Add your rooms", desc: "Photos, prices, amenities. AI writes descriptions for you." },
            { step: "3", icon: Globe, title: "Share your link", desc: "One beautiful booking page. Share on Instagram, WhatsApp, anywhere." },
            { step: "4", icon: CreditCard, title: "Get paid directly", desc: "Guests book and pay via Stripe. Money goes to your bank." },
          ].map((s) => (
            <div key={s.step} className="text-center space-y-3">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold">
                {s.step}
              </div>
              <h3 className="font-bold text-foreground">{s.title}</h3>
              <p className="text-sm text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
        </div>
      </section>

      {/* ─── TESTIMONIALS ─── */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="text-center mb-16">
          <p className="text-sm font-semibold text-primary mb-3">Testimonials</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            Loved by hosts across Europe
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t) => (
            <Card key={t.name}>
              <CardContent className="p-6 space-y-4">
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} size={16} className={i <= t.rating ? "text-yellow-500 fill-yellow-500" : "text-border"} />
                  ))}
                </div>
                <p className="text-sm text-foreground leading-relaxed">&ldquo;{t.text}&rdquo;</p>
                <div>
                  <div className="font-semibold text-foreground">{t.name}</div>
                  <div className="text-sm text-muted-foreground">{t.role}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>


      {/* ─── PRICING ─── */}
      <section id="pricing" className="bg-foreground text-background scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold text-primary mb-3">Pricing</p>
            <h2 className="text-3xl lg:text-4xl font-extrabold tracking-tight">
              Pricing that grows with you
            </h2>
            <p className="mt-3 text-lg text-background/60 max-w-xl mx-auto">
              Choose an affordable plan. No booking fees, no commissions, no surprises.
            </p>
          </div>

          {/* Toggle */}
          <div className="flex items-center justify-center gap-1 mb-12">
            <div className="inline-flex items-center rounded-full bg-background/10 p-1">
              <button className="rounded-full px-4 py-1.5 text-sm font-medium bg-primary text-primary-foreground">Monthly</button>
              <button className="rounded-full px-4 py-1.5 text-sm font-medium text-background/60 hover:text-background transition-colors">Annually</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PLANS.map((plan) => (
              <a
                key={plan.name}
                href={plan.href}
                className={cn(
                  "block rounded-2xl transition-all hover:scale-[1.02] flex flex-col",
                  plan.popular
                    ? "bg-background/15 ring-2 ring-primary"
                    : "bg-background/5 ring-1 ring-background/10 hover:ring-background/20"
                )}
              >
                <div className="p-6 lg:p-8 flex flex-col flex-1">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className={cn("text-lg font-bold", plan.popular && "text-primary")}>
                      {plan.name}
                    </h3>
                    {plan.popular && <Badge>Most popular</Badge>}
                  </div>

                  <p className="text-sm text-background/60 mb-6">{plan.desc}</p>

                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="text-5xl font-extrabold">&euro;{plan.price}</span>
                    {plan.period && <span className="text-background/60">{plan.period}</span>}
                  </div>

                  <Button
                    className="w-full mb-8"
                    variant={plan.popular ? "default" : "secondary"}
                    tabIndex={-1}
                    asChild
                  >
                    <span>{plan.cta}</span>
                  </Button>

                  <ul className="space-y-3 mt-auto">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check size={16} className="text-primary shrink-0 mt-0.5" />
                        <span className="text-background/80">{f}</span>
                      </li>
                    ))}
                    {plan.limitation && (
                      <li className="flex items-start gap-2 text-sm">
                        <X size={16} className="text-background/30 shrink-0 mt-0.5" />
                        <span className="text-background/40">{plan.limitation}</span>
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
      <section id="faq" className="bg-foreground text-background scroll-mt-20">
        <div className="mx-auto max-w-3xl px-6 py-16 lg:py-24">
          <h2 className="text-3xl lg:text-4xl font-extrabold tracking-tight mb-12">
            Frequently asked questions
          </h2>

          {/* FAQ Schema */}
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

          <div className="divide-y divide-background/10">
            {FAQ.map((f, i) => (
              <div
                key={i}
                className="py-6 cursor-pointer"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
              >
                <div className="flex items-center justify-between gap-6">
                  <h3 className="font-semibold text-sm">{f.q}</h3>
                  <span className="text-background/60 shrink-0 text-xl leading-none">
                    {openFaq === i ? "−" : "+"}
                  </span>
                </div>
                {openFaq === i && (
                  <p className="text-sm text-background/60 mt-4 leading-relaxed">{f.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* ─── FINAL CTA ─── */}
      <section className="bg-foreground">
        <div className="mx-auto max-w-6xl py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="relative isolate overflow-hidden bg-foreground/80 px-6 pt-16 sm:rounded-3xl sm:px-16 md:pt-24 lg:flex lg:gap-x-20 lg:px-24 lg:pt-0">
            {/* Gradient blob */}
            <svg
              viewBox="0 0 1024 1024"
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 -z-10 h-[64rem] w-[64rem] -translate-y-1/2 opacity-20 sm:left-full sm:-ml-80 lg:left-1/2 lg:ml-0 lg:-translate-x-1/2 lg:translate-y-0"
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

            {/* Text */}
            <div className="mx-auto max-w-md text-center lg:mx-0 lg:flex-auto lg:py-32 lg:text-left">
              <h2 className="text-3xl font-extrabold tracking-tight text-background sm:text-4xl">
                Stop losing revenue to OTAs. Start booking direct today.
              </h2>
              <p className="mt-6 text-base text-background/60 leading-relaxed">
                Join hundreds of B&B owners across Europe who switched to direct bookings with Bedly. Setup takes 15 minutes — free plan available.
              </p>
              <div className="mt-10 flex items-center justify-center gap-4 lg:justify-start">
                <Button size="lg" asChild>
                  <a href="/signup">Get started</a>
                </Button>
                <Button size="lg" variant="ghost" asChild>
                  <a href="#pricing" className="text-background hover:text-background">
                    Learn more <ArrowRight size={16} />
                  </a>
                </Button>
              </div>
            </div>

            {/* App screenshot */}
            <div className="relative mt-16 h-80 lg:mt-8">
              <img
                alt="Bedly dashboard"
                src="/app-screenshot-mobile.png"
                className="absolute top-0 left-0 w-[280px] max-w-none rounded-2xl bg-background/5 ring-1 ring-background/10"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-border bg-muted/30">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="font-bold text-inherit">B</span>
                <span className="font-bold text-foreground">Bedly</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Direct booking system for B&Bs and small hotels.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-foreground text-sm mb-3">Product</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <a href="#features" className="block hover:text-foreground">Features</a>
                <a href="#pricing" className="block hover:text-foreground">Pricing</a>
                <a href="#faq" className="block hover:text-foreground">FAQ</a>
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-foreground text-sm mb-3">Company</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <a href="/privacy" className="block hover:text-foreground">Privacy Policy</a>
                <a href="/terms" className="block hover:text-foreground">Terms of Service</a>
                <a href="/cookies" className="block hover:text-foreground">Cookie Policy</a>
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-foreground text-sm mb-3">Get started</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <a href="/signup" className="block hover:text-foreground">Create account</a>
                <a href="/setup" className="block hover:text-foreground">Setup wizard</a>
                <a href="/manager/login" className="block hover:text-foreground">Sign in</a>
              </div>
            </div>
          </div>
          <Separator className="my-8" />
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} Bedly. All rights reserved.
            </p>
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Lock size={12} />
              <span>Secured by Stripe &amp; Supabase</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
