"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Lock, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { BrandStyleOverride } from "@/components/BrandStyleOverride";

import { Step1Upload } from "./_steps/Step1Upload";
import { Step1bSelfie } from "./_steps/Step1bSelfie";
import { Step2Verify } from "./_steps/Step2Verify";
import { Step3Others } from "./_steps/Step3Others";
import { Step4Consent } from "./_steps/Step4Consent";
import { Step5Success } from "./_steps/Step5Success";
import {
  STEP_ORDER,
  type DocFiles,
  type StepId,
  type WizardGuest,
  emptyGuest,
} from "./types";

const VALID_LOCALES = ["en", "it", "de", "fr"] as const;
function isLocale(x: unknown): x is Locale {
  return typeof x === "string" && (VALID_LOCALES as readonly string[]).includes(x);
}

function resolveInitialLocale(bookingId: string): Locale {
  if (typeof window === "undefined") return "en";
  const param = new URLSearchParams(window.location.search).get("lang");
  if (isLocale(param)) return param;
  const stored = window.localStorage.getItem(`guide-locale-${bookingId}`);
  if (isLocale(stored)) return stored;
  const browser = (navigator.language || "en").toLowerCase().split("-")[0];
  return isLocale(browser) ? browser : "en";
}

interface WizardData {
  bookingRef: string;
  propertyName: string;
  expectedHeadcount: number;
  brandColor: string | null;
  complianceLocked: boolean;
}

/**
 * /stay/[bookingId]/check-in — doc-driven check-in wizard.
 *
 * 5 steps. URL `?step=` is the source of truth so browser back / tab close
 * / resume all land on the last completed step. The token is required and
 * validated by the BE on every API call (extract-doc, manifest PATCH).
 */
export default function CheckInWizardPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params.bookingId as string;

  const [data, setData] = useState<WizardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [token, setToken] = useState("");
  const [locale] = useState<Locale>(() =>
    typeof window === "undefined" ? "en" : resolveInitialLocale(bookingId),
  );

  // Wizard form state — guests[0] is the booker, guests[1..N] are
  // additional guests filled in the same session.
  const [guests, setGuests] = useState<WizardGuest[]>([emptyGuest()]);

  // Which guest the current Step1/1b/2 cycle is about. Starts at 0
  // (booker), increments after each Step2 "Continue" when the booking
  // expects more guests. Step3Others then becomes a summary screen
  // before final consent.
  const [currentGuestIndex, setCurrentGuestIndex] = useState(0);

  // Doc photos collected in Step 1, consumed by Step 1b (selfie) which is
  // the one that actually POSTs to extract-doc. Kept in-memory only — no
  // upload until the selfie is in hand, so we can guarantee the de visu
  // check happens before any data hits Storage. Reset between guest cycles.
  const [docFiles, setDocFiles] = useState<DocFiles | null>(null);

  // URL state machine
  const [step, setStep] = useState<StepId>("upload");

  const tt = useMemo(
    () => (key: Parameters<typeof translate>[0]) => translate(key, locale),
    [locale],
  );

  // Load initial booking data + read URL ?step= + token.
  // setState wrapped in requestAnimationFrame so they don't cascade
  // synchronously inside the effect (eslint react-hooks rule).
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const tok = sp.get("token") ?? "";
    const initialStep = sp.get("step");
    requestAnimationFrame(() => {
      if (initialStep && STEP_ORDER.includes(initialStep as StepId)) {
        setStep(initialStep as StepId);
      }
      setToken(tok);
    });
    fetch(`/api/stay/${bookingId}?token=${encodeURIComponent(tok)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        requestAnimationFrame(() => {
          setData({
            bookingRef: d.bookingRef,
            propertyName: d.propertyName,
            expectedHeadcount: d.expectedHeadcount ?? 1,
            brandColor: d.brandColor ?? null,
            complianceLocked: d.complianceLocked === true,
          });
          // Seed wizard with as many empty guests as the booking expects.
          const slots = Math.max(1, d.expectedHeadcount ?? 1);
          setGuests((curr) => {
            const next = [...curr];
            while (next.length < slots) next.push(emptyGuest());
            return next;
          });
        });
      })
      .catch(() => requestAnimationFrame(() => setError(true)))
      .finally(() => requestAnimationFrame(() => setLoading(false)));
  }, [bookingId]);

  // Keep URL `?step=` in sync with state so refresh + back/forward work.
  const goToStep = useCallback(
    (next: StepId) => {
      setStep(next);
      if (typeof window === "undefined") return;
      const url = new URL(window.location.href);
      url.searchParams.set("step", next);
      window.history.replaceState(null, "", url.toString());
    },
    [],
  );

  // Loading skeleton
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  // Error: token invalid or booking not found
  if (error || !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Card className="max-w-sm w-full">
          <CardContent className="py-12 text-center space-y-3">
            <AlertCircle size={40} className="mx-auto text-muted-foreground" />
            <h2 className="font-semibold text-foreground text-lg">
              {tt("guide.notFound.title")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {tt("guide.notFound.body")}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Edit-window lock (#241): compliance already submitted, no edits allowed.
  if (data.complianceLocked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6" data-bedly-brand="1">
        <BrandStyleOverride color={data.brandColor} />
        <Card className="max-w-md w-full">
          <CardContent className="py-12 text-center space-y-4">
            <Lock size={40} className="mx-auto text-muted-foreground" />
            <h2 className="font-semibold text-foreground text-lg">
              {tt("wizard.locked.title")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {tt("wizard.locked.body")}
            </p>
            <Button
              variant="outline"
              onClick={() => router.push(`/stay/${bookingId}?token=${encodeURIComponent(token)}`)}
            >
              {tt("guide.contact.title")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const stepIndex = STEP_ORDER.indexOf(step);
  const progressPercent = ((stepIndex + 1) / STEP_ORDER.length) * 100;

  return (
    <div className="min-h-screen bg-background" data-bedly-brand="1">
      <BrandStyleOverride color={data.brandColor} />
      <div className="mx-auto max-w-2xl px-4 py-6 space-y-4">
        {/* Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {tt("wizard.progress")
                .replace("{n}", String(stepIndex + 1))
                .replace("{total}", String(STEP_ORDER.length))}
            </p>
            {(data.expectedHeadcount ?? 1) > 1 && (step === "upload" || step === "selfie" || step === "verify") && (
              <p className="text-xs font-medium text-primary">
                {tt("wizard.step3.guestOf")
                  .replace("{n}", String(currentGuestIndex + 1))
                  .replace("{total}", String(data.expectedHeadcount ?? 1))}
              </p>
            )}
          </div>
          <Progress value={progressPercent} />
        </div>

        {/* Step renderer */}
        {step === "upload" && (
          <Step1Upload
            bookingId={bookingId}
            token={token}
            locale={locale}
            tt={tt}
            initial={docFiles}
            onContinue={(files) => {
              setDocFiles(files);
              goToStep("selfie");
            }}
          />
        )}

        {step === "selfie" && (
          docFiles ? (
            <Step1bSelfie
              bookingId={bookingId}
              token={token}
              locale={locale}
              tt={tt}
              docFiles={docFiles}
              guestId={guests[currentGuestIndex]?.id}
              onBack={() => goToStep("upload")}
              onCompleted={(guest, faceVerdict) => {
                setGuests((curr) => {
                  const next = [...curr];
                  next[currentGuestIndex] = guest;
                  return next;
                });
                // faceVerdict "fail" leaves face_verified=false server-side;
                // the host can manually approve from the dashboard. We
                // advance to verify in either case so the guest can edit.
                void faceVerdict;
                goToStep("verify");
              }}
            />
          ) : (
            // Refreshed on selfie step — File handles are gone. Bounce
            // the user back to upload so they re-pick the document.
            <Step1Upload
              bookingId={bookingId}
              token={token}
              locale={locale}
              tt={tt}
              initial={null}
              onContinue={(files) => {
                setDocFiles(files);
                goToStep("selfie");
              }}
            />
          )
        )}

        {step === "verify" && (
          <Step2Verify
            locale={locale}
            tt={tt}
            guest={guests[currentGuestIndex] ?? emptyGuest()}
            onChange={(g) =>
              setGuests((curr) => {
                const next = [...curr];
                next[currentGuestIndex] = g;
                return next;
              })
            }
            onBack={() => goToStep(docFiles ? "selfie" : "upload")}
            onContinue={() => {
              const totalGuests = data.expectedHeadcount ?? 1;
              if (currentGuestIndex + 1 < totalGuests) {
                // Cycle to the next guest: clear docFiles, increment
                // index, jump back to Step 1 for the next guest's doc.
                toast.info(
                  tt("wizard.step3.guestDone")
                    .replace("{n}", String(currentGuestIndex + 1))
                    .replace("{next}", String(currentGuestIndex + 2)),
                );
                setDocFiles(null);
                setCurrentGuestIndex((i) => i + 1);
                goToStep("upload");
              } else if (totalGuests > 1) {
                goToStep("others");
              } else {
                goToStep("consent");
              }
            }}
          />
        )}

        {step === "others" && (
          <Step3Others
            tt={tt}
            guests={guests}
            expectedHeadcount={data.expectedHeadcount ?? 1}
            onEditGuest={(idx) => {
              setCurrentGuestIndex(idx);
              goToStep("verify");
            }}
            onBack={() => goToStep("verify")}
            onContinue={() => goToStep("consent")}
          />
        )}

        {step === "consent" && (
          <Step4Consent
            bookingId={bookingId}
            token={token}
            tt={tt}
            guests={guests}
            onBack={() =>
              goToStep((data.expectedHeadcount ?? 1) > 1 ? "others" : "verify")
            }
            onSubmitted={() => goToStep("success")}
          />
        )}

        {step === "success" && (
          <Step5Success
            bookingId={bookingId}
            token={token}
            tt={tt}
          />
        )}

        {/* Privacy footnote on doc-collection steps. */}
        {(step === "upload" || step === "selfie") && (
          <Alert>
            <AlertTitle className="text-xs font-medium uppercase tracking-wider">
              {tt("manifest.title")}
            </AlertTitle>
            <AlertDescription className="text-xs">
              {tt("wizard.step1.privacy")}
            </AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}
