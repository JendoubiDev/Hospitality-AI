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

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* ─── PROBLEM / SOLUTION ─── */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="text-center mb-12">
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            The problems we solve
          </h2>
          <p className="text-muted-foreground mt-3 text-lg max-w-2xl mx-auto">
            Small B&Bs deserve better tools. Here&apos;s what changes with Bedly.
          </p>
        </div>

        <div className="max-w-3xl mx-auto space-y-4">
          {PROBLEMS.map((p, i) => (
            <div key={i} className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Card className="bg-muted/30 border-border">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
                    <X size={14} className="text-destructive" />
                  </div>
                  <span className="text-sm text-foreground">{p.problem}</span>
                </CardContent>
              </Card>
              <Card className="border-primary/20 bg-primary/5">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Check size={14} className="text-primary" />
                  </div>
                  <span className="text-sm font-medium text-foreground">{p.solution}</span>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* ─── FEATURES ─── */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-16 lg:py-24 scroll-mt-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          {/* Left — text */}
          <div>
            <p className="text-sm font-semibold text-primary mb-3">Manage smarter</p>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-4">
              Everything you need to host better
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed mb-10">
              From your first booking to AI-powered guest communication — all in one mobile-first platform designed for small B&Bs.
            </p>

            <div className="space-y-8">
              {FEATURES.slice(0, 4).map((f) => (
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

          {/* Right — product mockup */}
          <div className="relative">
            <div className="rounded-3xl bg-primary/10 p-4 lg:p-6">
              <Card className="shadow-2xl">
                <CardContent className="p-5 space-y-4">
                  {/* Dashboard header mockup */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                        <span className="text-xs font-bold text-primary-foreground">B</span>
                      </div>
                      <span className="font-bold text-foreground text-sm">Dashboard</span>
                    </div>
                    <Badge variant="secondary">Today</Badge>
                  </div>

                  {/* KPI row */}
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: "Revenue", value: "€4,280", delta: "+12%" },
                      { label: "Occupancy", value: "78%", delta: "+5%" },
                      { label: "Bookings", value: "12", delta: "+3" },
                      { label: "Rating", value: "4.9", delta: "★" },
                    ].map((kpi) => (
                      <div key={kpi.label} className="rounded-xl bg-muted/50 p-3">
                        <div className="text-xs text-muted-foreground">{kpi.label}</div>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-lg font-bold text-foreground">{kpi.value}</span>
                          <span className="text-xs font-medium text-primary">{kpi.delta}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Separator />

                  {/* Activity list */}
                  <div>
                    <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Today&apos;s Activity</div>
                    <div className="space-y-2">
                      {[
                        { dot: "bg-green-500", text: "Check-in: Marco B. — Olive Suite" },
                        { dot: "bg-blue-500", text: "New booking: Anna K. — Apr 18-21" },
                        { dot: "bg-yellow-500", text: "Cleaning: Lavender Room ready" },
                      ].map((item) => (
                        <div key={item.text} className="flex items-center gap-3 rounded-lg bg-card border border-border px-3 py-2">
                          <div className={cn("h-2 w-2 rounded-full shrink-0", item.dot)} />
                          <span className="text-sm text-foreground">{item.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* Second row — remaining features as compact grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-16 lg:mt-24">
          {FEATURES.slice(4).map((f) => (
            <div key={f.title} className="flex gap-3">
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
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* ─── HOW IT WORKS ─── */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="text-center mb-16">
          <Badge variant="secondary" className="mb-4">How it works</Badge>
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
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* ─── TESTIMONIALS ─── */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="text-center mb-16">
          <Badge variant="secondary" className="mb-4">Testimonials</Badge>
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

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* ─── PRICING ─── */}
      <section id="pricing" className="bg-foreground text-background scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold text-primary mb-3">Pricing</p>
            <h2 className="text-3xl lg:text-4xl font-extrabold tracking-tight">
              Pricing that grows with you
            </h2>
            <p className="mt-3 text-lg opacity-60 max-w-xl mx-auto">
              Choose an affordable plan. No booking fees, no commissions, no surprises.
            </p>
          </div>

          {/* Toggle (visual only for now — annual coming with Stripe Billing) */}
          <div className="flex items-center justify-center gap-1 mb-12">
            <div className="inline-flex items-center rounded-full bg-background/10 p-1">
              <button className="rounded-full px-4 py-1.5 text-sm font-medium bg-primary text-primary-foreground">Monthly</button>
              <button className="rounded-full px-4 py-1.5 text-sm font-medium opacity-60 hover:opacity-80 transition-opacity">Annually</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={cn(
                  "rounded-2xl p-6 lg:p-8 flex flex-col",
                  plan.popular
                    ? "bg-background/10 ring-2 ring-primary"
                    : "bg-background/5 ring-1 ring-background/10"
                )}
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className={cn("text-lg font-bold", plan.popular ? "text-primary" : "")}>
                    {plan.name}
                  </h3>
                  {plan.popular && <Badge>Most popular</Badge>}
                </div>

                <p className="text-sm opacity-60 mb-6">{plan.desc}</p>

                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-4xl font-extrabold">&euro;{plan.price}</span>
                  {plan.period && <span className="opacity-60">{plan.period}</span>}
                </div>

                <Button
                  className="w-full mb-8"
                  variant={plan.popular ? "default" : "secondary"}
                  asChild
                >
                  <a href={plan.href}>{plan.cta}</a>
                </Button>

                <ul className="space-y-3 mt-auto">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <Check size={16} className="text-primary shrink-0 mt-0.5" />
                      <span className="opacity-80">{f}</span>
                    </li>
                  ))}
                  {plan.limitation && (
                    <li className="flex items-start gap-2 text-sm">
                      <X size={16} className="opacity-40 shrink-0 mt-0.5" />
                      <span className="opacity-50">{plan.limitation}</span>
                    </li>
                  )}
                </ul>
              </div>
            ))}
          </div>

          <p className="text-center text-sm opacity-40 mt-8">
            All plans include Stripe payment processing. Standard Stripe fees apply (1.4% + €0.25 per transaction).
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* ─── FAQ ─── */}
      <section id="faq" className="mx-auto max-w-3xl px-6 py-16 lg:py-24 scroll-mt-20">
        <div className="text-center mb-12">
          <Badge variant="secondary" className="mb-4">FAQ</Badge>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            Frequently asked questions
          </h2>
        </div>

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

        <div className="space-y-2">
          {FAQ.map((f, i) => (
            <Card key={i} className="cursor-pointer" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-semibold text-foreground text-sm">{f.q}</h3>
                  <ChevronDown
                    size={18}
                    className={cn(
                      "text-muted-foreground shrink-0 transition-transform",
                      openFaq === i && "rotate-180"
                    )}
                  />
                </div>
                {openFaq === i && (
                  <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{f.a}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* ─── FINAL CTA ─── */}
      <section className="py-20 lg:py-32">
        <div className="mx-auto max-w-3xl px-6 text-center space-y-6">
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground tracking-tight leading-tight">
            Stop losing revenue to OTAs.
            <br />
            Start booking direct today.
          </h2>
          <p className="text-lg text-muted-foreground max-w-xl mx-auto">
            Join hundreds of B&B owners across Europe who switched to direct bookings with Bedly. Setup takes 15 minutes.
          </p>
          <div className="flex items-center justify-center gap-4 pt-2">
            <Button size="lg" asChild>
              <a href="/signup">Get started</a>
            </Button>
            <Button variant="ghost" size="lg" asChild>
              <a href="#pricing">
                Learn more <ArrowRight size={16} />
              </a>
            </Button>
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
