"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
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
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Gift, Plus, Pencil, Trash2, AlertCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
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
  const [extras, setExtras] = useState<Extra[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);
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
    fetchExtras();
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (extra: Extra) => {
    setEditingId(extra.id);
    setForm({
      name: extra.name,
      price: String(extra.price),
      unit: extra.unit,
      icon: extra.icon || "",
    });
    setDialogOpen(true);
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
    toast.success(editingId ? "Extra updated" : "Extra created");
    fetchExtras();
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    await fetch("/api/extras/manage", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: deletingId }),
    });
    setDeleteDialogOpen(false);
    setDeletingId(null);
    toast.success("Extra deleted");
    fetchExtras();
  };

  const handleToggle = async (extra: Extra) => {
    await fetch("/api/extras/manage", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: extra.id, active: !extra.active }),
    });
    toast.success("Extra updated");
    fetchExtras();
  };

  return (
    <div className="p-4 lg:p-0 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Gift size={20} className="text-primary" />
          <h2 className="text-lg font-semibold text-foreground">{t("extras.title")}</h2>
          <Badge variant="secondary" className="ml-1">
            {extras.length}
          </Badge>
        </div>
        <Button size="sm" onClick={openAdd}>
          <Plus size={16} /> {t("extras.addExtra")}
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-5 flex items-center gap-4">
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
            <h3 className="font-semibold text-foreground">No extras yet</h3>
            <p className="text-base text-muted-foreground max-w-xs">
              Add extras like breakfast, parking, or airport transfer to offer
              guests more options.
            </p>
            <Button size="sm" className="mt-2" onClick={openAdd}>
              <Plus size={16} /> {t("extras.addExtra")}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {extras.map((extra) => (
            <Card
              key={extra.id}
              className={cn(!extra.active && "opacity-60")}
            >
              <CardContent className="p-5 flex items-center gap-4">
                {/* Icon */}
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 text-lg">
                  {extra.icon || "🎁"}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground">{extra.name}</div>
                  <div className="text-sm text-muted-foreground">
                    &euro;{extra.price} &middot;{" "}
                    {UNITS.find((u) => u.value === extra.unit)?.label || extra.unit}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={extra.active}
                      onCheckedChange={() => handleToggle(extra)}
                    />
                    <span className={`text-xs font-medium ${extra.active ? "text-green-600" : "text-muted-foreground"}`}>
                      {extra.active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => openEdit(extra)}
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive"
                    onClick={() => {
                      setDeletingId(extra.id);
                      setDeleteDialogOpen(true);
                    }}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit Extra" : "Add New Extra"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="extra-name">Name</Label>
              <Input
                id="extra-name"
                placeholder="e.g. Breakfast"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="extra-price">Price (&euro;)</Label>
              <Input
                id="extra-price"
                type="number"
                placeholder="0.00"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Unit</Label>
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
              <Label htmlFor="extra-icon">Icon (emoji)</Label>
              <Input
                id="extra-icon"
                placeholder="e.g. 🥐"
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
              />
            </div>
            <Button
              className="w-full"
              onClick={handleSave}
              disabled={saving || !form.name || !form.price}
            >
              {saving ? "Saving..." : editingId ? "Update Extra" : "Create Extra"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Extra</DialogTitle>
          </DialogHeader>
          <p className="text-base text-muted-foreground">
            Are you sure you want to delete this extra? This action cannot be
            undone.
          </p>
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={handleDelete}
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
