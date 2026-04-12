"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LogoFull } from "@/components/Logo";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Copy, Share2, DollarSign, Users, Repeat } from "lucide-react";

export default function PartnersPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [refCode, setRefCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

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

  const referralLink = `${typeof window !== "undefined" ? window.location.origin : ""}/signup?ref=${refCode}`;

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-6xl px-6 flex items-center justify-between h-16">
          <a href="/bedly"><LogoFull /></a>
          <Button size="sm" asChild>
            <a href="#join">Become a partner</a>
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:pt-28 lg:pb-20">
        <div className="max-w-2xl">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-foreground tracking-tight leading-[1.08]">
            Earn 20% for every B&B you refer
          </h1>
          <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-lg">
            Join the Bedly Partner Program. Share your unique link, help B&B owners get more direct bookings, and earn recurring commissions for 12 months.
          </p>
          <div className="mt-10">
            <Button size="lg" asChild>
              <a href="#join">Join the program <ArrowRight size={16} /></a>
            </Button>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-muted/50">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <p className="text-sm font-semibold text-primary mb-3">How it works</p>
          <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-16">
            Three steps to earning
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {[
              { icon: Share2, step: "01", title: "Sign up & get your link", desc: "Fill out a quick form. You'll receive your unique referral link by email — no account needed." },
              { icon: Users, step: "02", title: "Share with B&B owners", desc: "Recommend Bedly to B&B owners via your blog, social media, email, or in person. Use your link." },
              { icon: DollarSign, step: "03", title: "Earn 20% every month", desc: "When a referral subscribes to Pro or Business, you earn 20% of their plan — every month for 12 months." },
            ].map((s) => (
              <div key={s.step}>
                <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                  <s.icon size={24} className="text-primary" />
                </div>
                <span className="text-sm font-bold text-primary">{s.step}</span>
                <h3 className="text-xl font-bold text-foreground mt-2 mb-2">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Earnings */}
      <section className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <p className="text-sm font-semibold text-primary mb-3">Earnings</p>
            <h2 className="text-3xl lg:text-4xl font-extrabold text-foreground tracking-tight mb-6">
              How much can you earn?
            </h2>
            <p className="text-base text-muted-foreground leading-relaxed">
              You earn 20% of the monthly subscription for every B&B that signs up through your link. Commissions are paid for 12 months per referral.
            </p>
          </div>
          <div className="space-y-4">
            {[
              { referrals: "5 referrals", plan: "Pro (€29/mo)", monthly: "€29", annual: "€348" },
              { referrals: "10 referrals", plan: "Pro (€29/mo)", monthly: "€58", annual: "€696" },
              { referrals: "5 referrals", plan: "Business (€59/mo)", monthly: "€59", annual: "€708" },
              { referrals: "10 referrals", plan: "Mix", monthly: "€87", annual: "€1,044" },
            ].map((e) => (
              <div key={e.referrals + e.plan} className="flex items-center justify-between rounded-xl border border-border p-4">
                <div>
                  <div className="font-semibold text-foreground">{e.referrals}</div>
                  <div className="text-sm text-muted-foreground">{e.plan}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-muted-foreground">{e.monthly}/mo</div>
                  <div className="text-lg font-bold text-primary">{e.annual}/year</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Signup form */}
      <section id="join" className="bg-muted/50 scroll-mt-20">
        <div className="mx-auto max-w-xl px-6 py-20 lg:py-28">
          {success ? (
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
            </div>
          ) : (
            <>
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-foreground">Join the Partner Program</h2>
                <p className="text-muted-foreground mt-2">Free to join. Start earning in minutes.</p>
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

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-6 py-20 lg:py-28">
        <h2 className="text-2xl font-bold text-foreground mb-8">Frequently asked questions</h2>
        <div className="space-y-6">
          {[
            { q: "How much can I earn?", a: "20% of the referred B&B's monthly plan, for 12 months. A single Pro referral earns you €69.60 over a year." },
            { q: "When do I get paid?", a: "Monthly, by bank transfer, once your balance reaches €50." },
            { q: "Is there a limit on referrals?", a: "No limit. The more you refer, the more you earn." },
            { q: "What if a referral cancels?", a: "Your commission stops when they cancel their subscription." },
            { q: "Do I need a website?", a: "No. You can share your link via WhatsApp, email, social media, or in person." },
          ].map((f) => (
            <div key={f.q}>
              <h3 className="font-semibold text-foreground mb-1">{f.q}</h3>
              <p className="text-sm text-muted-foreground">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">&copy; {new Date().getFullYear()} Bedly. All rights reserved.</p>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <a href="/privacy" className="hover:text-foreground">Privacy</a>
              <a href="/terms" className="hover:text-foreground">Terms</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
