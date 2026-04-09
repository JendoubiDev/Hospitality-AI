"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Settings, AlertCircle, Users, Plus, Edit3, UserX, Trash2 } from "lucide-react";
import { toast } from "sonner";

type PropertyData = {
  id: string;
  name: string;
  address: string | null;
  description: string | null;
  settings: {
    checkInTime?: string;
    checkOutTime?: string;
    houseRules?: string;
    [key: string]: unknown;
  };
};

type TeamMember = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  active: boolean;
};

export default function SettingsPage() {
  const { t } = useI18n();
  const [property, setProperty] = useState<PropertyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Team state
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [teamSaving, setTeamSaving] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [teamForm, setTeamForm] = useState({ name: "", email: "", phone: "", role: "collaborator" });

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [checkInTime, setCheckInTime] = useState("15:00");
  const [checkOutTime, setCheckOutTime] = useState("11:00");
  const [houseRules, setHouseRules] = useState("");

  const fetchProperty = () => {
    setError(null);
    fetch("/api/property")
      .then((r) => r.json())
      .then((data) => {
        if (data && !data.error) {
          setProperty(data);
          setName(data.name || "");
          setAddress(data.address || "");
          setDescription(data.description || "");
          setCheckInTime(data.settings?.checkInTime || "15:00");
          setCheckOutTime(data.settings?.checkOutTime || "11:00");
          setHouseRules(data.settings?.houseRules || "");
        }
      })
      .catch(() => setError("Failed to load"))
      .finally(() => setLoading(false));
  };

  const fetchTeam = () => {
    fetch("/api/team")
      .then((r) => r.json())
      .then((data) => setTeam(Array.isArray(data) ? data : []))
      .catch(() => {});
  };

  useEffect(() => {
    fetchProperty();
    fetchTeam();
  }, []);

  const openAddMember = () => {
    setEditingMember(null);
    setTempPassword(null);
    setTeamForm({ name: "", email: "", phone: "", role: "collaborator" });
    setTeamDialogOpen(true);
  };

  const openEditMember = (m: TeamMember) => {
    setEditingMember(m);
    setTempPassword(null);
    setTeamForm({ name: m.name, email: m.email, phone: m.phone || "", role: m.role });
    setTeamDialogOpen(true);
  };

  const handleTeamSave = async () => {
    if (!teamForm.name || !teamForm.email) return;
    setTeamSaving(true);
    try {
      if (editingMember) {
        const res = await fetch("/api/team", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingMember.id, name: teamForm.name, phone: teamForm.phone, role: teamForm.role }),
        });
        if (!res.ok) throw new Error();
        toast.success("Member updated");
        setTeamDialogOpen(false);
      } else {
        const res = await fetch("/api/team", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(teamForm),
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
    setTeamSaving(false);
  };

  const handleDeactivate = async (id: string) => {
    try {
      await fetch(`/api/team?id=${id}`, { method: "DELETE" });
      toast.success("Member deactivated");
      fetchTeam();
    } catch {
      toast.error("Failed to deactivate");
    }
  };

  const handleDeleteMember = async (id: string) => {
    if (!confirm("Delete this member permanently? This cannot be undone.")) return;
    try {
      await fetch(`/api/team?id=${id}&permanent=true`, { method: "DELETE" });
      toast.success("Member deleted");
      fetchTeam();
    } catch {
      toast.error("Failed to delete");
    }
  };

  const handleSave = async () => {
    if (!property) return;
    setSaving(true);

    await fetch("/api/property", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        address,
        description,
        settings: {
          ...property.settings,
          checkInTime,
          checkOutTime,
          houseRules,
        },
      }),
    });

    setSaving(false);
    toast.success("Settings saved");
  };

  if (loading) {
    return (
      <div className="p-4 lg:p-0 space-y-6">
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-5 rounded" />
          <Skeleton className="h-5 w-40" />
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-4">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 lg:p-0 space-y-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-0 space-y-6">
      <div className="flex items-center gap-2">
        <Settings size={20} className="text-primary" />
        <h2 className="text-lg font-semibold text-foreground">
          {t("settings.title")}
        </h2>
      </div>

      {/* Property Info */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">General Information</h3>

          <div className="space-y-2">
            <Label htmlFor="prop-name">Property Name</Label>
            <Input
              id="prop-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-address">Address</Label>
            <Input
              id="prop-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-description">Description</Label>
            <Textarea
              id="prop-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Check-in / Check-out */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">Check-in &amp; Check-out</h3>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="checkin-time">Check-in Time</Label>
              <Input
                id="checkin-time"
                type="time"
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="checkout-time">Check-out Time</Label>
              <Input
                id="checkout-time"
                type="time"
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* House Rules */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground mb-3">House Rules</h3>

          <div className="space-y-2">
            <Label htmlFor="house-rules">Rules (one per line)</Label>
            <Textarea
              id="house-rules"
              rows={6}
              placeholder="No smoking indoors&#10;Quiet hours: 22:00 - 08:00&#10;..."
              value={houseRules}
              onChange={(e) => setHouseRules(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Save */}
      <div className="flex items-center gap-3">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : t("settings.save")}
        </Button>
      </div>

      <Separator className="my-4" />

      {/* Team Management */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users size={20} className="text-primary" />
          <h2 className="text-lg font-semibold text-foreground">Team</h2>
          <Badge variant="secondary">{team.length}</Badge>
        </div>
        <Button size="sm" onClick={openAddMember}>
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
                <div key={m.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center shrink-0 text-sm font-bold text-foreground">
                    {m.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-foreground">{m.name}</div>
                    <div className="text-sm text-muted-foreground">{m.email}</div>
                  </div>
                  <Badge variant={m.role === "manager" ? "default" : "secondary"} className="capitalize">
                    {m.role}
                  </Badge>
                  <Badge variant={m.active ? "success" : "warning"}>
                    {m.active ? "Active" : "Inactive"}
                  </Badge>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditMember(m)}>
                      <Edit3 size={14} />
                    </Button>
                    {m.active && (
                      <Button variant="ghost" size="icon" className="h-8 w-8" title="Deactivate" onClick={() => handleDeactivate(m.id)}>
                        <UserX size={14} />
                      </Button>
                    )}
                    {!m.active && (
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Delete permanently" onClick={() => handleDeleteMember(m.id)}>
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Team Dialog */}
      <Dialog open={teamDialogOpen} onOpenChange={setTeamDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingMember ? "Edit Member" : tempPassword ? "Member Created" : "Add Member"}</DialogTitle>
          </DialogHeader>

          {tempPassword ? (
            <div className="space-y-4">
              <Alert>
                <AlertDescription>
                  Member created. Share these credentials:
                </AlertDescription>
              </Alert>
              <div className="space-y-2 bg-muted rounded-lg p-4">
                <div className="text-sm"><span className="font-medium">Email:</span> {teamForm.email}</div>
                <div className="text-sm"><span className="font-medium">Password:</span> <code className="bg-background px-2 py-0.5 rounded">{tempPassword}</code></div>
              </div>
              <p className="text-xs text-muted-foreground">The collaborator should change their password after first login.</p>
              <DialogFooter>
                <Button onClick={() => { setTeamDialogOpen(false); setTempPassword(null); }}>Done</Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={teamForm.email} onChange={(e) => setTeamForm({ ...teamForm, email: e.target.value })} disabled={!!editingMember} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input type="tel" value={teamForm.phone} onChange={(e) => setTeamForm({ ...teamForm, phone: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select value={teamForm.role} onValueChange={(v) => setTeamForm({ ...teamForm, role: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="collaborator">Collaborator</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setTeamDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleTeamSave} disabled={teamSaving || !teamForm.name || !teamForm.email}>
                  {teamSaving ? "Saving..." : editingMember ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
