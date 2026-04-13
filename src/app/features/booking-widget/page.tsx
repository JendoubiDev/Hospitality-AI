"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { CTASection } from "@/components/marketing/CTASection";
import { FadeIn } from "@/components/marketing/FadeIn";
import { Smartphone, Zap, CreditCard, Globe, Clock, Palette } from "lucide-react";

const WIDGET_FAQ = [
  { q: "How long does it take a guest to book?", a: "About 90 seconds. Select dates, choose a room, add extras, enter basic info, and pay — all in one smooth flow. No account required." },
  { q: "What payment methods are supported?", a: "Credit/debit cards (Visa, Mastercard, Amex), Apple Pay, and Google Pay — all powered by Stripe. Funds go directly to your bank account." },
  { q: "Can I embed the widget on my website?", a: "Yes. You get a shareable link and an iframe embed code. Just paste it into your website, Instagram bio, or WhatsApp status." },
  { q: "Does it work on mobile?", a: "Yes. The widget is mobile-first — designed for phones first, then scales up for tablets and desktop. Your guests can book from anywhere." },
  { q: "Can I customize the look?", a: "On Pro and Business plans you can add your logo, brand colors, and tagline. The widget matches your brand automatically." },
  { q: "What happens when a guest books?", a: "You receive an instant notification (email + Slack). The booking appears in your dashboard. The guest gets a confirmation email with all the details." },
];

export default function BookingWidgetPage() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />

      {/* Hero — split with interactive widget */}
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <FadeIn>
            <p className="text-sm font-semibold text-primary mb-3">Booking widget</p>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
              Your guests book in 90 seconds
            </h1>
            <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-lg">
              A beautiful, mobile-first booking page your guests will love. No account needed, no friction — just select dates, choose a room, and pay. Try it yourself.
            </p>
            <div className="mt-10 flex items-center gap-4">
              <Button size="lg" asChild>
                <a href="/signup">Get your booking page</a>
              </Button>
            </div>
          </FadeIn>

          {/* Interactive widget embed */}
          <FadeIn delay={200}>
            <div className="rounded-2xl border border-border shadow-2xl overflow-hidden bg-card">
              <div className="h-[560px] overflow-hidden">
                <iframe
                  src="/book/00000000-0000-0000-0000-000000000001?demo=true"
                  className="w-full h-full border-0"
                  title="Try the Bedly booking widget"
                />
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Features grid */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">Why guests love it</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
            Built for conversion, not complexity
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              { icon: Clock, title: "90-second booking", desc: "From landing to confirmed booking in under 90 seconds. No account creation, no friction." },
              { icon: Smartphone, title: "Mobile-first", desc: "Designed for phones first. Responsive on all devices. Touch-optimized interactions." },
              { icon: CreditCard, title: "Apple Pay & Google Pay", desc: "Guests pay with their preferred method. Cards, Apple Pay, Google Pay — all via Stripe." },
              { icon: Globe, title: "Share anywhere", desc: "One beautiful link. Share it on Instagram, WhatsApp, your website, email, or a QR code." },
              { icon: Zap, title: "Real-time availability", desc: "Rooms update instantly. No double bookings. Guests only see what's actually available." },
              { icon: Palette, title: "Your brand, your look", desc: "Custom logo, colors, and tagline. The widget feels like part of your own website." },
            ].map((f, i) => (
              <FadeIn key={f.title} delay={i * 100}>
                <Card>
                  <CardContent className="p-6 space-y-3">
                    <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <f.icon size={20} className="text-primary" />
                    </div>
                    <h3 className="font-bold text-foreground">{f.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                  </CardContent>
                </Card>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* How it works for the host */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">For you, the host</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
            Set up once, receive bookings forever
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {[
              { icon: Zap, title: "Add your rooms", desc: "Name, photos, price, amenities. Takes 5 minutes. AI writes descriptions if you want." },
              { icon: Globe, title: "Share your link", desc: "Copy your unique booking URL. Paste it anywhere — Instagram, WhatsApp, your website." },
              { icon: CreditCard, title: "Get paid directly", desc: "Stripe handles payments. Money goes to your bank. Zero commissions on Pro and Business." },
            ].map((s, i) => (
              <FadeIn key={s.title} delay={i * 150}>
                <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <s.icon size={24} className="text-primary" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-2">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Guest booking flow — Tailwind Plus pattern */}
      <section className="overflow-hidden bg-muted/50 py-20 lg:py-28">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-x-8 gap-y-16 lg:grid-cols-2 lg:gap-y-20">
            <div className="lg:pt-4 lg:pr-8">
              <div className="lg:max-w-lg">
                <p className="text-sm font-semibold text-primary mb-3">Guest experience</p>
                <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
                  5 steps, 90 seconds, no account needed
                </h2>
                <p className="mt-6 text-base text-muted-foreground leading-relaxed">
                  Your guests go from selecting dates to confirmed booking in under 90 seconds. Every step is designed to be fast and frictionless.
                </p>

                <div className="mt-10 space-y-6">
                  {[
                    { icon: Clock, title: "Select dates.", desc: "Pick check-in and check-out on a clean calendar." },
                    { icon: Smartphone, title: "Choose a room.", desc: "Browse with photos, prices, and amenities." },
                    { icon: Zap, title: "Add extras.", desc: "Breakfast, parking, transfer — one tap to add." },
                    { icon: Globe, title: "Enter details.", desc: "Name, email, phone. No account needed." },
                    { icon: CreditCard, title: "Pay & confirm.", desc: "Card, Apple Pay, or Google Pay via Stripe." },
                  ].map((f) => (
                    <div key={f.title} className="relative pl-9">
                      <f.icon size={18} className="absolute top-1 left-0 text-primary" aria-hidden="true" />
                      <span className="font-semibold text-foreground">{f.title}</span>{" "}
                      <span className="text-muted-foreground">{f.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <img
              src="https://images.unsplash.com/photo-1512486130939-2c4f79935e4f?w=900&q=80&auto=format&fit=crop"
              alt="Person relaxing on a sofa browsing their phone to book a stay"
              className="w-full max-w-none rounded-xl shadow-xl ring-1 ring-border lg:-ml-0 object-cover h-[500px]"
            />
          </div>
        </div>
      </section>

      <CTASection
        title="Ready to start receiving direct bookings?"
        subtitle="Set up your booking page in 15 minutes. Free forever for 1 room. No credit card required."
        cta={{ label: "Create your booking page", href: "/signup" }}
        secondaryCta={{ label: "See pricing", href: "/bedly#pricing" }}
      />

      <MarketingFaq items={WIDGET_FAQ} dark />

      <MarketingFooter />
    </div>
  );
}
