"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { FadeIn } from "@/components/marketing/FadeIn";
import { ArrowRight, Check, Copy, Share2, DollarSign, Users, Globe, MessageCircle } from "lucide-react";

const PARTNER_FAQ = [
  { q: "How much can I earn?", a: "20% of the referred B&B's monthly plan, for 12 months. A single Pro referral earns you €69.60 over a year. 10 referrals can earn over €1,000/year." },
  { q: "When do I get paid?", a: "Monthly, by bank transfer, once your balance reaches €50." },
  { q: "Is there a limit on referrals?", a: "No limit. The more you refer, the more you earn." },
  { q: "What if a referral cancels?", a: "Your commission stops when they cancel their subscription." },
  { q: "Do I need a website?", a: "No. You can share your link via WhatsApp, email, social media, or in person." },
  { q: "How do I track my referrals?", a: "You receive a monthly email report with all your referrals, their status, and your total earnings." },
];

export default function PartnersPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [refCode, setRefCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Earnings calculator
  const [referralCount, setReferralCount] = useState(5);
  const [planMix, setPlanMix] = useState(70); // % Pro vs Business
  const proReferrals = Math.round(referralCount * planMix / 100);
  const bizReferrals = referralCount - proReferrals;
  const monthlyEarnings = proReferrals * 5.80 + bizReferrals * 11.80;
  const annualEarnings = monthlyEarnings * 12;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/partners/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, website }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRefCode(data.refCode);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://bedly.io";
  const referralLink = `${baseUrl}/signup?ref=${refCode}`;

  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20">
        <FadeIn className="max-w-2xl">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
            Help B&B owners thrive — and earn while you do
          </h1>
          <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-lg">
            Know someone who runs a B&B? Refer them to Bedly and earn <strong className="text-foreground">20% recurring commission</strong> for 12 months. That&apos;s up to €1,044/year with just 10 referrals.
          </p>
          <div className="mt-10 flex items-center gap-4">
            <Button size="lg" asChild>
              <a href="#join">Get your referral link</a>
            </Button>
            <Button variant="ghost" size="lg" asChild>
              <a href="#how">Learn more <ArrowRight size={16} /></a>
            </Button>
          </div>
        </FadeIn>
      </section>

      {/* Who is this for */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <p className="text-sm font-semibold text-primary mb-3">Who is this for</p>
          <h2 className="text-2xl lg:text-3xl font-extrabold text-foreground tracking-tight mb-10">
            Perfect for anyone who knows B&B owners
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { title: "Web designers", desc: "Working with hospitality clients", avatar: "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=200&q=80&auto=format&fit=crop&crop=face" },
              { title: "Travel bloggers", desc: "With an audience of hosts", avatar: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=200&q=80&auto=format&fit=crop&crop=face" },
              { title: "Hospitality consultants", desc: "Advising small properties", avatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200&q=80&auto=format&fit=crop&crop=face" },
              { title: "B&B owners", desc: "Who know other owners", avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=200&q=80&auto=format&fit=crop&crop=face" },
            ].map((p, i) => (
              <FadeIn key={p.title} delay={i * 100}>
                <div className="text-center space-y-3">
                  <img src={p.avatar} alt={p.title} className="w-16 h-16 rounded-full object-cover mx-auto" />
                  <h3 className="font-semibold text-foreground text-sm">{p.title}</h3>
                  <p className="text-xs text-muted-foreground">{p.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">How it works</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16">
            Three steps to earning
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {[
              { icon: Share2, step: "01", title: "Sign up & get your link", desc: "Fill out a quick form. You'll receive your unique referral link by email — no account needed." },
              { icon: Users, step: "02", title: "Share with B&B owners", desc: "Recommend Bedly via your blog, social media, email, WhatsApp, or in person." },
              { icon: DollarSign, step: "03", title: "Earn 20% every month", desc: "When a referral subscribes to Pro or Business, you earn 20% of their plan — every month for 12 months." },
            ].map((s, i) => (
              <FadeIn key={s.step} delay={i * 150}>
                <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <s.icon size={24} className="text-primary" />
                </div>
                <span className="text-sm font-bold text-primary">{s.step}</span>
                <h3 className="text-xl font-bold text-foreground mt-2 mb-2">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Earnings calculator */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <FadeIn>
              <p className="text-sm font-semibold text-primary mb-3">Earnings calculator</p>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-6">
                See how much you can earn
              </h2>
              <p className="text-base text-muted-foreground leading-relaxed">
                Adjust the slider to see your potential earnings. Commissions are paid monthly for 12 months per referral.
              </p>
            </FadeIn>

            <FadeIn delay={200}>
              <Card>
                <CardContent className="p-6 space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label>Number of referrals</Label>
                      <span className="text-lg font-bold text-foreground">{referralCount}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={30}
                      value={referralCount}
                      onChange={(e) => setReferralCount(Number(e.target.value))}
                      className="w-full accent-primary"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>1</span>
                      <span>30</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label>Pro vs Business mix</Label>
                      <span className="text-sm text-muted-foreground">{planMix}% Pro · {100 - planMix}% Business</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={10}
                      value={planMix}
                      onChange={(e) => setPlanMix(Number(e.target.value))}
                      className="w-full accent-primary"
                    />
                  </div>

                  <div className="border-t border-border pt-4 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Monthly earnings</span>
                      <span className="font-semibold text-foreground">€{monthlyEarnings.toFixed(0)}/mo</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Annual earnings</span>
                      <span className="text-2xl font-extrabold text-primary">€{annualEarnings.toFixed(0)}/year</span>
                    </div>
                  </div>

                  <Button className="w-full" asChild>
                    <a href="#join">Start earning <ArrowRight size={16} /></a>
                  </Button>
                </CardContent>
              </Card>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Signup form */}
      <section id="join" className="scroll-mt-20">
        <div className="mx-auto max-w-xl px-6 py-20 lg:py-28">
          {success ? (
            <FadeIn>
              <div className="text-center space-y-6">
                <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                  <Check size={32} className="text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-foreground">You&apos;re in!</h2>
                <p className="text-muted-foreground">
                  Your referral link is ready. We also sent it to your email.
                </p>

                <Card>
                  <CardContent className="p-4">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">Your referral link</Label>
                    <div className="flex gap-2 mt-2">
                      <Input value={referralLink} readOnly className="font-mono text-sm" />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          navigator.clipboard.writeText(referralLink);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                      >
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Share suggestions */}
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">Quick share</Label>
                    <div className="space-y-2">
                      <Button variant="outline" className="w-full justify-start" asChild>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(`I've been using Bedly for my B&B — it's great for direct bookings. Try it free: ${referralLink}`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle size={16} /> Share on WhatsApp
                        </a>
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => {
                          const subject = encodeURIComponent("Check out Bedly for your B&B");
                          const body = encodeURIComponent(`Hi,\n\nI wanted to share Bedly with you — it's a booking system built for small B&Bs. You can set up a booking page in 15 minutes and start getting direct bookings.\n\nTry it free: ${referralLink}\n\nBest regards`);
                          window.open(`mailto:?subject=${subject}&body=${body}`);
                        }}
                      >
                        <Globe size={16} /> Share via Email
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </FadeIn>
          ) : (
            <>
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-foreground">Join the Partner Program</h2>
                <p className="text-muted-foreground mt-2">Free to join. No commitments. You could be earning by tomorrow.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Your name *</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Maria Rossi" required />
                </div>
                <div className="space-y-2">
                  <Label>Email *</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
                </div>
                <div className="space-y-2">
                  <Label>Website or social <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://yourblog.com" />
                </div>

                {error && (
                  <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
                )}

                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "Creating your link..." : "Get my referral link"}
                </Button>
              </form>
            </>
          )}
        </div>
      </section>

      <MarketingFaq items={PARTNER_FAQ} />

      <MarketingFooter />
    </div>
  );
}
