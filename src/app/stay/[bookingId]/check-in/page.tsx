"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Lock, AlertCircle, CheckCircle2 } from "lucide-react";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { BrandStyleOverride } from "@/components/BrandStyleOverride";

import { Step1Upload } from "./_steps/Step1Upload";
import { Step1bSelfie } from "./_steps/Step1bSelfie";
import { PhoneHandoff } from "./_steps/PhoneHandoff";
import { Step2Verify } from "./_steps/Step2Verify";
import { Step3Others } from "./_steps/Step3Others";
import { Step4Consent } from "./_steps/Step4Consent";
import { Step5Save } from "./_steps/Step5Save";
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

interface ManifestGuestRow {
  id: string;
  isMinor: boolean;
  email: string;
  firstName: string;
  lastName: string;
  sex: string;
  birthDate: string;
  nationality: string;
  birthPlaceCountry: string;
  residenceCountry: string;
  docType: string;
  docNumber: string;
  docIssuingCountry: string;
  documentId: string | null;
}

interface WizardData {
  bookingRef: string;
  propertyName: string;
  expectedHeadcount: number;
  brandColor: string | null;
  complianceLocked: boolean;
  precheckinCompleted: boolean;
  precheckinCompletedAt: string | null;
  manifestGuests: ManifestGuestRow[];
}

function manifestRowToWizardGuest(row: ManifestGuestRow): WizardGuest {
  const g = emptyGuest();
  g.id = row.id;
  g.isMinor = row.isMinor;
  g.firstName = row.firstName;
  g.lastName = row.lastName;
  g.sex = (row.sex === "M" || row.sex === "F" ? row.sex : "") as "M" | "F" | "";
  g.birthDate = row.birthDate;
  g.nationality = row.nationality;
  g.birthPlaceCountry = row.birthPlaceCountry;
  g.residenceCountry = row.residenceCountry;
  const allowedDocTypes = ["passport", "identity_card", "drivers_license", "residence_permit"] as const;
  g.docType = (allowedDocTypes as readonly string[]).includes(row.docType)
    ? (row.docType as WizardGuest["docType"])
    : "";
  g.docNumber = row.docNumber;
  g.docIssuingCountry = row.docIssuingCountry;
  g.email = row.email;
  g.documentId = row.documentId;
  return g;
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

  // Edit mode: when the guest has already completed the wizard (precheckin
  // marker set on the booking row), default to a summary screen. They can
  // click "Modifica" to re-enter the wizard pre-filled from the persisted
  // booking_guests rows, starting at the verify step.
  const [editMode, setEditMode] = useState(false);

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

  // Raw video blobs captured during the selfie step — one entry per guest.
  // Forwarded to Step5Save for upload to Supabase Storage.
  const [videoBlobs, setVideoBlobs] = useState<Blob[]>([]);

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
    // ?manage=guests used to open the wizard on the in-wizard Share step.
    // Companion management is now a dedicated route — redirect there.
    const manageMode = sp.get("manage") === "guests";
    if (manageMode) {
      router.replace(`/stay/${bookingId}/guests?token=${encodeURIComponent(tok)}`);
      return;
    }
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
            precheckinCompleted: d.precheckinCompleted === true,
            precheckinCompletedAt: d.precheckinCompletedAt ?? null,
            manifestGuests: Array.isArray(d.manifestGuests) ? d.manifestGuests : [],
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
  }, [bookingId, router]);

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

  // Already-completed screen: precheckin_completed_at is set on the booking
  // row but the host hasn't filed the Alloggiati submission yet. Show a
  // summary of the guests already registered; "Modifica" enters the wizard
  // pre-filled at the verify step.
  if (data.precheckinCompleted && !editMode) {
    const completedAt = data.precheckinCompletedAt
      ? new Date(data.precheckinCompletedAt).toLocaleDateString(locale, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : null;
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6" data-bedly-brand="1">
        <BrandStyleOverride color={data.brandColor} />
        <Card className="max-w-md w-full">
          <CardContent className="py-12 text-center space-y-5">
            <CheckCircle2 size={40} className="mx-auto text-primary" />
            <div className="space-y-1">
              <h2 className="font-semibold text-foreground text-lg">
                {tt("wizard.alreadyCompleted.title")}
              </h2>
              {completedAt && (
                <p className="text-sm text-muted-foreground">
                  {tt("wizard.alreadyCompleted.subtitle").replace("{date}", completedAt)}
                </p>
              )}
            </div>
            {data.manifestGuests.length > 0 && (
              <div className="text-left space-y-2 border-t border-border pt-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  {tt("wizard.alreadyCompleted.guestsRegistered")}
                </p>
                <ul className="space-y-1.5">
                  {data.manifestGuests.map((g) => (
                    <li key={g.id} className="flex items-center gap-2 text-sm text-foreground">
                      <CheckCircle2 size={14} className="text-primary shrink-0" />
                      <span className="truncate">
                        {g.firstName || g.lastName
                          ? `${g.firstName} ${g.lastName}`.trim()
                          : g.email || "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="space-y-2">
              <Button
                className="w-full"
                onClick={() => {
                  const prefilled = data.manifestGuests.length > 0
                    ? data.manifestGuests.map(manifestRowToWizardGuest)
                    : [emptyGuest()];
                  setGuests(prefilled);
                  setEditMode(true);
                  goToStep("verify");
                }}
              >
                {tt("wizard.alreadyCompleted.editButton")}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => router.push(`/stay/${bookingId}?token=${encodeURIComponent(token)}`)}
              >
                {tt("wizard.alreadyCompleted.backToPortal")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Progress counter shows only the interactive steps the user actually
  // works through — save/success are transitional system screens.
  // Share is no longer a wizard step; multi-guest bookings hand off to
  // the /stay/[id]/guests dashboard after consent. Everything past
  // consent reads as 100% so the bar lands on "done" the moment the user
  // finishes their last input.
  const isMultiGuest = (data.expectedHeadcount ?? 1) > 1;
  const visibleSteps: StepId[] = ["upload", "selfie", "verify", "consent"];
  const isSystemStep = step === "save" || step === "success";
  const visibleIndex = isSystemStep
    ? visibleSteps.length - 1
    : Math.max(0, visibleSteps.indexOf(step));
  const progressPercent = isSystemStep
    ? 100
    : ((visibleIndex + 1) / visibleSteps.length) * 100;

  return (
    <div className="min-h-screen bg-background" data-bedly-brand="1">
      <BrandStyleOverride color={data.brandColor} />
      <div className="mx-auto max-w-2xl px-4 py-6 space-y-4">
        {/* Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {isSystemStep
                ? tt("wizard.progressFinishing")
                : tt("wizard.progress")
                    .replace("{n}", String(visibleIndex + 1))
                    .replace("{total}", String(visibleSteps.length))}
            </p>
            {isMultiGuest && (step === "upload" || step === "selfie" || step === "verify") && (
              <p className="text-xs font-medium text-primary">
                {tt("wizard.step3.guestOf")
                  .replace("{n}", String(currentGuestIndex + 1))
                  .replace("{total}", String(data.expectedHeadcount ?? 1))}
              </p>
            )}
          </div>
          <Progress value={progressPercent} />
        </div>

        {/* Desktop → phone handoff (QR). Only on the first step. */}
        {step === "upload" && <PhoneHandoff bookingId={bookingId} tt={tt} />}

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

        {step === "selfie" && docFiles && (
          // Step1bSelfie: in-app video camera (live preview + 3s recording).
          // Sends doc photos + extracted JPEG frame to extract-doc (OCR +
          // Didit passive liveness + face match). Video blob is stored
          // separately in Step5Save so the wizard can upload it to Storage.
          <Step1bSelfie
            bookingId={bookingId}
            token={token}
            locale={locale}
            tt={tt}
            docFiles={docFiles}
            guestId={guests[currentGuestIndex]?.id}
            onBack={() => goToStep("upload")}
            onCompleted={(guest, verification, videoBlob) => {
              setGuests((curr) => {
                const next = [...curr];
                // Attach verification scores to the guest so manifest PATCH can
                // persist them on the booking_guests row after it's created.
                next[currentGuestIndex] = { ...guest, verification: verification ?? null };
                return next;
              });
              if (videoBlob && videoBlob.size > 0) {
                setVideoBlobs((curr) => [...curr, videoBlob]);
              }
              goToStep("verify");
            }}
          />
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
            onBack={() => {
              if (editMode) {
                // No upload/selfie history in edit mode — bounce back to the
                // summary screen instead of forcing the user to re-upload.
                setEditMode(false);
                goToStep("upload");
                return;
              }
              goToStep(docFiles ? "selfie" : "upload");
            }}
            onContinue={() => {
              // Booker completes their own doc then goes straight to consent.
              // Additional guests submit independently via their own
              // /guest-doc/[token] link — companion management now happens on
              // the /stay/[id]/guests dashboard, not in the wizard.
              goToStep("consent");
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
            locale={locale}
            tt={tt}
            guests={guests}
            expectedHeadcount={data.expectedHeadcount ?? 1}
            docFront={docFiles?.front ?? null}
            selfieBlob={videoBlobs[0] ?? null}
            onBack={() => goToStep("verify")}
            onSubmitted={() => {
              // Multi-guest bookings now hand off to the dedicated
              // /stay/[id]/guests dashboard for companion link sharing,
              // instead of the legacy in-wizard Share step.
              const expectedHeadcount = data?.expectedHeadcount ?? 1;
              if (expectedHeadcount > 1) {
                router.push(`/stay/${bookingId}/guests?token=${encodeURIComponent(token)}`);
                return;
              }
              // Edit mode: docs and selfie were already uploaded in the first
              // pass. Skip Step5Save (no blobs to upload) and go straight to
              // success. The manifest PATCH itself already upserted the rows.
              goToStep(editMode || !docFiles ? "success" : "save");
            }}
          />
        )}

        {step === "save" && (
          <Step5Save
            bookingId={bookingId}
            token={token}
            tt={tt}
            docFiles={docFiles}
            videoBlobs={videoBlobs}
            onCompleted={() => goToStep("success")}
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
