"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { FeatureGate } from "@/components/manager/FeatureGate";
import { toast } from "sonner";
import { Building2, PlusCircle, AlertCircle, AlertTriangle } from "lucide-react";
import { SettingsHeader } from "@/components/manager/SettingsHeader";
import { useI18n } from "@/lib/i18n/context";
import AddressAutocomplete from "@/components/setup/AddressAutocomplete";
import { usePlan } from "@/lib/plans/context";
import { PLAN_LABELS } from "@/lib/plans/config";

type Property = {
  id: string;
  name: string;
  address?: string;
  description?: string;
  created_at: string;
};

export default function PropertiesPage() {
  const { t } = useI18n();
  const { plan, limits } = usePlan();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", address: "", description: "" });
  const [switching, setSwitching] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/properties");
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to load");
      }
      setProperties(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleAdd() {
    if (!form.name.trim()) { toast.error(t("properties.toastNameRequired")); return; }
    setSaving(true);
    try {
      const res = await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to create");
      }
      const created: Property = await res.json();
      setProperties((prev) => [...prev, created]);
      setDialogOpen(false);
      setForm({ name: "", address: "", description: "" });
      toast.success(t("properties.toastCreated"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create");
    } finally {
      setSaving(false);
    }
  }

  async function switchTo(id: string) {
    setSwitching(id);
    try {
      const res = await fetch("/api/properties/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ property_id: id }),
      });
      if (!res.ok) throw new Error("Failed to switch");
      toast.success(t("properties.toastSwitched"));
      window.location.href = "/manager/home";
    } catch {
      toast.error(t("properties.toastSwitchFailed"));
    } finally {
      setSwitching(null);
    }
  }

  // Edge case: a Business host with 3 properties downgrades to Pro (which
  // caps at 1). The /api/properties feature gate may still let them view
  // the list (multi_property is on while Stripe finalises the change), but
  // they can no longer create new ones and need to know their old extras
  // are over the new tier's limit.
  const overLimit =
    Number.isFinite(limits.maxProperties) &&
    properties.length > limits.maxProperties;

  return (
    <FeatureGate feature="multi_property" title="Multi-Property Management">
      <div className="space-y-6">
        <SettingsHeader icon={Building2} title={t("settings.properties")} subtitle={t("settings.propertiesSubtitle")} />
        {overLimit && (
          <Alert variant="destructive">
            <AlertTriangle size={16} />
            <div>
              <AlertTitle>{t("properties.overLimit.title")}</AlertTitle>
              <AlertDescription>
                {t("properties.overLimit.body")
                  .replace("{count}", String(properties.length))
                  .replace("{plan}", PLAN_LABELS[plan])
                  .replace("{max}", String(limits.maxProperties))}
              </AlertDescription>
            </div>
          </Alert>
        )}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 size={18} className="text-primary" />
                <CardTitle className="text-base">{t("properties.yourProperties")}</CardTitle>
              </div>
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                <PlusCircle size={14} className="mr-1.5" /> {t("properties.addProperty")}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
              </div>
            ) : error ? (
              <Alert variant="destructive"><AlertCircle size={16} /><AlertTitle>{error}</AlertTitle></Alert>
            ) : (
              <div className="divide-y divide-border">
                {properties.map((p) => (
                  <div key={p.id} className="flex items-center gap-4 py-4">
                    <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <Building2 size={18} className="text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-foreground">{p.name}</p>
                      {p.address && <p className="text-sm text-muted-foreground truncate">{p.address}</p>}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => switchTo(p.id)}
                      disabled={switching === p.id}
                    >
                      {switching === p.id ? t("properties.switching") : t("properties.manage")}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("properties.addProperty")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">{t("properties.nameLabel")} *</label>
                <Input
                  placeholder={t("properties.namePlaceholder")}
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">{t("properties.address")}</label>
                <AddressAutocomplete
                  value={form.address}
                  onChange={(v) => setForm((f) => ({ ...f, address: v }))}
                  placeholder={t("properties.addressPlaceholder")}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">{t("properties.description")}</label>
                <Input
                  placeholder={t("properties.descriptionPlaceholder")}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>{t("common.cancel")}</Button>
              <Button onClick={handleAdd} disabled={saving}>
                {saving ? t("properties.creating") : t("properties.create")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </FeatureGate>
  );
}
