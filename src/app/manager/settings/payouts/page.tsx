"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Banknote,
  Plus,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SettingsHeader } from "@/components/manager/SettingsHeader";
import { useI18n } from "@/lib/i18n/context";

// Host-scoped Stripe Connect account. Mirrors the columns we surface from
// `stripe_connect_accounts` via /api/stripe/connect/accounts.
type ConnectAccount = {
  id: string;
  stripe_account_id: string;
  country: string;
  business_type: string | null;
  label: string | null;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  onboarding_status: string;
};

// Property row as returned by /api/properties (extended in this PR to
// surface stripe_connect_account_id alongside the existing columns).
type PropertyRow = {
  id: string;
  name: string;
  stripe_connect_account_id: string | null;
};

const SUPPORTED_COUNTRIES = ["IT", "DE", "FR", "AT", "CH", "ES", "US"] as const;
// Sentinel for the "Not connected" option in the Select. We can't use ""
// because Radix Select forbids empty-string values, and a UUID would
// collide with a real account id.
const DETACH_VALUE = "__detach__";

export default function PayoutsPage() {
  const { t } = useI18n();
  const [accounts, setAccounts] = useState<ConnectAccount[]>([]);
  const [properties, setProperties] = useState<PropertyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create-account dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newCountry, setNewCountry] = useState<string>("IT");
  const [creating, setCreating] = useState(false);

  // Per-account in-flight flags so the UI doesn't disable everything when
  // one button is busy.
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [resumingId, setResumingId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  // Disconnect (soft-delete) confirmation state.
  const [disconnectTarget, setDisconnectTarget] = useState<ConnectAccount | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [acctRes, propRes] = await Promise.all([
        fetch("/api/stripe/connect/accounts", { credentials: "include" }),
        fetch("/api/properties", { credentials: "include" }),
      ]);
      if (!acctRes.ok) throw new Error("Failed to load Stripe accounts");
      if (!propRes.ok) throw new Error("Failed to load properties");
      const acctJson = (await acctRes.json()) as { accounts?: ConnectAccount[] };
      const propJson = (await propRes.json()) as PropertyRow[] | { error: string };
      setAccounts(acctJson.accounts ?? []);
      // /api/properties returns the array directly (not wrapped). Coerce
      // defensively in case the shape changes.
      setProperties(Array.isArray(propJson) ? propJson : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("payouts.toastError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function maskedAccountId(stripeAccountId: string) {
    // Stripe account IDs are `acct_<long>` — show only the last 4 so the
    // host can identify the right row without leaking the full id.
    return `acct_••••${stripeAccountId.slice(-4)}`;
  }

  function statusBadge(account: ConnectAccount) {
    if (account.onboarding_status === "restricted") {
      return <Badge variant="destructive">{t("payouts.statusRestricted")}</Badge>;
    }
    if (account.charges_enabled) {
      return <Badge variant="success">{t("payouts.statusActive")}</Badge>;
    }
    return <Badge variant="secondary">{t("payouts.statusIncomplete")}</Badge>;
  }

  async function handleCreateAccount() {
    setCreating(true);
    try {
      const res = await fetch("/api/stripe/connect/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          label: newLabel.trim() || undefined,
          country: newCountry,
        }),
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        toast.error(json.error ?? t("payouts.toastError"));
        return;
      }
      const linkRes = await fetch("/api/stripe/connect/onboarding-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          accountId: json.id,
          returnUrl: `${window.location.origin}/manager/settings/payouts?completed=1`,
          refreshUrl: `${window.location.origin}/manager/settings/payouts?refresh=1`,
        }),
      });
      const linkJson = (await linkRes.json()) as { url?: string; error?: string };
      if (!linkRes.ok || !linkJson.url) {
        toast.error(linkJson.error ?? t("payouts.toastError"));
        return;
      }
      // Open Stripe in a new tab so the host can come back here to refresh
      // status once they finish onboarding.
      window.open(linkJson.url, "_blank", "noopener,noreferrer");
      toast.success(t("payouts.toastAccountCreated"));
      setCreateOpen(false);
      setNewLabel("");
      setNewCountry("IT");
      await refresh();
    } catch {
      toast.error(t("payouts.toastError"));
    } finally {
      setCreating(false);
    }
  }

  async function handleResumeOnboarding(accountId: string) {
    setResumingId(accountId);
    try {
      const res = await fetch("/api/stripe/connect/onboarding-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          accountId,
          returnUrl: `${window.location.origin}/manager/settings/payouts?completed=1`,
          refreshUrl: `${window.location.origin}/manager/settings/payouts?refresh=1`,
        }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        toast.error(json.error ?? t("payouts.toastError"));
        return;
      }
      window.open(json.url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error(t("payouts.toastError"));
    } finally {
      setResumingId(null);
    }
  }

  async function handleDisconnect() {
    if (!disconnectTarget) return;
    setDisconnecting(true);
    try {
      const res = await fetch(`/api/stripe/connect/accounts/${disconnectTarget.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? t("payouts.toastError"));
        return;
      }
      toast.success(t("payouts.toastDisconnected"));
      setDisconnectTarget(null);
      await refresh();
    } catch {
      toast.error(t("payouts.toastError"));
    } finally {
      setDisconnecting(false);
    }
  }

  async function handleOpenStripe(accountId: string) {
    setOpeningId(accountId);
    try {
      const res = await fetch(`/api/stripe/connect/accounts/${accountId}/login-link`, {
        method: "POST",
        credentials: "include",
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        toast.error(json.error ?? t("payouts.toastError"));
        return;
      }
      window.open(json.url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error(t("payouts.toastError"));
    } finally {
      setOpeningId(null);
    }
  }

  async function handleRefreshStatus(accountId: string) {
    setRefreshingId(accountId);
    try {
      const res = await fetch("/api/stripe/connect/refresh-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ accountId }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(json.error ?? t("payouts.toastError"));
        return;
      }
      toast.success(t("payouts.toastStatusRefreshed"));
      await refresh();
    } catch {
      toast.error(t("payouts.toastError"));
    } finally {
      setRefreshingId(null);
    }
  }

  async function handleAttachChange(propertyId: string, value: string) {
    const url =
      value === DETACH_VALUE
        ? `/api/stripe/connect/properties/${propertyId}/detach`
        : `/api/stripe/connect/properties/${propertyId}/attach`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: value === DETACH_VALUE ? undefined : JSON.stringify({ accountId: value }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(json.error ?? t("payouts.toastError"));
        return;
      }
      toast.success(
        value === DETACH_VALUE
          ? t("payouts.toastDetached")
          : t("payouts.toastAttached")
      );
      await refresh();
    } catch {
      toast.error(t("payouts.toastError"));
    }
  }

  // Small coloured dot next to each property row. Green = ready to take
  // payments, amber = attached but onboarding incomplete, grey = no
  // account. We rely on token classes (`bg-success`, `bg-warning`,
  // `bg-muted-foreground`) so theme overrides apply automatically.
  function PropertyStatusDot({ accountId }: { accountId: string | null }) {
    if (!accountId) {
      return (
        <span
          aria-hidden
          className="inline-block size-2 rounded-full bg-muted-foreground/40"
        />
      );
    }
    const acct = accounts.find((a) => a.id === accountId);
    if (acct?.charges_enabled) {
      return (
        <span aria-hidden className="inline-block size-2 rounded-full bg-success" />
      );
    }
    return (
      <span aria-hidden className="inline-block size-2 rounded-full bg-warning" />
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <SettingsHeader
          icon={Banknote}
          title={t("payouts.title")}
          subtitle={t("settings.payoutsSubtitle")}
        />
        <Card>
          <CardContent className="space-y-3">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <SettingsHeader
          icon={Banknote}
          title={t("payouts.title")}
          subtitle={t("settings.payoutsSubtitle")}
        />
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <div>
            <AlertTitle>{t("payouts.toastError")}</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SettingsHeader
        icon={Banknote}
        title={t("payouts.title")}
        subtitle={t("settings.payoutsSubtitle")}
      />

      {/* Section A — Host's Stripe Connect accounts */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>{t("payouts.accountsSection")}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {t("payouts.accountsHelp")}
              </p>
            </div>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              {t("payouts.addAccount")}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {accounts.length === 0 ? (
            <div className="space-y-2 rounded-md border border-dashed border-border p-6 text-center">
              <p className="text-sm font-medium text-foreground">
                {t("payouts.emptyTitle")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("payouts.emptyBody")}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {accounts.map((account) => (
                <li
                  key={account.id}
                  className="rounded-md border border-border p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">
                          {account.label ?? t("payouts.mainAccount")}
                        </span>
                        {statusBadge(account)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {account.country} ·{" "}
                        <span className="font-mono">
                          {maskedAccountId(account.stripe_account_id)}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {account.charges_enabled && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenStripe(account.id)}
                          disabled={openingId === account.id}
                        >
                          {t("payouts.openStripe")}
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      )}
                      {!account.charges_enabled && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleResumeOnboarding(account.id)}
                          disabled={resumingId === account.id}
                        >
                          {t("payouts.resumeOnboarding")}
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRefreshStatus(account.id)}
                        disabled={refreshingId === account.id}
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${
                            refreshingId === account.id ? "animate-spin" : ""
                          }`}
                        />
                        {refreshingId === account.id
                          ? t("payouts.refreshing")
                          : t("payouts.refreshStatus")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDisconnectTarget(account)}
                        aria-label={t("payouts.disconnect")}
                      >
                        <Trash2 className="h-4 w-4" />
                        {t("payouts.disconnect")}
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Section B — Property → account attachment */}
      <Card>
        <CardHeader>
          <CardTitle>{t("payouts.propertiesSection")}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {t("payouts.propertiesHelp")}
          </p>
        </CardHeader>
        <CardContent>
          {properties.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("payouts.noProperties")}
            </p>
          ) : (
            <ul className="space-y-3">
              {properties.map((property) => (
                <li
                  key={property.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">
                      {property.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <PropertyStatusDot
                      accountId={property.stripe_connect_account_id}
                    />
                    <Select
                      value={property.stripe_connect_account_id ?? DETACH_VALUE}
                      onValueChange={(value) =>
                        handleAttachChange(property.id, value)
                      }
                      disabled={accounts.length === 0}
                    >
                      <SelectTrigger className="w-[220px]">
                        <SelectValue
                          placeholder={t("payouts.noAccountAttached")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={DETACH_VALUE}>
                          {t("payouts.noAccountAttached")}
                        </SelectItem>
                        {accounts.map((account) => (
                          <SelectItem key={account.id} value={account.id}>
                            {account.label ?? t("payouts.mainAccount")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">{t("payouts.disclaimer")}</p>

      {/* Create-account dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("payouts.dialogTitle")}</DialogTitle>
            <DialogDescription>
              {t("payouts.dialogDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {accounts.length > 0 && (
              <Alert variant="warning">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{t("payouts.addAnotherWarning")}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="payouts-new-label">
                {t("payouts.labelField")}
              </Label>
              <Input
                id="payouts-new-label"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder={t("payouts.labelPlaceholder")}
                maxLength={64}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payouts-new-country">
                {t("payouts.countryField")}
              </Label>
              <Select value={newCountry} onValueChange={setNewCountry}>
                <SelectTrigger id="payouts-new-country">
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
            <Button onClick={handleCreateAccount} disabled={creating}>
              {creating ? t("payouts.creating") : t("payouts.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Disconnect confirmation dialog */}
      <Dialog
        open={!!disconnectTarget}
        onOpenChange={(open) => { if (!open) setDisconnectTarget(null); }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("payouts.disconnectTitle")}</DialogTitle>
            <DialogDescription>{t("payouts.disconnectBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDisconnectTarget(null)}
              disabled={disconnecting}
            >
              {t("payouts.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDisconnect}
              disabled={disconnecting}
            >
              {disconnecting ? t("payouts.disconnecting") : t("payouts.disconnectConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
