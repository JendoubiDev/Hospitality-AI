"use client";

// PROTOTYPE — Airbnb-style chrome on the Type picker step of the setup wizard.
// Goal: validate the calm/narrative visual language (big typography, left-narrative
// + right-interactive, segmented footer progress) before committing to the
// full flow rewrite. Lives at /setup/prototype; the real wizard at /setup is
// untouched so we can compare side-by-side.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LogoFull } from "@/components/Logo";
import PropertyTypePicker from "@/components/setup/PropertyTypePicker";
import type { PropertyType, BookingModel } from "@/lib/supabase/types";

const CHAPTERS = ["About your place", "Rooms & pricing", "Extras & launch"] as const;
const CURRENT_CHAPTER_INDEX = 0;
// Fractional progress within the current chapter (0 = just started, 1 = chapter complete)
const CHAPTER_PROGRESS = 0.4;

export default function SetupPrototype() {
  const router = useRouter();
  const [type, setType] = useState<PropertyType | null>(null);
  const [model, setModel] = useState<BookingModel | null>(null);
  const canContinue = type !== null && model !== null;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Persistent top chrome */}
      <header className="flex items-center justify-between px-6 lg:px-12 h-[72px] border-b border-border shrink-0">
        <Link href="/" aria-label="Bedly home" className="flex items-center">
          <LogoFull />
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/help">Questions?</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/setup">Save & exit</Link>
          </Button>
        </div>
      </header>

      {/* Main — two-column on desktop, stacked on mobile */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-6 lg:px-12 py-10 lg:py-20 grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-10 lg:gap-20 items-start">
        {/* Left — narrative */}
        <div className="space-y-6 lg:sticky lg:top-28">
          <p className="text-sm font-semibold text-muted-foreground tracking-wide">
            Step 1 · {CHAPTERS[CURRENT_CHAPTER_INDEX]}
          </p>
          <h1 className="text-4xl lg:text-5xl font-bold tracking-tight leading-[1.05] text-foreground">
            Tell us about<br />your place
          </h1>
          <p className="text-base lg:text-lg text-muted-foreground leading-relaxed max-w-md">
            Pick the category that matches best. We&apos;ll also ask whether
            you rent the place whole or room by room — your answer shapes
            the rest of the setup.
          </p>
        </div>

        {/* Right — interactive */}
        <div>
          <PropertyTypePicker
            selectedType={type}
            selectedModel={model}
            onChange={(t, m) => {
              setType(t);
              setModel(m);
            }}
          />
        </div>
      </main>

      {/* Persistent bottom chrome — segmented progress + nav */}
      <footer className="sticky bottom-0 border-t border-border bg-background shrink-0">
        <div className="flex gap-1.5 px-6 lg:px-12 pt-4">
          {CHAPTERS.map((chapter, i) => {
            const fill =
              i < CURRENT_CHAPTER_INDEX ? 1 : i === CURRENT_CHAPTER_INDEX ? CHAPTER_PROGRESS : 0;
            return (
              <div
                key={chapter}
                className="h-1 flex-1 rounded-full bg-border overflow-hidden"
                aria-label={`${chapter} — ${Math.round(fill * 100)}%`}
              >
                <div
                  className="h-full bg-foreground rounded-full transition-all duration-300"
                  style={{ width: `${fill * 100}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between px-6 lg:px-12 py-4">
          <Button variant="ghost" asChild>
            <Link href="/setup">← Back</Link>
          </Button>
          <Button
            disabled={!canContinue}
            onClick={() => router.push("/setup")}
            size="lg"
          >
            Continue
          </Button>
        </div>
      </footer>
    </div>
  );
}
