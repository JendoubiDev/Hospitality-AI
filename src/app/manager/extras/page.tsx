"use client";

import { useState, useEffect, useMemo } from "react";
import { useDirtyForm } from "@/lib/hooks/use-dirty-form";
import { analytics } from "@/lib/analytics/events";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Gift, Plus, Pencil, Trash2, AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/manager/PageHeader";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useUndo } from "@/lib/undo/context";
import { useScope } from "@/lib/scope/context";
import { formatMoney } from "@/lib/currency";
import { PropertyBadge } from "@/components/ui/property-badge";
import type { Extra } from "@/lib/supabase/types";

const UNITS: { value: Extra["unit"]; label: string }[] = [
  { value: "person/night", label: "Per person / night" },
  { value: "night", label: "Per night" },
  { value: "one-way", label: "One-way" },
  { value: "flat", label: "Flat fee" },
];

type FormData = {
  name: string;
  price: string;
  unit: Extra["unit"];
  icon: string;
};

const emptyForm: FormData = { name: "", price: "", unit: "flat", icon: "" };

export default function ExtrasPage() {
  const { t } = useI18n();
  const { pushUndo } = useUndo();
  // Extras are per-property — attribute each one to its property so a
  // multi-property host sees they belong to a specific property (not the
  // account), matching the other aggregate pages.
  const { properties, currencyFor } = useScope();
  const multiProperty = properties.length > 1;
  const propertyName = (id: string) => properties.find((p) => p.id === id)?.name ?? null;

  const unitLabel = (unit: string) => {
    const map: Record<string, string> = {
      "person/night": t("extras.perPersonNight"),
      "night": t("extras.perNight"),
      "one-way": t("extras.oneWay"),
      "flat": t("extras.flatFee"),
    };
    return map[unit] || unit;
  };

  const [extras, setExtras] = useState<Extra[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [formBaseline, setFormBaseline] = useState("");
  const currentForm = useMemo(() => JSON.stringify(form), [form]);
  const isDirty = useDirtyForm(currentForm, formBaseline);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchExtras = () => {
    setError(null);
    fetch("/api/extras")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setExtras(data);
      })
      .catch(() => setError("Failed to load"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    requestAnimationFrame(() => fetchExtras());
  }, []);

  const openAdd = () => {
    setEditingId(null);
    const initial = { ...emptyForm };
    setForm(initial);
    setFormBaseline(JSON.stringify(initial));
    setDialogOpen(true);
  };

  const openEdit = (extra: Extra) => {
    setEditingId(extra.id);
    const initial: FormData = {
      name: extra.name,
      price: String(extra.price),
      unit: extra.unit,
      icon: extra.icon || "",
    };
    setForm(initial);
    setFormBaseline(JSON.stringify(initial));
    setDialogOpen(true);
  };

  const handleDialogOpenChange = (open: boolean) => {
    if (!open && isDirty) {
      if (!window.confirm(t("common.unsavedDiscard"))) return;
    }
    setDialogOpen(open);
    if (!open) setFormBaseline("");
  };

  const handleSave = async () => {
    setSaving(true);
    const payload = {
      ...(editingId ? { id: editingId } : {}),
      name: form.name,
      price: parseFloat(form.price),
      unit: form.unit,
      icon: form.icon || null,
    };

    await fetch("/api/extras/manage", {
      method: editingId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setSaving(false);
    setDialogOpen(false);
    toast.success(editingId ? t("toast.extraUpdated") : t("toast.extraCreated"));
    if (!editingId) analytics.extraAdded();
    fetchExtras();
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    const deleted = extras.find((e) => e.id === deletingId);
    await fetch("/api/extras/manage", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: deletingId }),
    });
    setDeleteDialogOpen(false);
    setDeletingId(null);
    fetchExtras();
    if (deleted) {
      pushUndo({
        label: t("toast.extraDeleted"),
        undo: async () => {
          await fetch("/api/extras/manage", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: deleted.name, price: deleted.price, unit: deleted.unit, active: deleted.active }),
          });
          fetchExtras();
        },
      });
    }
  };

  const handleToggle = async (extra: Extra) => {
    await fetch("/api/extras/manage", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: extra.id, active: !extra.active }),
    });
    fetchExtras();
  };

  return (
    <div className="p-2 lg:p-0 space-y-6">
      <PageHeader
        icon={Gift}
        title={t("extras.title")}
        trailing={<Badge variant="secondary">{extras.length}</Badge>}
      />
      <div className="flex justify-end -mt-4 mb-4">
        <Button size="sm" onClick={openAdd}>
          <Plus size={16} /> {t("extras.addExtra")}
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle size={16} />
          <div>
            <AlertTitle>{t("alert.error")}</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </div>
        </Alert>
      ) : loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="flex items-center gap-4">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-6 w-10 rounded-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : extras.length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <Gift size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground text-sm">{t("extras.noExtras")}</h3>
            <p className="text-sm text-muted-foreground max-w-xs">
              {t("extras.noExtrasDesc")}
            </p>
            <Button variant="outline" size="sm" className="mt-2" onClick={openAdd}>
              <Plus size={16} /> {t("extras.addExtra")}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0 divide-y divide-border">
          {extras.map((extra) => (
              <div
                key={extra.id}
                className={cn("flex items-center gap-4 px-5 py-4", !extra.active && "opacity-50")}
              >
                {/* Icon */}
                <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0 text-base" aria-hidden="true">
                  {extra.icon || "🎁"}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground">{extra.name}</span>
                    {multiProperty && (
                      <PropertyBadge propertyId={extra.property_id} propertyName={propertyName(extra.property_id)} />
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {unitLabel(extra.unit)}
                  </div>
                </div>

                {/* Price */}
                <div className="text-sm font-bold text-primary shrink-0">
                  {formatMoney(extra.price, currencyFor(extra.property_id))}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  <Switch
                    checked={extra.active}
                    onCheckedChange={() => handleToggle(extra)}
                    aria-label={extra.active ? "Deactivate" : "Activate"}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => openEdit(extra)}
                    aria-label={`Edit ${extra.name}`}
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      setDeletingId(extra.id);
                      setDeleteDialogOpen(true);
                    }}
                    aria-label={`Delete ${extra.name}`}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
          ))}
          </CardContent>
        </Card>
      )}

      {/* Add / Edit Dialog */}
      <ResponsiveDialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <ResponsiveDialogContent className="max-w-md">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {editingId ? "Edit Extra" : "Add New Extra"}
            </ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="extra-name">{t("extras.formName")}</Label>
              <Input
                id="extra-name"
                placeholder={t("extras.formNameHint")}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="extra-price">{t("extras.formPrice")}</Label>
              <Input
                id="extra-price"
                type="number"
                placeholder="0.00"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("extras.formUnit")}</Label>
              <Select
                value={form.unit}
                onValueChange={(v) =>
                  setForm({ ...form, unit: v as Extra["unit"] })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UNITS.map((u) => (
                    <SelectItem key={u.value} value={u.value}>
                      {u.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("extras.formIcon")}</Label>
              <Select value={form.icon || "🎁"} onValueChange={(v) => setForm({ ...form, icon: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[
                    { emoji: "🥐", label: "Breakfast" },
                    { emoji: "☕", label: "Coffee" },
                    { emoji: "🍳", label: "Brunch" },
                    { emoji: "🅿️", label: "Parking" },
                    { emoji: "🚐", label: "Transfer" },
                    { emoji: "✈️", label: "Airport" },
                    { emoji: "🕐", label: "Late check-out" },
                    { emoji: "🛁", label: "Spa" },
                    { emoji: "🧹", label: "Cleaning" },
                    { emoji: "🛏️", label: "Extra bed" },
                    { emoji: "🍷", label: "Wine" },
                    { emoji: "🎉", label: "Event" },
                    { emoji: "🚗", label: "Car rental" },
                    { emoji: "🚲", label: "Bike rental" },
                    { emoji: "🏊", label: "Pool" },
                    { emoji: "💆", label: "Massage" },
                    { emoji: "🐕", label: "Pet fee" },
                    { emoji: "👶", label: "Baby cot" },
                    { emoji: "🎁", label: "Other" },
                  ].map((item) => (
                    <SelectItem key={item.emoji} value={item.emoji}>
                      <span className="inline-flex items-center gap-2">
                        <span className="text-lg">{item.emoji}</span>
                        <span>{item.label}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => handleDialogOpenChange(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              className="flex-1"
              onClick={handleSave}
              disabled={saving || !isDirty || !form.name || !form.price}
            >
              {saving ? t("extras.formSaving") : editingId ? t("extras.formUpdate") : t("extras.formCreate")}
            </Button>
            </div>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* Delete Confirmation Dialog */}
      <ResponsiveDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <ResponsiveDialogContent className="max-w-sm">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("extras.deleteTitle")}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          <p className="text-base text-muted-foreground">
            {t("extras.deleteConfirm")}
          </p>
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setDeleteDialogOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={handleDelete}
            >
              {t("common.delete")}
            </Button>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
  );
}
