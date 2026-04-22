"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LogoFull } from "@/components/Logo";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

// 5 concrete wizard steps grouped into 3 user-facing chapters for the
// topbar progress bar. Keep this in sync with SetupPage's step indices.
const CHAPTERS: readonly { label: string; steps: readonly number[] }[] = [
  { label: "About your place", steps: [0, 1] },
  { label: "Rooms & pricing", steps: [2] },
  { label: "Extras & launch", steps: [3, 4] },
];

// Fractional fill of chapter N when the user is on the given step.
// Uses a 0.5-centered offset so each step produces a visible, distinct
// fill (never 0% or 100% while you're inside the chapter), which reads
// as forward motion between steps within the same chapter.
function chapterProgressFor(step: number, chapterIdx: number): number {
  const chapter = CHAPTERS[chapterIdx];
  const idx = chapter.steps.indexOf(step);
  if (idx >= 0) return (idx + 0.5) / chapter.steps.length;
  const lastStep = chapter.steps[chapter.steps.length - 1];
  return step > lastStep ? 1 : 0;
}

interface Props {
  step: number;
  stepLabel: string;
  title: ReactNode;
  description: string;
  children: ReactNode;
  canContinue: boolean;
  onContinue: () => void;
  onBack?: () => void;
  isFinalStep?: boolean;
  onSubmit?: () => void;
  submitting?: boolean;
  submitError?: string | null;
  // Caller persists the wizard state; we just fire the UX around it.
  onSaveDraft: () => void;
}

export default function SetupShell({
  step,
  stepLabel,
  title,
  description,
  children,
  canContinue,
  onContinue,
  onBack,
  isFinalStep,
  onSubmit,
  submitting,
  submitError,
  onSaveDraft,
}: Props) {
  const router = useRouter();

  const handleSaveAndExit = () => {
    onSaveDraft();
    toast.success("Progress saved — pick up anytime from your dashboard");
    router.push("/");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="shrink-0">
        <div className="flex items-center justify-between px-6 lg:px-12 h-[72px]">
          <Link href="/" aria-label="Bedly home" className="flex items-center">
            <LogoFull />
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/help">Questions?</Link>
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm">Save & exit</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Save and exit?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Your progress will be saved and you can pick up right
                    where you left off the next time you sign in.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep going</AlertDialogCancel>
                  <AlertDialogAction onClick={handleSaveAndExit}>
                    Save & exit
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
        <div
          className="flex gap-1.5"
          role="progressbar"
          aria-valuenow={step + 1}
          aria-valuemin={1}
          aria-valuemax={5}
          aria-label={`Step ${step + 1} of 5`}
        >
          {CHAPTERS.map((chapter, i) => {
            const fill = chapterProgressFor(step, i);
            return (
              <div
                key={chapter.label}
                className="h-[3px] flex-1 bg-border overflow-hidden"
                aria-label={`${chapter.label} — ${Math.round(fill * 100)}%`}
              >
                <div
                  className="h-full bg-foreground transition-all duration-300"
                  style={{ width: `${fill * 100}%` }}
                />
              </div>
            );
          })}
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-6 lg:px-12 py-10 lg:py-20 grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-10 lg:gap-20 items-start">
        <div className="space-y-6 lg:sticky lg:top-28">
          <p className="text-sm font-semibold text-muted-foreground tracking-wide">
            {stepLabel}
          </p>
          <h1 className="text-4xl lg:text-5xl font-bold tracking-tight leading-[1.05] text-foreground">
            {title}
          </h1>
          <p className="text-base lg:text-lg text-muted-foreground leading-relaxed max-w-md">
            {description}
          </p>
        </div>
        <div className="space-y-4">
          {children}
          {submitError && (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}
        </div>
      </main>

      <footer className="sticky bottom-0 border-t border-border bg-background shrink-0">
        <div className="flex items-center justify-between px-6 lg:px-12 py-4">
          {onBack ? (
            <Button variant="ghost" onClick={onBack}>← Back</Button>
          ) : (
            <div />
          )}
          {isFinalStep ? (
            <Button size="lg" onClick={onSubmit} disabled={submitting}>
              {submitting ? (
                <>
                  <Spinner className="h-5 w-5" /> Creating…
                </>
              ) : (
                <>
                  <Rocket size={16} /> Go Live
                </>
              )}
            </Button>
          ) : (
            <Button size="lg" disabled={!canContinue} onClick={onContinue}>
              Continue
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
