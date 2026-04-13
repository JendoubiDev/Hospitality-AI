"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { FadeIn } from "@/components/marketing/FadeIn";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Globe, Paintbrush, Rocket, Zap } from "lucide-react";

const PACKAGES = [
  {
    id: "starter" as const,
    name: "Starter",
    price: "299",
    desc: "Perfect for getting online fast",
    features: [
      "1-page scrollable website",
      "Hero with property photos",
      "Room cards with pricing",
      "Booking widget embedded",
      "Contact section",
      "Mobile responsive",
      "SEO basics",
      "1 round of revisions",
    ],
    popular: false,
  },
  {
    id: "professional" as const,
    name: "Professional",
    price: "699",
    desc: "For B&Bs that want to stand out",
    features: [
      "3-4 page website",
      "Custom colors + branding",
      "Photo gallery with lightbox",
      "Google Maps integration",
      "Booking widget on every page",
      "SEO optimized",
      "2 rounds of revisions",
      "30 days free support",
    ],
    popular: true,
  },
  {
    id: "premium" as const,
    name: "Premium",
    price: "1,299",
    desc: "The complete package",
    features: [
      "5+ page website",
      "Full custom branding",
      "Multi-language (2 languages)",
      "Blog/news section",
      "15-min onboarding call",
      "Unlimited revisions",
      "Domain setup assistance",
      "60 days free support",
    ],
    popular: false,
  },
];

const SERVICE_FAQ = [
  { q: "How long does it take?", a: "5-7 business days from payment to launch. We'll keep you updated at every step via email." },
  { q: "Do I need to provide content?", a: "No, we use the data already in your Bedly dashboard — rooms, photos, descriptions. Just tell us your style preferences." },
  { q: "Can I use my own domain?", a: "Yes. We help you connect it (Professional + Premium). If you don't have one, we can help you buy one." },
  { q: "What technology do you use?", a: "Next.js with our design system. Sites are fast, mobile-first, and score 90+ on Google Lighthouse." },
  { q: "Is hosting included?", a: "Yes, hosted on Vercel for free. No monthly hosting fees." },
  { q: "Will the booking widget work?", a: "Yes, your Bedly booking widget is automatically embedded — guests can book directly from your website." },
];

export default function ServicesPage() {
  const [selectedPkg, setSelectedPkg] = useState<"starter" | "professional" | "premium">("professional");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [propertyName, setPropertyName] = useState("");
  const [domain, setDomain] = useState("");
  const [styleNotes, setStyleNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/services/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, propertyName, package: selectedPkg, domain, styleNotes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.url) window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20">
        <FadeIn className="max-w-2xl">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
            Let your property shine online
          </h1>
          <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-lg">
            Our design team builds a stunning, mobile-first website for your B&B — delivered in 5 days. Your Bedly booking widget is embedded automatically, so guests can book directly from your site.
          </p>
          <div className="mt-10 flex items-center gap-4">
            <Button size="lg" asChild>
              <a href="#order">Get your website — from €299 <ArrowRight size={16} /></a>
            </Button>
          </div>
        </FadeIn>
      </section>

      {/* Hero image */}
      <section className="mx-auto max-w-6xl px-6 pb-8">
        <FadeIn>
          <div className="rounded-2xl overflow-hidden h-[250px] md:h-[360px]">
            <img
              src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1200&q=80&auto=format&fit=crop"
              alt="Design team working on a website for a boutique hotel"
              className="w-full h-full object-cover"
            />
          </div>
        </FadeIn>
      </section>

      {/* Problem */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: Globe, title: "No website = invisible", desc: "Without a website, you're invisible to guests searching Google. You rely 100% on OTAs and their commissions." },
              { icon: Paintbrush, title: "Designers are expensive", desc: "A custom website costs €2,000-5,000 and takes months. Too much for a small B&B with 1-5 rooms." },
              { icon: Zap, title: "We already have your data", desc: "Your rooms, photos, and descriptions are in Bedly. We generate your website from that — in 5 days, not months." },
            ].map((item, i) => (
              <FadeIn key={item.title} delay={i * 150}>
                <div className="space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <item.icon size={20} className="text-primary" />
                  </div>
                  <h3 className="font-bold text-foreground">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Packages */}
      <section className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <p className="text-sm font-semibold text-primary mb-3">Packages</p>
        <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16 max-w-lg">
          Choose your package
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PACKAGES.map((pkg, i) => (
            <FadeIn key={pkg.id} delay={i * 150}>
              <Card
                className={cn(
                  "cursor-pointer transition-all hover:shadow-lg",
                  pkg.popular && "border-2 border-primary relative",
                  selectedPkg === pkg.id && "ring-2 ring-primary"
                )}
                onClick={() => setSelectedPkg(pkg.id)}
              >
                {pkg.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge>Most popular</Badge>
                  </div>
                )}
                <CardContent className="p-6 lg:p-8 space-y-6">
                  <div>
                    <h3 className={cn("text-lg font-bold text-foreground", pkg.popular && "text-primary")}>{pkg.name}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{pkg.desc}</p>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-foreground">€{pkg.price}</span>
                    <span className="text-muted-foreground">one-time</span>
                  </div>

                  <ul className="space-y-2">
                    {pkg.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check size={16} className="text-primary shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>

                  <Button
                    variant={selectedPkg === pkg.id ? "default" : "outline"}
                    className="w-full"
                    asChild
                  >
                    <a href="#order">Select {pkg.name}</a>
                  </Button>
                </CardContent>
              </Card>
            </FadeIn>
          ))}
        </div>

        <div className="mt-8 rounded-xl bg-primary/5 border border-primary/20 p-6 text-center max-w-xl mx-auto">
          <p className="text-sm font-semibold text-foreground">
            All packages include <span className="text-primary">3 months of Bedly Pro free</span> (worth €87)
          </p>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">How it works</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16">
            From brief to launch in 4 steps
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              { step: "01", icon: Paintbrush, title: "Brief", desc: "Tell us your style preferences. We pull your property data from Bedly." },
              { step: "02", icon: Paintbrush, title: "Design", desc: "We create a mockup and share it with you for feedback (Day 1-2)." },
              { step: "03", icon: Rocket, title: "Build", desc: "We develop your website — fast, mobile-first, SEO-ready (Day 3-5)." },
              { step: "04", icon: Globe, title: "Launch", desc: "You review, approve, and we deploy to your domain (Day 6-7)." },
            ].map((s, i) => (
              <FadeIn key={s.step} delay={i * 150}>
                <span className="text-sm font-bold text-primary">{s.step}</span>
                <h3 className="text-lg font-bold text-foreground mt-2 mb-2">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Order form */}
      <section id="order" className="scroll-mt-20">
        <div className="mx-auto max-w-xl px-6 py-20 lg:py-28">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-foreground">Let&apos;s build your website</h2>
            <p className="text-muted-foreground mt-2">
              Selected: <strong className="text-primary">{PACKAGES.find((p) => p.id === selectedPkg)?.name}</strong> — €{PACKAGES.find((p) => p.id === selectedPkg)?.price} · Delivered in 5-7 days
            </p>
          </div>

          <form onSubmit={handleOrder} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Your name *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Maria Rossi" required />
              </div>
              <div className="space-y-2">
                <Label>Email *</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Property name <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input value={propertyName} onChange={(e) => setPropertyName(e.target.value)} placeholder="Casa Galati" />
              </div>
              <div className="space-y-2">
                <Label>Domain <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="casagalati.com" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Style preferences <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Textarea
                value={styleNotes}
                onChange={(e) => setStyleNotes(e.target.value)}
                placeholder="E.g., warm tones, rustic feel, lots of photos, minimal and clean..."
                rows={3}
              />
            </div>

            {error && (
              <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
            )}

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Processing..." : `Pay €${PACKAGES.find((p) => p.id === selectedPkg)?.price} — Start my website`}
            </Button>

            <p className="text-xs text-muted-foreground text-center">
              Secure payment via Stripe. You&apos;ll receive a confirmation email with your timeline.
            </p>
          </form>
        </div>
      </section>

      {/* FAQ */}
      <MarketingFaq items={SERVICE_FAQ} dark />

      <MarketingFooter />
    </div>
  );
}
