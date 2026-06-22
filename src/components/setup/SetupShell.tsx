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
import LanguageSwitcher from "@/components/manager/LanguageSwitcher";
import { useI18n } from "@/lib/i18n/context";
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

// 6 concrete wizard steps grouped into 4 user-facing chapters for the
// topbar progress bar. Keep this in sync with SetupPage's step indices.
// Step 5 (payments) is its own chapter — it follows property creation
// and the host's mental model treats it as a separate ceremony.
const CHAPTERS: readonly { steps: readonly number[] }[] = [
  { steps: [0, 1] },
  { steps: [2] },
  { steps: [3, 4] },
  { steps: [5] },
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
  // T15: payments step renders its own primary action (the value
  // depends on radio selection — "Continue" vs. "Open Stripe"), so we
  // suppress the shell's footer buttons when this is true.
  hideFooterActions?: boolean;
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
  hideFooterActions = false,
}: Props) {
  const router = useRouter();
  const { t } = useI18n();

  // Built per-render so locale changes are picked up by the aria-label.
  const chapterLabels = [
    t("setup.shell.chapter1"),
    t("setup.shell.chapter2"),
    t("setup.shell.chapter3"),
    t("setup.shell.chapter4"),
  ];

  const handleSaveAndExit = () => {
    onSaveDraft();
    toast.success(t("setup.shell.progressSaved"));
    // Existing hosts reach /setup from the dashboard ("Aggiungi struttura",
    // which appends ?return=manager) — send them back there. First-time
    // onboarding has no param and lands on the marketing home as before.
    // Read from the URL in the handler (not useSearchParams) to avoid a
    // render-time CSR bailout on this otherwise-static shell.
    const returnTo =
      new URLSearchParams(window.location.search).get("return") === "manager"
        ? "/manager/home"
        : "/";
    router.push(returnTo);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="shrink-0">
        <div className="flex items-center justify-between px-6 lg:px-12 h-16">
          <Link href="/" aria-label="Bedly home" className="flex items-center">
            <LogoFull />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Button variant="ghost" size="sm" asChild>
              <Link href="/help">{t("setup.shell.questions")}</Link>
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm">{t("setup.shell.saveExit")}</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("setup.shell.saveExitTitle")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("setup.shell.saveExitDescription")}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("setup.shell.keepGoing")}</AlertDialogCancel>
                  <AlertDialogAction onClick={handleSaveAndExit}>
                    {t("setup.shell.saveExit")}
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
          aria-valuemax={6}
          aria-label={t("setup.shell.stepOf").replace("{n}", String(step + 1))}
        >
          {CHAPTERS.map((chapter, i) => {
            const fill = chapterProgressFor(step, i);
            return (
              <div
                key={chapterLabels[i]}
                className="h-1 flex-1 bg-border overflow-hidden"
                aria-label={`${chapterLabels[i]} — ${Math.round(fill * 100)}%`}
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

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 lg:px-12 py-10 lg:py-20 grid lg:grid-cols-2 gap-10 lg:gap-20 items-start">
        <div className="space-y-6 lg:sticky lg:top-28">
          <p className="text-sm font-semibold text-muted-foreground tracking-wide">
            {stepLabel}
          </p>
          <h1 className="text-4xl lg:text-5xl font-bold tracking-tight leading-none text-foreground">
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
            <Button variant="ghost" onClick={onBack}>← {t("setup.shell.back")}</Button>
          ) : (
            <div />
          )}
          {hideFooterActions ? (
            // T15: payments step renders its own primary action inline
            // because the button label/handler depends on the radio
            // selection. We still keep the back slot above so locale
            // and Save & exit remain reachable from the header.
            <div />
          ) : isFinalStep ? (
            <Button size="lg" onClick={onSubmit} disabled={submitting}>
              {submitting ? (
                <>
                  <Spinner className="h-5 w-5" /> {t("setup.shell.creating")}
                </>
              ) : (
                <>
                  <Rocket size={16} /> {t("setup.shell.goLive")}
                </>
              )}
            </Button>
          ) : (
            <Button size="lg" disabled={!canContinue} onClick={onContinue}>
              {t("setup.shell.continue")}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
