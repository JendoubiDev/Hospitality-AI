"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Home, Sparkles, Rocket } from "lucide-react";

const INTRO_SEEN_KEY = "bedly:setup:intro-seen";

const PHASES = [
  {
    icon: Home,
    title: "Tell us about your property",
    description: "Type, location, capacity — the basics so we can set things up.",
  },
  {
    icon: Sparkles,
    title: "Make it shine",
    description: "Photos, titles, descriptions. We'll help you write them with AI.",
  },
  {
    icon: Rocket,
    title: "Go live",
    description: "Set pricing, review, publish. Share your booking link anywhere.",
  },
];

export default function SetupIntroPage() {
  const router = useRouter();

  const handleStart = () => {
    try {
      localStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      /* private mode / disabled storage — noop */
    }
    router.push("/setup");
  };

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-6">
      <div className="w-full max-w-2xl space-y-10">
        <div className="text-center space-y-3">
          <h1 className="text-3xl lg:text-4xl font-bold text-foreground tracking-tight">
            Getting started is simple
          </h1>
          <p className="text-muted-foreground text-base">
            Three phases. You can save progress and come back any time.
          </p>
        </div>

        <div className="space-y-3">
          {PHASES.map((phase, i) => {
            const Icon = phase.icon;
            return (
              <Card key={phase.title}>
                <CardContent className="p-5 flex items-center gap-4">
                  <div className="flex-shrink-0 h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Icon size={22} className="text-primary" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-muted-foreground">{i + 1}</span>
                      <h2 className="text-base font-semibold text-foreground">{phase.title}</h2>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{phase.description}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-3">
          <Button size="lg" className="w-full sm:w-auto px-8" onClick={handleStart}>
            Let&apos;s start
          </Button>
          <button
            type="button"
            onClick={handleStart}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Skip intro
          </button>
        </div>
      </div>
    </div>
  );
}
