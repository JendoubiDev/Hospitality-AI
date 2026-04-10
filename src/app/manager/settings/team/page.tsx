"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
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
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", role: "collaborator" });

  const fetchTeam = () => {
    fetch("/api/team")
      .then((r) => r.json())
      .then((data) => setTeam(Array.isArray(data) ? data : []))
      .catch(() => toast.error("Failed to load team"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchTeam(); }, []);

  const openAdd = () => {
    setEditingMember(null);
    setTempPassword(null);
    setForm({ name: "", email: "", phone: "", role: "collaborator" });
    setDialogOpen(true);
  };

  const openEdit = (m: TeamMember) => {
    setEditingMember(m);
    setTempPassword(null);
    setForm({ name: m.name, email: m.email, phone: m.phone || "", role: m.role });
    setDialogOpen(true);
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
        toast.success("Member updated");
        setDialogOpen(false);
      } else {
        const res = await fetch("/api/team", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setTempPassword(data.temporaryPassword);
        toast.success("Member created");
      }
      fetchTeam();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    }
    setSaving(false);
  };

  const handleDeactivate = async (id: string) => {
    try {
      await fetch(`/api/team?id=${id}`, { method: "DELETE" });
      toast.success("Member deactivated");
      fetchTeam();
    } catch { toast.error("Failed to deactivate"); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this member permanently? This cannot be undone.")) return;
    try {
      await fetch(`/api/team?id=${id}&permanent=true`, { method: "DELETE" });
      toast.success("Member deleted");
      fetchTeam();
    } catch { toast.error("Failed to delete"); }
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
    <FeatureGate feature="team_management" title="Team Management">
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users size={20} className="text-primary" />
          <h3 className="font-semibold text-foreground">Team</h3>
          <Badge variant="secondary">{team.length}</Badge>
        </div>
        <Button size="sm" onClick={openAdd}>
          <Plus size={16} className="mr-1" /> Add Member
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {team.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <Users size={40} className="mx-auto mb-3 text-muted-foreground/30" />
              <p className="text-base">No team members yet</p>
              <p className="text-sm">Add collaborators to assign them tasks</p>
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
                    <Badge variant={m.role === "manager" ? "default" : "secondary"} className="capitalize">{m.role}</Badge>
                    <Badge variant={m.active ? "success" : "warning"}>{m.active ? "Active" : "Inactive"}</Badge>
                    <div className="flex gap-1 ml-auto sm:ml-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(m)}><Edit3 size={14} /></Button>
                      {m.active && (
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Deactivate" onClick={() => handleDeactivate(m.id)}><UserX size={14} /></Button>
                      )}
                      {!m.active && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Delete permanently" onClick={() => handleDelete(m.id)}><Trash2 size={14} /></Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingMember ? "Edit Member" : tempPassword ? "Member Created" : "Add Member"}</DialogTitle>
          </DialogHeader>

          {tempPassword ? (
            <div className="space-y-4">
              <Alert><AlertDescription>Member created. Share these credentials:</AlertDescription></Alert>
              <div className="space-y-2 bg-muted rounded-lg p-4">
                <div className="text-sm"><span className="font-medium">Email:</span> {form.email}</div>
                <div className="text-sm"><span className="font-medium">Password:</span> <code className="bg-background px-2 py-0.5 rounded">{tempPassword}</code></div>
              </div>
              <p className="text-xs text-muted-foreground">The collaborator should change their password after first login.</p>
              <DialogFooter>
                <Button onClick={() => { setDialogOpen(false); setTempPassword(null); }}>Done</Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={!!editingMember} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="collaborator">Collaborator</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>{t("common.cancel")}</Button>
                <Button onClick={handleSave} disabled={saving || !form.name || !form.email}>
                  {saving ? "..." : editingMember ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
    </FeatureGate>
  );
}
