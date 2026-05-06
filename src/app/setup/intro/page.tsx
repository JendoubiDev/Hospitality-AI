"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Home, Sparkles, Rocket } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";

const INTRO_SEEN_KEY = "bedly:setup:intro-seen";

const PHASES: { icon: typeof Home; titleKey: TranslationKey; descriptionKey: TranslationKey }[] = [
  { icon: Home,     titleKey: "setup.intro.phase1.title", descriptionKey: "setup.intro.phase1.description" },
  { icon: Sparkles, titleKey: "setup.intro.phase2.title", descriptionKey: "setup.intro.phase2.description" },
  { icon: Rocket,   titleKey: "setup.intro.phase3.title", descriptionKey: "setup.intro.phase3.description" },
];

export default function SetupIntroPage() {
  const router = useRouter();
  const { t } = useI18n();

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
            {t("setup.intro.title")}
          </h1>
          <p className="text-muted-foreground text-base">
            {t("setup.intro.subtitle")}
          </p>
        </div>

        <div className="space-y-3">
          {PHASES.map((phase, i) => {
            const Icon = phase.icon;
            return (
              <Card key={phase.titleKey}>
                <CardContent className="p-5 flex items-center gap-4">
                  <div className="flex-shrink-0 h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Icon size={22} className="text-primary" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-muted-foreground">{i + 1}</span>
                      <h2 className="text-base font-semibold text-foreground">{t(phase.titleKey)}</h2>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{t(phase.descriptionKey)}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-3">
          <Button size="lg" className="w-full sm:w-auto px-8" onClick={handleStart}>
            {t("setup.intro.start")}
          </Button>
          <button
            type="button"
            onClick={handleStart}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            {t("setup.intro.skip")}
          </button>
        </div>
      </div>
    </div>
  );
}
