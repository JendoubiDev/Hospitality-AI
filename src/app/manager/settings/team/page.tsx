"use client";

import { useState, useEffect, useMemo } from "react";
import { analytics } from "@/lib/analytics/events";
import { useI18n } from "@/lib/i18n/context";
import { useDirtyForm } from "@/lib/hooks/use-dirty-form";
import { SettingsHeader } from "@/components/manager/SettingsHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader, ResponsiveDialogTitle, ResponsiveDialogDescription, ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { Users, Plus, Edit3, UserX, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FeatureGate } from "@/components/manager/FeatureGate";

type TeamMember = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  active: boolean;
};

export default function TeamSettingsPage() {
  const { t } = useI18n();
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", role: "collaborator" });
  // Snapshot of the form taken when the dialog opens. Compared against the
  // live form to determine whether the user has any unsaved edits.
  const [formBaseline, setFormBaseline] = useState("");
  const currentForm = useMemo(() => JSON.stringify(form), [form]);
  const isDirty = useDirtyForm(currentForm, formBaseline);

  // Confirmation dialogs
  // `removeDialog` powers a combined Deactivate/Delete prompt for active
  // members (and is also reachable from inside the Edit dialog footer).
  // `deleteDialog` is the simpler delete-only confirm for already-inactive rows.
  const [removeDialog, setRemoveDialog] = useState<TeamMember | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<TeamMember | null>(null);

  const fetchTeam = () => {
    fetch("/api/team")
      .then((r) => r.json())
      .then((data) => setTeam(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchTeam(); }, []);

  const openAdd = () => {
    setEditingMember(null);
    const initial = { name: "", email: "", phone: "", role: "collaborator" };
    setForm(initial);
    setFormBaseline(JSON.stringify(initial));
    setDialogOpen(true);
  };

  const openEdit = (m: TeamMember) => {
    setEditingMember(m);
    const initial = { name: m.name, email: m.email, phone: m.phone || "", role: m.role };
    setForm(initial);
    setFormBaseline(JSON.stringify(initial));
    setDialogOpen(true);
  };

  // Close-with-dirty guard: ask the user before discarding changes.
  // Triggered by ResponsiveDialog onOpenChange when the user clicks the
  // backdrop, presses Escape, or hits the Cancel button.
  const handleDialogOpenChange = (open: boolean) => {
    if (!open && isDirty) {
      if (!window.confirm(t("common.unsavedDiscard"))) return;
    }
    setDialogOpen(open);
    if (!open) setFormBaseline(""); // reset so a stale baseline doesn't leak into next open
  };

  const handleSave = async () => {
    if (!form.name || !form.email) return;
    setSaving(true);
    try {
      if (editingMember) {
        const res = await fetch("/api/team", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingMember.id, name: form.name, phone: form.phone, role: form.role }),
        });
        if (!res.ok) throw new Error();
        toast.success(t("team.memberUpdated"));
        setDialogOpen(false);
      } else {
        const res = await fetch("/api/team", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        toast.success(t("team.inviteSent"));
        analytics.teamMemberInvited();
        setDialogOpen(false);
      }
      fetchTeam();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.error"));
    }
    setSaving(false);
  };

  const confirmDeactivateFromRemove = async () => {
    if (!removeDialog) return;
    try {
      await fetch(`/api/team?id=${removeDialog.id}`, { method: "DELETE" });
      toast.success(t("team.deactivated"));
      fetchTeam();
    } catch { toast.error(t("common.error")); }
    setRemoveDialog(null);
  };

  const confirmDeleteFromRemove = async () => {
    if (!removeDialog) return;
    try {
      await fetch(`/api/team?id=${removeDialog.id}&permanent=true`, { method: "DELETE" });
      toast.success(t("team.deleted"));
      fetchTeam();
    } catch { toast.error(t("common.error")); }
    setRemoveDialog(null);
  };

  const confirmDelete = async () => {
    if (!deleteDialog) return;
    try {
      await fetch(`/api/team?id=${deleteDialog.id}&permanent=true`, { method: "DELETE" });
      toast.success(t("team.deleted"));
      fetchTeam();
    } catch { toast.error(t("common.error")); }
    setDeleteDialog(null);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-48" /></div>
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <FeatureGate feature="team_management" title={t("team.title")}>
    <div className="space-y-6">
      <SettingsHeader icon={Users} title={t("settings.team")} subtitle={t("settings.teamSubtitle")} />
      {team.length > 0 && (
        <div className="flex justify-end">
          <Button size="sm" onClick={openAdd}>
            <Plus size={14} className="mr-1" /> {t("team.addMember")}
          </Button>
        </div>
      )}

      {/* Team list */}
      <Card>
        <CardContent className="p-0">
          {team.length === 0 ? (
            <div className="py-12 flex flex-col items-center text-center gap-3 px-4">
              <Users size={40} className="text-muted-foreground" />
              <h3 className="font-semibold text-foreground text-sm">{t("team.emptyTitle")}</h3>
              <p className="text-sm text-muted-foreground max-w-xs">{t("team.emptyDesc")}</p>
              <Button size="sm" onClick={openAdd} className="mt-2">
                <Plus size={14} className="mr-1" /> {t("team.addMember")}
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {team.map((m) => (
                <div key={m.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                      {m.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-foreground truncate">{m.name}</div>
                      <div className="text-sm text-muted-foreground truncate">{m.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pl-13 sm:pl-0">
                    <Badge variant={m.role === "manager" ? "default" : "secondary"} className="capitalize">
                      {m.role === "manager" ? t("team.manager") : t("team.collaborator")}
                    </Badge>
                    <Badge variant={m.active ? "success" : "warning"}>
                      {m.active ? t("common.active") : t("common.inactive")}
                    </Badge>
                    <div className="flex gap-1 ml-auto sm:ml-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(m)} aria-label={t("common.edit")}>
                        <Edit3 size={14} />
                      </Button>
                      {m.active && (
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setRemoveDialog(m)} aria-label={t("team.removeMember")}>
                          <UserX size={14} />
                        </Button>
                      )}
                      {!m.active && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteDialog(m)} aria-label={t("common.delete")}>
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <ResponsiveDialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{editingMember ? t("team.editMember") : t("team.addMember")}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t("team.name")}</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>{t("team.email")}</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={!!editingMember} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("team.phone")}</Label>
                <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>{t("team.role")}</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="collaborator">{t("team.collaborator")}</SelectItem>
                    <SelectItem value="manager">{t("team.manager")}</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {form.role === "manager" ? t("team.managerDesc") : t("team.collaboratorDesc")}
                </p>
              </div>
            </div>
            <ResponsiveDialogFooter className="sm:justify-between">
              {editingMember && editingMember.active ? (
                <Button
                  variant="ghost"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => {
                    setRemoveDialog(editingMember);
                    setDialogOpen(false);
                  }}
                >
                  <Trash2 size={14} className="mr-1" />
                  {t("team.removeMember")}
                </Button>
              ) : <span />}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => handleDialogOpenChange(false)}>{t("common.cancel")}</Button>
                <Button onClick={handleSave} disabled={saving || !isDirty || !form.name || !form.email}>
                  {saving ? "..." : editingMember ? t("team.update") : t("team.create")}
                </Button>
              </div>
            </ResponsiveDialogFooter>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* Remove member dialog (combined: deactivate or delete) */}
      <ResponsiveDialog open={!!removeDialog} onOpenChange={(o) => { if (!o) setRemoveDialog(null); }}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("team.removeTitle").replace("{name}", removeDialog?.name || "")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{t("team.removeDesc")}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter className="flex-col gap-2 sm:flex-row sm:gap-2">
            <Button variant="outline" onClick={() => setRemoveDialog(null)} className="sm:mr-auto">
              {t("common.cancel")}
            </Button>
            <Button variant="secondary" onClick={confirmDeactivateFromRemove}>
              {t("team.deactivateAction")}
            </Button>
            <Button variant="destructive" onClick={confirmDeleteFromRemove}>
              {t("team.deleteAction")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* Delete Confirmation Dialog */}
      <ResponsiveDialog open={!!deleteDialog} onOpenChange={(o) => { if (!o) setDeleteDialog(null); }}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("team.deleteTitle").replace("{name}", deleteDialog?.name || "")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>{t("team.deleteDesc")}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteDialog(null)}>{t("common.cancel")}</Button>
            <Button variant="destructive" onClick={confirmDelete}>{t("common.delete")}</Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </div>
    </FeatureGate>
  );
}
