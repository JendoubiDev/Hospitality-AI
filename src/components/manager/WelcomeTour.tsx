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

const STORAGE_KEY = "keystay-welcome-seen";

const slides = [
  {
    icon: Sparkles,
    title: "Welcome to KeyStay!",
    description: "Your all-in-one booking management system. Let's take a quick tour of what you can do.",
    color: "bg-primary/10 text-primary",
  },
  {
    icon: CalendarCheck,
    title: "Manage bookings effortlessly",
    description: "See today's arrivals and departures at a glance. Confirm, check in, and check out guests with one tap.",
    color: "bg-primary/10 text-primary",
  },
  {
    icon: BedDouble,
    title: "Your rooms, your way",
    description: "Add rooms with photos and pricing. Manage availability from the calendar. Guests book directly through your shareable link.",
    color: "bg-primary/10 text-primary",
  },
  {
    icon: BarChart3,
    title: "Everything in one place",
    description: "Messages, tasks, stats, guest CRM, and team management — all from your pocket. Set up takes just 5 minutes.",
    color: "bg-primary/10 text-primary",
  },
];

export default function WelcomeTour() {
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
    if (step < slides.length - 1) {
      setStep(step + 1);
    } else {
      handleClose();
    }
  }

  const current = slides[step];
  const isLast = step === slides.length - 1;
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
          <h2 className="text-xl font-bold text-foreground mb-2">{current.title}</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">{current.description}</p>
        </div>

        {/* Footer */}
        <div className="border-t border-border px-6 py-4">
          {/* Dots */}
          <div className="flex items-center justify-center gap-1.5 mb-4">
            {slides.map((_, i) => (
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
                <ChevronLeft size={16} /> Back
              </Button>
            ) : (
              <Button variant="ghost" onClick={handleClose} className="flex-1 text-muted-foreground">
                Skip
              </Button>
            )}
            <Button onClick={handleNext} className="flex-1">
              {isLast ? "Get started" : <>Next <ChevronRight size={16} /></>}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
