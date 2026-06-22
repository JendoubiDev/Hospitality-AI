"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  CalendarCheck,
  BedDouble,
  BarChart3,
  Sparkles,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { useUnitLexicon } from "@/lib/i18n/use-unit-lexicon";

const STORAGE_KEY = "bedly-welcome-seen";

const slideConfig = [
  { icon: Sparkles, titleKey: "welcome.title1" as const, descKey: "welcome.desc1" as const, color: "bg-primary/10 text-primary" },
  { icon: CalendarCheck, titleKey: "welcome.title2" as const, descKey: "welcome.desc2" as const, color: "bg-primary/10 text-primary" },
  { icon: BedDouble, titleKey: "welcome.title3" as const, descKey: "welcome.desc3" as const, color: "bg-primary/10 text-primary" },
  { icon: BarChart3, titleKey: "welcome.title4" as const, descKey: "welcome.desc4" as const, color: "bg-primary/10 text-primary" },
];

export default function WelcomeTour() {
  const { t } = useI18n();
  const { tu } = useUnitLexicon();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const seen = localStorage.getItem(STORAGE_KEY);
    if (!seen) {
      const timer = setTimeout(() => setOpen(true), 800);
      return () => clearTimeout(timer);
    }
  }, []);

  function handleClose() {
    localStorage.setItem(STORAGE_KEY, "true");
    setOpen(false);
  }

  function handleNext() {
    if (step < slideConfig.length - 1) {
      setStep(step + 1);
    } else {
      handleClose();
    }
  }

  const current = slideConfig[step];
  const isLast = step === slideConfig.length - 1;
  const Icon = current.icon;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose(); }}>
      <DialogContent className="max-w-sm p-0 overflow-hidden [&>button:last-of-type]:hidden">
        <div className="flex flex-col items-center text-center px-8 pt-10 pb-6">
          {/* Icon */}
          <div className={cn("h-16 w-16 rounded-2xl flex items-center justify-center mb-6", current.color)}>
            <Icon size={28} />
          </div>

          {/* Content */}
          <h2 className="text-xl font-bold text-foreground mb-2">{tu(current.titleKey)}</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">{tu(current.descKey)}</p>
        </div>

        {/* Footer */}
        <div className="border-t border-border px-6 py-4">
          {/* Dots */}
          <div className="flex items-center justify-center gap-1.5 mb-4">
            {slideConfig.map((_, i) => (
              <div
                key={i}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === step ? "w-6 bg-primary" : "w-1.5 bg-border"
                )}
              />
            ))}
          </div>

          {/* Buttons */}
          <div className="flex gap-2">
            {step > 0 ? (
              <Button variant="outline" onClick={() => setStep(step - 1)} className="flex-1">
                <ChevronLeft size={16} /> {t("welcome.back")}
              </Button>
            ) : (
              <Button variant="ghost" onClick={handleClose} className="flex-1 text-muted-foreground">
                {t("welcome.skip")}
              </Button>
            )}
            <Button onClick={handleNext} className="flex-1">
              {isLast ? t("welcome.getStarted") : <>{t("welcome.next")} <ChevronRight size={16} /></>}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
