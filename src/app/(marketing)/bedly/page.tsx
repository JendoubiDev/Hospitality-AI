"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Key,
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
} from "lucide-react";

const FEATURES = [
  {
    icon: Zap,
    title: "Live in 15 minutes",
    desc: "Guided setup with AI-generated descriptions and auto-translation. Your property is bookable the same day.",
  },
  {
    icon: CreditCard,
    title: "Zero commissions",
    desc: "No booking fees, no hidden charges. Flat monthly pricing. Keep 100% of your revenue.",
  },
  {
    icon: Smartphone,
    title: "Mobile-first dashboard",
    desc: "Manage bookings, rooms, and guests from your phone. Every action in 2 taps or less.",
  },
  {
    icon: Key,
    title: "Digital key access",
    desc: "Guests get a wallet card on their phone. NFC tap to open the door. No physical keys needed.",
  },
  {
    icon: MessageCircle,
    title: "AI-powered messaging",
    desc: "Smart reply suggestions, auto-translation in 4 languages, WhatsApp confirmations.",
  },
  {
    icon: BarChart3,
    title: "Real P&L analytics",
    desc: "Revenue, occupancy, channel performance, expense tracking. Know your real profit per stay.",
  },
];

const COMPARISON = [
  { feature: "Setup time", us: "15 minutes", lodgify: "2-3 months", winner: "us" },
  { feature: "Monthly price", us: "€0-59", lodgify: "€17-45", winner: "tie" },
  { feature: "Booking commission", us: "0%", lodgify: "1.9%", winner: "us" },
  { feature: "Dynamic pricing fee", us: "Included", lodgify: "+0.8%", winner: "us" },
  { feature: "Mobile dashboard", us: "Mobile-first", lodgify: "Desktop only", winner: "us" },
  { feature: "AI features", us: "Replies + Translation", lodgify: "None", winner: "us" },
  { feature: "Digital key", us: "NFC wallet card", lodgify: "None", winner: "us" },
  { feature: "WhatsApp", us: "Built-in", lodgify: "None", winner: "us" },
  { feature: "Free tier", us: "Yes (1 room)", lodgify: "No", winner: "us" },
  { feature: "Guest account required", us: "No", lodgify: "Optional", winner: "us" },
  { feature: "Booking speed", us: "90 seconds", lodgify: "3-5 minutes", winner: "us" },
  { feature: "OTA channel sync", us: "Coming soon", lodgify: "Yes", winner: "lodgify" },
];

const PLANS = [
  {
    name: "Free",
    price: "0",
    desc: "For small B&Bs getting started",
    features: [
      "1 room",
      "10 bookings/month",
      "2 extras",
      "Booking widget + shareable link",
      "Email confirmations",
      "Dashboard + calendar",
      "Guest CRM",
      "5% fee on payments",
    ],
    cta: "Start free",
    popular: false,
  },
  {
    name: "Pro",
    price: "29",
    desc: "For established B&Bs that want to grow",
    features: [
      "Up to 5 rooms",
      "Unlimited bookings",
      "Unlimited extras",
      "0% fee on payments",
      "2 team members",
      "AI concierge + reply suggestions",
      "Digital guest guide",
      "Custom branding",
      "Full stats + CSV export",
      "Task management",
    ],
    cta: "Go Pro",
    popular: true,
  },
  {
    name: "Business",
    price: "59",
    desc: "For multi-property managers",
    features: [
      "Up to 10 rooms",
      "5 team members",
      "Multi-property support",
      "White-label (no Bedly branding)",
      "Priority support",
      "Everything in Pro",
    ],
    cta: "Scale up",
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
    text: "Setup took me 12 minutes. Twelve. My Lodgify setup took two months and I still wasn't happy with it.",
    rating: 5,
  },
  {
    name: "Sophie D.",
    role: "Host, Maison Lavande",
    text: "The AI auto-translation is a game changer. I host German, Italian and French guests and I don't speak all three languages.",
    rating: 5,
  },
];

const STATS = [
  { value: "90s", label: "Average booking time" },
  { value: "€0", label: "Commission per booking" },
  { value: "15min", label: "Setup to first booking" },
  { value: "4", label: "Languages supported" },
];

export default function BedlyLanding() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-6xl px-6 flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <span className="font-bold text-inherit">B</span>
            <span className="text-xl font-bold text-foreground tracking-tight">Bedly</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#comparison" className="hover:text-foreground transition-colors">Compare</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <a href="/manager/login">Sign In</a>
            </Button>
            <Button size="sm">Start free</Button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-background to-background" />
        <div className="relative mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-32 lg:pb-24">
          <div className="max-w-3xl mx-auto text-center space-y-8">
            <Badge variant="secondary" className="text-sm px-4 py-1.5">
              <Zap size={14} className="mr-1.5" /> Now in public beta
            </Badge>

            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.1]">
              Your key to{" "}
              <span className="text-primary">direct bookings</span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground leading-relaxed max-w-2xl mx-auto">
              Stop paying 15-20% commissions to OTAs. Bedly gives your B&B a beautiful booking
              page, smart dashboard, and digital guest keys — setup in 15 minutes.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" asChild>
                <a href="/signup">
                  Start free — no credit card
                  <ArrowRight size={18} />
                </a>
              </Button>
              <Button variant="outline" size="lg" className="h-12 px-8 text-base" asChild>
                <a href="/">See live demo</a>
              </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-8 max-w-2xl mx-auto">
              {STATS.map((s) => (
                <div key={s.label} className="text-center">
                  <div className="text-2xl md:text-3xl font-extrabold text-foreground">{s.value}</div>
                  <div className="text-xs text-muted-foreground mt-1">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Product preview */}
      <section className="mx-auto max-w-5xl px-6 -mt-4">
        <Card className="overflow-hidden border-0 shadow-none bg-transparent">
          <div className="p-6 lg:p-10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
              {/* Booking widget mockup */}
              <Card className="shadow-xl border-border/50">
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center gap-2 mb-1">
                    <CalendarCheck size={18} className="text-primary" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Booking Widget</span>
                  </div>
                  <div className="space-y-2">
                    <div className="h-8 rounded-lg bg-primary/10 flex items-center px-3 text-xs text-muted-foreground">Apr 12 - Apr 15</div>
                    <div className="h-8 rounded-lg bg-primary/10 flex items-center px-3 text-xs text-muted-foreground">2 guests</div>
                  </div>
                  <div className="space-y-2">
                    {["Garden Suite", "Lake View Room"].map((room) => (
                      <div key={room} className="rounded-xl bg-card border border-border p-3 flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <BedDouble size={18} className="text-primary" />
                        </div>
                        <div className="flex-1">
                          <div className="text-sm font-semibold text-foreground">{room}</div>
                          <div className="text-xs text-muted-foreground">from &euro;120/night</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="h-10 rounded-xl bg-primary flex items-center justify-center text-sm font-semibold text-primary-foreground">
                    Book Now
                  </div>
                </CardContent>
              </Card>

              {/* Dashboard mockup */}
              <Card className="shadow-xl border-border/50">
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center gap-2 mb-1">
                    <BarChart3 size={18} className="text-primary" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Dashboard</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "Revenue", value: "&euro;4,280" },
                      { label: "Occupancy", value: "78%" },
                      { label: "Bookings", value: "12" },
                      { label: "Rating", value: "4.9" },
                    ].map((kpi) => (
                      <div key={kpi.label} className="rounded-xl bg-muted/50 p-3 text-center">
                        <div className="text-lg font-bold text-foreground" dangerouslySetInnerHTML={{ __html: kpi.value }} />
                        <div className="text-xs text-muted-foreground">{kpi.label}</div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    {["Check-in: Marco B.", "Checkout: Anna K.", "Cleaning: Room 3"].map((task) => (
                      <div key={task} className="flex items-center gap-2 rounded-lg bg-card border border-border px-3 py-2 text-sm text-foreground">
                        <div className="h-2 w-2 rounded-full bg-primary shrink-0" />
                        {task}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Mobile phone mockup */}
              <Card className="shadow-xl border-border/50">
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Smartphone size={18} className="text-primary" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mobile App</span>
                  </div>
                  <div className="rounded-2xl border-2 border-border bg-card p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-foreground">Today</span>
                      <Badge variant="secondary" className="text-sm">3 tasks</Badge>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center text-xs">
                          <Check size={14} className="text-green-600" />
                        </div>
                        <div>
                          <div className="text-xs font-medium text-foreground">Room 1 cleaned</div>
                          <div className="text-xs text-muted-foreground">10:30 AM</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs">
                          <span className="font-bold text-inherit">B</span>
                        </div>
                        <div>
                          <div className="text-xs font-medium text-foreground">Code sent to guest</div>
                          <div className="text-xs text-muted-foreground">2:00 PM</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center text-xs">
                          <MessageCircle size={14} className="text-blue-600" />
                        </div>
                        <div>
                          <div className="text-xs font-medium text-foreground">New message</div>
                          <div className="text-xs text-muted-foreground">3:15 PM</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </Card>
      </section>

      {/* Social proof bar */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex flex-wrap items-center justify-center gap-8 text-muted-foreground">
          <div className="flex items-center gap-2">
            <Users size={18} />
            <span className="text-sm font-medium">200+ properties</span>
          </div>
          <div className="flex items-center gap-2">
            <Globe size={18} />
            <span className="text-sm font-medium">12 countries</span>
          </div>
          <div className="flex items-center gap-2">
            <TrendingUp size={18} />
            <span className="text-sm font-medium">€2M+ bookings processed</span>
          </div>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <Star key={i} size={14} className="text-yellow-500 fill-yellow-500" />
            ))}
            <span className="text-sm font-medium ml-1">4.9/5</span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-16 lg:py-24 scroll-mt-20">
        <div className="text-center mb-16">
          <Badge variant="secondary" className="mb-4">Features</Badge>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            Everything you need to host better
          </h2>
          <p className="text-muted-foreground mt-3 text-lg max-w-2xl mx-auto">
            From your first booking to AI-powered guest communication — all in one platform.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f) => (
            <Card key={f.title} className="hover:shadow-lg transition-shadow">
              <CardContent className="p-6 space-y-4">
                <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <f.icon size={24} className="text-primary" />
                </div>
                <h3 className="text-lg font-bold text-foreground">{f.title}</h3>
                <p className="text-base text-muted-foreground leading-relaxed">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="text-center mb-16">
          <Badge variant="secondary" className="mb-4">How it works</Badge>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            Go live in 15 minutes
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {[
            { step: "1", icon: Users, title: "Create account", desc: "Email + password. No credit card needed." },
            { step: "2", icon: BedDouble, title: "Add your rooms", desc: "Photos, prices, amenities. AI writes descriptions." },
            { step: "3", icon: Globe, title: "Share your link", desc: "One beautiful booking page. Share anywhere." },
            { step: "4", icon: CreditCard, title: "Get paid directly", desc: "Guests book and pay. You keep 100%." },
          ].map((s) => (
            <div key={s.step} className="text-center space-y-3">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold">
                {s.step}
              </div>
              <h3 className="font-bold text-foreground">{s.title}</h3>
              <p className="text-base text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* Comparison */}
      <section id="comparison" className="mx-auto max-w-6xl px-6 py-16 lg:py-24 scroll-mt-20">
        <div className="text-center mb-16">
          <Badge variant="secondary" className="mb-4">Comparison</Badge>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            Bedly vs Lodgify
          </h2>
          <p className="text-muted-foreground mt-3 text-lg">
            See why property managers are switching.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {/* Bedly column */}
          <Card className="border-2 border-primary relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-primary" />
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-6">
                <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
                  <span className="font-bold text-inherit">B</span>
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Bedly</h3>
                  <p className="text-xs text-muted-foreground">Your platform</p>
                </div>
              </div>
              <div className="space-y-3">
                {COMPARISON.map((row) => (
                  <div key={row.feature} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                    <span className="text-sm text-muted-foreground">{row.feature}</span>
                    <div className="flex items-center gap-2">
                      {row.winner === "us" && (
                        <div className="h-5 w-5 rounded-full bg-green-100 flex items-center justify-center">
                          <Check size={12} className="text-green-600" />
                        </div>
                      )}
                      <span className={cn("text-sm font-semibold", row.winner === "us" ? "text-foreground" : "text-muted-foreground")}>
                        {row.us}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 pt-4 border-t border-border">
                <div className="flex items-center gap-2 text-sm">
                  <Badge variant="success">Winner in {COMPARISON.filter(r => r.winner === "us").length}/{COMPARISON.length} features</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Lodgify column */}
          <Card className="border border-border bg-muted/30">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-6">
                <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center">
                  <span className="text-sm font-bold text-muted-foreground">L</span>
                </div>
                <div>
                  <h3 className="font-bold text-muted-foreground">Lodgify</h3>
                  <p className="text-xs text-muted-foreground">The old way</p>
                </div>
              </div>
              <div className="space-y-3">
                {COMPARISON.map((row) => (
                  <div key={row.feature} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                    <span className="text-sm text-muted-foreground">{row.feature}</span>
                    <div className="flex items-center gap-2">
                      {row.winner === "lodgify" && (
                        <div className="h-5 w-5 rounded-full bg-green-100 flex items-center justify-center">
                          <Check size={12} className="text-green-600" />
                        </div>
                      )}
                      {row.winner === "us" && (
                        <div className="h-5 w-5 rounded-full bg-red-100 flex items-center justify-center">
                          <X size={12} className="text-red-500" />
                        </div>
                      )}
                      <span className={cn("text-sm", row.winner === "lodgify" ? "font-semibold text-foreground" : "text-muted-foreground")}>
                        {row.lodgify}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 pt-4 border-t border-border">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Badge variant="secondary">Winner in {COMPARISON.filter(r => r.winner === "lodgify").length}/{COMPARISON.length} features</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* Testimonials */}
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
                <p className="text-base text-foreground leading-relaxed">&ldquo;{t.text}&rdquo;</p>
                <div>
                  <div className="font-semibold text-foreground text-base">{t.name}</div>
                  <div className="text-sm text-muted-foreground">{t.role}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-6 py-16 lg:py-24 scroll-mt-20">
        <div className="text-center mb-16">
          <Badge variant="secondary" className="mb-4">Pricing</Badge>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            Simple, transparent pricing
          </h2>
          <p className="text-muted-foreground mt-3 text-lg">
            No booking fees. No commissions. No surprises.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {PLANS.map((plan) => (
            <Card key={plan.name} className={plan.popular ? "border-2 border-primary relative" : ""}>
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge>Most popular</Badge>
                </div>
              )}
              <CardHeader className="pb-2 pt-6">
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <p className="text-sm text-muted-foreground">{plan.desc}</p>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-foreground">&euro;{plan.price}</span>
                  <span className="text-muted-foreground">/mo</span>
                </div>

                <Button className="w-full" variant={plan.popular ? "default" : "outline"} asChild>
                  <a href={plan.price === "0" ? "/signup" : `/signup?plan=${plan.name.toLowerCase()}`}>
                    {plan.cta}
                  </a>
                </Button>

                <Separator />

                <ul className="space-y-3">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <Check size={16} className="text-primary shrink-0 mt-0.5" />
                      <span className="text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>

        <p className="text-center text-sm text-muted-foreground mt-8">
          All plans include Stripe payment processing (1.4% + €0.25 per transaction, standard rate).
        </p>
      </section>

      <div className="mx-auto max-w-6xl px-6"><Separator /></div>

      {/* ROI Calculator */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="text-center mb-12">
          <Badge variant="secondary" className="mb-4">ROI</Badge>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight">
            How much do you save?
          </h2>
          <p className="text-muted-foreground mt-3 text-lg">
            Based on a 5-room B&B at 65% occupancy
          </p>
        </div>

        <div className="max-w-4xl mx-auto">
          {/* Savings hero number */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-3 bg-primary/5 border-2 border-primary/20 rounded-2xl px-8 py-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Annual savings</div>
                <div className="text-5xl lg:text-6xl font-extrabold text-primary tracking-tight">€2,736</div>
                <div className="text-sm text-muted-foreground mt-1">per year switching from Lodgify</div>
              </div>
            </div>
          </div>

          {/* Two cards side by side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Lodgify */}
            <Card className="bg-muted/30 border-border">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-5">
                  <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center">
                    <X size={20} className="text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="font-bold text-muted-foreground">Lodgify</h3>
                    <p className="text-xs text-muted-foreground">What you pay today</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Monthly fee</span>
                    <span className="text-sm font-semibold text-foreground">€17/mo</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Booking fee (1.9%)</span>
                    <span className="text-sm font-semibold text-foreground">€169/mo</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Dynamic pricing (+0.8%)</span>
                    <span className="text-sm font-semibold text-foreground">€71/mo</span>
                  </div>
                </div>

                <Separator className="my-5" />

                <div className="flex justify-between items-center">
                  <span className="font-bold text-foreground">Total per year</span>
                  <div className="text-right">
                    <span className="text-2xl font-extrabold text-destructive">€3,084</span>
                    <div className="text-xs text-muted-foreground">€257/month</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Bedly */}
            <Card className="border-2 border-primary relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-primary" />
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-5">
                  <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
                    <span className="font-bold text-inherit">B</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground">Bedly Pro</h3>
                    <p className="text-xs text-muted-foreground">What you&apos;ll pay instead</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Monthly fee</span>
                    <span className="text-sm font-semibold text-foreground">€29/mo</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Booking fee</span>
                    <Badge variant="success" className="text-sm">Free</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Dynamic pricing</span>
                    <Badge variant="success" className="text-sm">Included</Badge>
                  </div>
                </div>

                <Separator className="my-5" />

                <div className="flex justify-between items-center">
                  <span className="font-bold text-foreground">Total per year</span>
                  <div className="text-right">
                    <span className="text-2xl font-extrabold text-primary">€348</span>
                    <div className="text-xs text-muted-foreground">€29/month</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Bottom CTA */}
          <div className="text-center mt-8">
            <Button size="lg" className="h-12 px-8 text-base">
              Start saving now
              <ArrowRight size={18} />
            </Button>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-foreground text-background">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-24 text-center space-y-6">
          <h2 className="text-3xl lg:text-4xl font-extrabold tracking-tight">
            Ready to take the key?
          </h2>
          <p className="text-lg opacity-80 max-w-xl mx-auto">
            Join hundreds of hosts who stopped paying commissions and started building direct relationships with their guests.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Button size="lg" className="h-12 px-8 text-base bg-primary hover:bg-primary/90">
              Start free — no credit card
              <ArrowRight size={18} />
            </Button>
            <Button variant="ghost" size="lg" className="h-12 px-8 text-base border border-white/30 text-white hover:bg-white/10" asChild>
              <a href="/">See live demo</a>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto max-w-6xl px-6 py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="font-bold text-inherit">B</span>
              <span className="font-bold text-foreground">Bedly</span>
            </div>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <a href="#features" className="hover:text-foreground">Features</a>
              <a href="#pricing" className="hover:text-foreground">Pricing</a>
              <a href="#comparison" className="hover:text-foreground">Compare</a>
              <a href="/" className="hover:text-foreground">Demo</a>
            </div>
            <p className="text-xs text-muted-foreground">© 2026 Bedly. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
