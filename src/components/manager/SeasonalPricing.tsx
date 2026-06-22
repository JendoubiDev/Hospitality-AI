"use client";

import { useState, useEffect, useMemo } from "react";
import { useDirtyForm } from "@/lib/hooks/use-dirty-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { Plus, Pencil, Trash2, CalendarRange, RefreshCw, Sparkles } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { Spinner } from "@/components/ui/spinner";
import { usePlan } from "@/lib/plans/context";
import { formatMoney, type BookingCurrency } from "@/lib/currency";
import { UpgradeBadge } from "@/components/manager/FeatureGate";

interface RatePeriod {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  nightly_price: number;
  weekend_price: number | null;
  recurring_yearly: boolean;
}

type FormState = Omit<RatePeriod, "id"> & { apply_to_all_rooms: boolean };

const EMPTY: FormState = {
  name: "",
  start_date: "",
  end_date: "",
  nightly_price: 0,
  weekend_price: null,
  recurring_yearly: false,
  apply_to_all_rooms: false,
};

function fmt(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function SeasonalPricing({ roomId, currency = "EUR" }: { roomId: string; currency?: BookingCurrency }) {
  const { t } = useI18n();
  const { has: hasFeature } = usePlan();
  const aiUnlocked = hasFeature("ai_dynamic_pricing");
  const [periods, setPeriods] = useState<RatePeriod[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RatePeriod | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  // AI rate suggestions
  type AISuggestion = { name: string; start_date: string; end_date: string; nightly_price: number; weekend_price: number | null; recurring_yearly: boolean };
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const fetchSuggestions = async () => {
    setLoadingSuggestions(true);
    setSuggestions([]);
    try {
      const res = await fetch(`/api/rooms/${roomId}/rate-suggestions`);
      if (res.status === 403) {
        toast.info(t("seasonalPricing.suggestionsProOnly"));
        return;
      }
      if (!res.ok) throw new Error("failed");
      const data = await res.json() as { suggestions: AISuggestion[] };
      setSuggestions(data.suggestions ?? []);
    } catch {
      toast.error(t("seasonalPricing.suggestionsError"));
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const applySuggestion = (s: AISuggestion) => {
    setEditing(null);
    setForm({ name: s.name, start_date: s.start_date, end_date: s.end_date, nightly_price: s.nightly_price, weekend_price: s.weekend_price, recurring_yearly: s.recurring_yearly ?? false, apply_to_all_rooms: false });
    setFormBaseline("");
    setOpen(true);
  };
  const [formBaseline, setFormBaseline] = useState("");
  const currentForm = useMemo(() => JSON.stringify(form), [form]);
  const isDirty = useDirtyForm(currentForm, formBaseline);

  const loadPeriods = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/rate-periods`);
      if (res.ok) setPeriods(await res.json());
    } catch {}
    setLoading(false);
  };

  useEffect(() => { loadPeriods(); }, [roomId]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY);
    setFormBaseline(JSON.stringify(EMPTY));
    setOpen(true);
  };

  const openEdit = (p: RatePeriod) => {
    setEditing(p);
    const initial: FormState = { name: p.name, start_date: p.start_date, end_date: p.end_date, nightly_price: p.nightly_price, weekend_price: p.weekend_price, recurring_yearly: p.recurring_yearly, apply_to_all_rooms: false };
    setForm(initial);
    setFormBaseline(JSON.stringify(initial));
    setOpen(true);
  };

  const handleDialogOpenChange = (open: boolean) => {
    if (!open && isDirty) {
      if (!window.confirm(t("common.unsavedDiscard"))) return;
    }
    setOpen(open);
    if (!open) setFormBaseline("");
  };

  const save = async () => {
    // 0 is a valid nightly_price (blackout/free period); only block missing or negative values.
    const priceOk = Number.isFinite(form.nightly_price) && form.nightly_price >= 0;
    if (!form.name || !form.start_date || !form.end_date || !priceOk) {
      toast.error(t("seasonalPricing.validationRequired"));
      return;
    }
    if (form.start_date > form.end_date) {
      toast.error(t("seasonalPricing.validationDates"));
      return;
    }
    setSaving(true);
    try {
      const url = editing
        ? `/api/rooms/${roomId}/rate-periods?periodId=${editing.id}`
        : `/api/rooms/${roomId}/rate-periods`;
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          nightly_price: Number(form.nightly_price),
          weekend_price: form.weekend_price != null ? Number(form.weekend_price) : null,
          // Only on creation — strip on edit. The form already only shows the
          // checkbox when !editing, but defence in depth on the API too.
          apply_to_all_rooms: editing ? undefined : form.apply_to_all_rooms,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || t("seasonalPricing.saveFailed"));
      }
      toast.success(editing ? t("seasonalPricing.savedEdit") : t("seasonalPricing.savedAdd"));
      setOpen(false);
      loadPeriods();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("seasonalPricing.saveFailed"));
    }
    setSaving(false);
  };

  const remove = async (id: string) => {
    setDeleting(id);
    try {
      const res = await fetch(`/api/rooms/${roomId}/rate-periods?periodId=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success(t("seasonalPricing.removed"));
      setPeriods((prev) => prev.filter((p) => p.id !== id));
    } catch {
      toast.error(t("seasonalPricing.removeFailed"));
    }
    setDeleting(null);
  };

  if (loading) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarRange size={16} className="text-primary" />
          <h4 className="text-sm font-semibold text-foreground">{t("seasonalPricing.title")}</h4>
        </div>
        <Button variant="outline" size="sm" onClick={openAdd}>
          <Plus size={14} /> {t("seasonalPricing.addPeriod")}
        </Button>
      </div>

      {periods.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t("seasonalPricing.empty")}
        </p>
      )}

      {periods.length > 0 && (
        <div className="space-y-2">
          {periods.map((p) => (
            <div key={p.id} className="flex items-center gap-2 p-3 rounded-lg border border-border">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-foreground truncate">{p.name}</span>
                  {p.recurring_yearly && (
                    <Badge variant="secondary" className="text-xs gap-1 shrink-0">
                      <RefreshCw size={10} /> {t("seasonalPricing.yearly")}
                    </Badge>
                  )}
                </div>
                <div className="text-sm text-muted-foreground mt-0.5">
                  {fmt(p.start_date)} – {fmt(p.end_date)}
                  <span className="ml-2 font-medium text-foreground">{formatMoney(p.nightly_price, currency)}{t("seasonalPricing.nightSuffix")}</span>
                  {p.weekend_price != null && (
                    <span className="ml-1 text-muted-foreground">({formatMoney(p.weekend_price, currency)} {t("seasonalPricing.weekendsLabel")})</span>
                  )}
                </div>
              </div>
              <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => openEdit(p)} aria-label={t("seasonalPricing.editPeriod")}>
                <Pencil size={14} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={() => remove(p.id)}
                disabled={deleting === p.id}
                aria-label={t("seasonalPricing.deletePeriod")}
              >
                <Trash2 size={14} className="text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* AI rate suggestions panel — Business plan only.
          Server-side gate exists at /api/rooms/[id]/rate-suggestions (403 for
          free/pro), this is the matching client-side discoverability gate so
          unlocked-plan users don't see a button they can't use. */}
      <div className="pt-1 space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
            {t("seasonalPricing.aiSuggestions")}
            <UpgradeBadge feature="ai_dynamic_pricing" />
          </p>
          <Button
            size="sm"
            variant="outline"
            disabled={loadingSuggestions || !aiUnlocked}
            title={!aiUnlocked ? t("seasonalPricing.suggestionsProOnly") : undefined}
            onClick={() => void fetchSuggestions()}
          >
            {loadingSuggestions ? (
              <><Spinner className="h-3.5 w-3.5 mr-1" />{t("seasonalPricing.suggestionsLoading")}</>
            ) : (
              <><Sparkles size={14} className="mr-1" />{t("seasonalPricing.suggestRates")}</>
            )}
          </Button>
        </div>
        {!aiUnlocked && (
          <p className="text-sm text-muted-foreground">
            {t("seasonalPricing.suggestionsProOnly")}
          </p>
        )}
        {suggestions.length > 0 && (
          <div className="space-y-1.5">
            {suggestions.map((s, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-lg border border-dashed border-primary/40 bg-primary/5 px-3 py-2 gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">{s.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {fmt(s.start_date)} – {fmt(s.end_date)} · {formatMoney(s.nightly_price, currency)}{t("seasonalPricing.nightSuffix")}
                    {s.weekend_price ? ` · ${formatMoney(s.weekend_price, currency)} ${t("seasonalPricing.weekendsLabel")}` : ""}
                    {s.recurring_yearly ? ` · ${t("seasonalPricing.yearly")}` : ""}
                  </p>
                </div>
                <Button size="sm" onClick={() => applySuggestion(s)}>
                  {t("seasonalPricing.applySuggestion")}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ResponsiveDialog open={open} onOpenChange={handleDialogOpenChange}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{editing ? t("seasonalPricing.editTitle") : t("seasonalPricing.addTitle")}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="sp-name">{t("seasonalPricing.nameLabel")}</Label>
              <Input
                id="sp-name"
                placeholder={t("seasonalPricing.namePlaceholder")}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sp-start">{t("seasonalPricing.startDate")}</Label>
                <Input
                  id="sp-start"
                  type="date"
                  value={form.start_date}
                  onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp-end">{t("seasonalPricing.endDate")}</Label>
                <Input
                  id="sp-end"
                  type="date"
                  value={form.end_date}
                  onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sp-nightly">{t("seasonalPricing.nightlyPrice")}</Label>
                <Input
                  id="sp-nightly"
                  type="number"
                  min={0}
                  step={0.01}
                  value={form.nightly_price || ""}
                  onChange={(e) => setForm((f) => ({ ...f, nightly_price: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp-weekend">{t("seasonalPricing.weekendPrice")}</Label>
                <Input
                  id="sp-weekend"
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder={t("seasonalPricing.weekendPlaceholder")}
                  value={form.weekend_price ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, weekend_price: e.target.value === "" ? null : Number(e.target.value) }))}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Switch
                id="sp-recurring"
                checked={form.recurring_yearly}
                onCheckedChange={(v) => setForm((f) => ({ ...f, recurring_yearly: v }))}
              />
              <Label htmlFor="sp-recurring" className="text-sm cursor-pointer">
                {t("seasonalPricing.repeatYearly")}
                <span className="block text-sm text-muted-foreground font-normal">{t("seasonalPricing.repeatYearlyHint")}</span>
              </Label>
            </div>

            {!editing && (
              <div className="flex items-start gap-2 pt-2 border-t border-border">
                <Checkbox
                  id="apply_to_all_rooms"
                  checked={form.apply_to_all_rooms ?? false}
                  onCheckedChange={(v) =>
                    setForm((f) => ({ ...f, apply_to_all_rooms: v === true }))
                  }
                />
                <div className="space-y-0.5">
                  <Label htmlFor="apply_to_all_rooms" className="text-sm cursor-pointer">
                    {t("seasonalPricing.applyToAllRooms")}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t("seasonalPricing.applyToAllRoomsHint")}
                  </p>
                </div>
              </div>
            )}
          </div>

          <ResponsiveDialogFooter>
            <Button variant="outline" onClick={() => handleDialogOpenChange(false)}>{t("seasonalPricing.cancel")}</Button>
            <Button onClick={save} disabled={saving || !isDirty}>{saving ? t("seasonalPricing.saving") : t("seasonalPricing.save")}</Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
