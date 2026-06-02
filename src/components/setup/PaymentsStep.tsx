"use client";

// T15 of the Stripe Connect host-account refactor.
//
// Replaces the legacy per-property `POST /api/stripe/connect/create-account`
// flow (gone since T14). The wizard now reuses the host's existing
// Connect accounts when possible:
//
//   - 0 accounts → single CTA "Configure payments" → opens Stripe
//     Express onboarding in a new tab → polls /api/stripe/connect/accounts
//     every 4s until charges_enabled=true → auto-attaches the fresh
//     account to the current property and advances the wizard.
//
//   - 1+ accounts → radio list of existing accounts (default = first
//     charges_enabled, fallback = first), plus a "Create a new account
//     for this property" option that funnels into the same create
//     flow above.
//
// All UI uses DS components — Card, Button, RadioGroup, Dialog, Input,
// Label, Badge, Skeleton, Alert — matching the patterns established in
// T14's `manager/settings/payouts/page.tsx`.

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Banknote, ExternalLink, Plus, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useI18n } from "@/lib/i18n/context";

// Mirror of the row shape returned by /api/stripe/connect/accounts. We
// only project the columns the wizard actually renders or branches on.
type ConnectAccount = {
  id: string;
  stripe_account_id: string;
  country: string;
  label: string | null;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  onboarding_status: string;
};

// Matches the SUPPORTED_COUNTRIES set on `manager/settings/payouts`. Kept
// inline because we only need it for the create dialog Select and the
// list is tiny.
const SUPPORTED_COUNTRIES = ["IT", "DE", "FR", "AT", "CH", "ES", "US"] as const;
// Sentinel value for the "Create a new account" radio choice. We can't
// use "" because RadioGroup forbids empty strings, and a UUID would
// collide with a real account id.
const CREATE_NEW_VALUE = "__create_new__";

// Polling cadence for the post-onboarding watcher. Stripe's account
// updates land via our webhook within seconds; we poll every 4s for up
// to 5 min then give up silently. Host can re-enter via the settings
// page if they bailed midway.
const POLL_INTERVAL_MS = 4000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

export interface PaymentsStepProps {
  propertyId: string;
  // ISO-3166-1 alpha-2. Used as the pre-fill for the create dialog so
  // hosts in non-IT countries don't have to manually change it. Falls
  // back to "IT" when omitted.
  defaultCountry?: string;
  // Called after the property has a Stripe Connect account attached
  // and `charges_enabled=true`. The setup wizard wires this to advance
  // to the success page.
  onComplete: () => void;
}

export function PaymentsStep({
  propertyId,
  defaultCountry = "IT",
  onComplete,
}: PaymentsStepProps) {
  const { t } = useI18n();

  const [accounts, setAccounts] = useState<ConnectAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Drives the radio list. Either a real account id, or CREATE_NEW_VALUE
  // when the host wants a fresh account for this property.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [attaching, setAttaching] = useState(false);

  // Create-account dialog state. Used both from the 0-accounts CTA and
  // from the 1+ accounts "Create new" radio choice.
  const [createOpen, setCreateOpen] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newCountry, setNewCountry] = useState<string>(defaultCountry);
  const [creating, setCreating] = useState(false);

  // Set while the post-onboarding poller is waiting for charges_enabled.
  // We render a friendly "Waiting for Stripe..." card so the host knows
  // the wizard hasn't stalled.
  const [polling, setPolling] = useState(false);

  // Refs so we can cancel the poller from unmount and from a "stop
  // waiting" click without retriggering effects.
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollDeadlineRef = useRef<number>(0);

  const loadAccounts = useCallback(async (): Promise<ConnectAccount[]> => {
    const res = await fetch("/api/stripe/connect/accounts", {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to load Stripe accounts");
    const json = (await res.json()) as { accounts?: ConnectAccount[] };
    return json.accounts ?? [];
  }, []);

  const initialLoad = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await loadAccounts();
      setAccounts(list);
      // Default selection: prefer a fully-onboarded account, then any
      // account, then the create-new sentinel for 0-accounts hosts.
      const defaultAcct = list.find((a) => a.charges_enabled) ?? list[0];
      setSelectedId(defaultAcct ? defaultAcct.id : CREATE_NEW_VALUE);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("payouts.toastError"));
    } finally {
      setLoading(false);
    }
  }, [loadAccounts, t]);

  useEffect(() => {
    void initialLoad();
  }, [initialLoad]);

  // Always stop the poller on unmount — leaks would keep hitting the
  // accounts endpoint silently after the host left the wizard.
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  // Attaches a host-owned account to the current property. Returns
  // true on success so callers can chain onComplete().
  const attach = useCallback(
    async (accountId: string): Promise<boolean> => {
      try {
        const res = await fetch(
          `/api/stripe/connect/properties/${propertyId}/attach`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ accountId }),
          }
        );
        if (!res.ok) {
          const json = (await res
            .json()
            .catch(() => ({}))) as { error?: string };
          toast.error(json.error ?? t("payouts.toastError"));
          return false;
        }
        return true;
      } catch {
        toast.error(t("payouts.toastError"));
        return false;
      }
    },
    [propertyId, t]
  );

  // Used by the 1+ accounts case when the host picks an existing
  // account from the radio list and hits Continue.
  async function handleAttachExisting(accountId: string) {
    setAttaching(true);
    const ok = await attach(accountId);
    setAttaching(false);
    if (ok) {
      toast.success(t("payouts.toastAttached"));
      onComplete();
    }
  }

  // Background poller. Fires every POLL_INTERVAL_MS until either the
  // freshly-created account flips `charges_enabled=true` (success path)
  // or we hit POLL_TIMEOUT_MS (silent give-up — host can come back via
  // settings).
  function startPollingForAccount(targetAccountId: string) {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    setPolling(true);
    pollDeadlineRef.current = Date.now() + POLL_TIMEOUT_MS;

    pollIntervalRef.current = setInterval(async () => {
      if (Date.now() > pollDeadlineRef.current) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setPolling(false);
        return;
      }
      try {
        const list = await loadAccounts();
        setAccounts(list);
        const fresh = list.find((a) => a.id === targetAccountId);
        if (fresh?.charges_enabled) {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          setPolling(false);
          const ok = await attach(fresh.id);
          if (ok) {
            toast.success(t("payouts.toastAttached"));
            onComplete();
          }
        }
      } catch {
        // Transient — keep polling until the deadline. A persistent
        // outage will fall through to the timeout and the host can
        // re-enter the flow from the dashboard.
      }
    }, POLL_INTERVAL_MS);
  }

  // Create a new Connect account + open Stripe onboarding in a new
  // tab + start polling for charges_enabled. Used both for the
  // 0-accounts CTA and the 1+ accounts "Create new" radio option.
  async function handleCreateAndOnboard() {
    setCreating(true);
    try {
      const createRes = await fetch("/api/stripe/connect/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          country: newCountry,
          label: newLabel.trim() || undefined,
        }),
      });
      const createJson = (await createRes.json()) as {
        id?: string;
        error?: string;
      };
      if (!createRes.ok || !createJson.id) {
        toast.error(createJson.error ?? t("payouts.toastError"));
        return;
      }
      const linkRes = await fetch("/api/stripe/connect/onboarding-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          accountId: createJson.id,
          // Return to the wizard so the user lands back on this step. The
          // query params are informational — the poller is what actually
          // advances the wizard.
          returnUrl: `${window.location.origin}/setup?stripe_completed=1`,
          refreshUrl: `${window.location.origin}/setup?stripe_refresh=1`,
        }),
      });
      const linkJson = (await linkRes.json()) as {
        url?: string;
        error?: string;
      };
      if (!linkRes.ok || !linkJson.url) {
        toast.error(linkJson.error ?? t("payouts.toastError"));
        return;
      }
      // Open Stripe in a new tab — the wizard keeps its place and the
      // poller will pick up the account once Stripe webhook flips the
      // charges_enabled flag.
      window.open(linkJson.url, "_blank", "noopener,noreferrer");
      toast.success(t("payouts.toastAccountCreated"));
      setCreateOpen(false);
      setNewLabel("");
      startPollingForAccount(createJson.id);
    } catch {
      toast.error(t("payouts.toastError"));
    } finally {
      setCreating(false);
    }
  }

  // Continue button handler — branches on whether the host picked an
  // existing account or the "create new" sentinel.
  function handleContinue() {
    if (!selectedId) return;
    if (selectedId === CREATE_NEW_VALUE) {
      setCreateOpen(true);
      return;
    }
    void handleAttachExisting(selectedId);
  }

  function statusBadge(account: ConnectAccount) {
    if (account.onboarding_status === "restricted") {
      return (
        <Badge variant="destructive">{t("payouts.statusRestricted")}</Badge>
      );
    }
    if (account.charges_enabled) {
      return <Badge variant="success">{t("payouts.statusActive")}</Badge>;
    }
    return <Badge variant="secondary">{t("payouts.statusIncomplete")}</Badge>;
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  // Polling card — shown while the host is finishing onboarding in the
  // other tab. Disambiguates "wizard is waiting on Stripe" from "wizard
  // is broken".
  const pollingCard = polling ? (
    <Alert>
      <Spinner className="h-4 w-4" />
      <AlertDescription>{t("setup.payments.polling")}</AlertDescription>
    </Alert>
  ) : null;

  // 0-accounts host — single CTA. We render this even while polling so
  // the host can re-trigger if they accidentally closed the tab.
  if (accounts.length === 0) {
    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="p-6 space-y-4 text-center">
            <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Banknote className="h-6 w-6 text-primary" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-semibold text-foreground">
                {t("setup.payments.emptyTitle")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t("setup.payments.emptyBody")}
              </p>
            </div>
            <Button
              onClick={() => setCreateOpen(true)}
              disabled={creating}
              className="w-full sm:w-auto"
            >
              <ExternalLink className="h-4 w-4" />
              {t("setup.payments.configureCta")}
            </Button>
          </CardContent>
        </Card>
        {pollingCard}
        {renderCreateDialog()}
      </div>
    );
  }

  // 1+ accounts host — radio list of existing accounts, plus the
  // "Create new" option at the bottom.
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            {t("setup.payments.pickAccount")}
          </p>
          <RadioGroup
            value={selectedId ?? ""}
            onValueChange={(v) => setSelectedId(v)}
            className="gap-2"
          >
            {accounts.map((account) => {
              const id = `payments-step-acct-${account.id}`;
              return (
                <Label
                  key={account.id}
                  htmlFor={id}
                  className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3 hover:bg-muted/40"
                >
                  <RadioGroupItem id={id} value={account.id} className="mt-1" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">
                        {account.label ?? t("payouts.mainAccount")}
                      </span>
                      {statusBadge(account)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {account.country} ·{" "}
                      <span className="font-mono">
                        acct_••••{account.stripe_account_id.slice(-4)}
                      </span>
                    </p>
                  </div>
                </Label>
              );
            })}

            <Label
              htmlFor="payments-step-create-new"
              className="flex cursor-pointer items-start gap-3 rounded-md border border-dashed border-border p-3 hover:bg-muted/40"
            >
              <RadioGroupItem
                id="payments-step-create-new"
                value={CREATE_NEW_VALUE}
                className="mt-1"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <Plus className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium text-foreground">
                    {t("setup.payments.createNew")}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("setup.payments.createNewHint")}
                </p>
              </div>
            </Label>
          </RadioGroup>

          <Button
            onClick={handleContinue}
            disabled={!selectedId || attaching || polling}
            className="w-full sm:w-auto"
          >
            {attaching ? (
              <>
                <Spinner className="h-4 w-4" />
                {t("setup.payments.attaching")}
              </>
            ) : selectedId === CREATE_NEW_VALUE ? (
              <>
                <ExternalLink className="h-4 w-4" />
                {t("setup.payments.configureCta")}
              </>
            ) : (
              t("setup.shell.continue")
            )}
          </Button>
        </CardContent>
      </Card>

      {pollingCard}
      {renderCreateDialog()}
    </div>
  );

  // Create-account dialog — opened from both code paths. Defined as a
  // local function so it can capture closure state without a second
  // useState fan-out at the top.
  function renderCreateDialog() {
    return (
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("payouts.dialogTitle")}</DialogTitle>
            <DialogDescription>
              {t("payouts.dialogDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="payments-step-new-label">
                {t("payouts.labelField")}
              </Label>
              <Input
                id="payments-step-new-label"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder={t("payouts.labelPlaceholder")}
                maxLength={64}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payments-step-new-country">
                {t("payouts.countryField")}
              </Label>
              <Select value={newCountry} onValueChange={setNewCountry}>
                <SelectTrigger id="payments-step-new-country">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORTED_COUNTRIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              {t("payouts.cancel")}
            </Button>
            <Button onClick={handleCreateAndOnboard} disabled={creating}>
              {creating ? t("payouts.creating") : t("payouts.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }
}
