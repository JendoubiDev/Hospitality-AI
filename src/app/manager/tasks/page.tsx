"use client";

import { useState, useEffect, useMemo } from "react";
import { useDirtyForm } from "@/lib/hooks/use-dirty-form";
import { localISODate } from "@/lib/utils/local-date";
import { analytics } from "@/lib/analytics/events";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import { useUndo } from "@/lib/undo/context";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { ClipboardList, Plus, Edit3, Trash2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { FeatureGate } from "@/components/manager/FeatureGate";
import { PageHeader } from "@/components/manager/PageHeader";
import { ListPageToolbar } from "@/components/manager/ListPageToolbar";
import { useScope } from "@/lib/scope/context";
import { PropertyBadge } from "@/components/ui/property-badge";

type Task = {
  id: string;
  description: string;
  type: string | null;
  assignee: string | null;
  due_date: string | null;
  status: string;
  priority: string;
  property_id?: string;
  properties?: { id: string; name: string } | null;
};

const TASK_TYPES = ["cleaning", "maintenance", "supplies", "guest-request", "custom"];
const PRIORITIES = ["high", "medium", "low"];

const priorityDot: Record<string, string> = {
  high: "bg-destructive",
  medium: "bg-primary",
  low: "bg-muted-foreground/40",
};

// typeBadgeLabel moved inside component for i18n access

const LOCALE_BCP47: Record<string, string> = { en: "en-GB", it: "it-IT", de: "de-DE", fr: "fr-FR" };

function formatDueDate(raw: string, locale: string): string {
  const parsed = new Date(raw.includes("T") ? raw : `${raw}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString(LOCALE_BCP47[locale] || "en-GB", { day: "numeric", month: "short" });
}

export default function TasksPage() {
  const { t, locale } = useI18n();
  const { has, propertyId: activePropertyId } = usePlan();
  const isMulti = has("multi_property");
  const { scope, properties: scopeProperties } = useScope();
  const { pushUndo } = useUndo();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [saving, setSaving] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [pickedPropertyId, setPickedPropertyId] = useState<string>("");
  // Assignee dropdown options. We keep storing the name string in tasks.assignee
  // (no backend migration), but the UI is now a Select sourced from /api/team
  // plus the current property owner — collaborators aren't part of team_members
  // until invited, and the owner never is.
  const [assignees, setAssignees] = useState<{ name: string; label: string }[]>([]);

  const typeBadgeLabel: Record<string, string> = {
    cleaning: t("tasks.cleaning"),
    maintenance: t("tasks.maintenance"),
    supplies: t("tasks.supplies"),
    "guest-request": t("tasks.guestRequest"),
    guest: t("tasks.guestRequest"),
    custom: t("tasks.custom"),
  };

  const priorityLabel: Record<string, string> = {
    high: t("tasks.priority.high"),
    medium: t("tasks.priority.medium"),
    low: t("tasks.priority.low"),
  };

  // Form state
  const [form, setForm] = useState({
    description: "",
    type: "custom",
    assignee: "",
    due_date: "",
    priority: "medium",
  });
  const [formBaseline, setFormBaseline] = useState("");
  const currentForm = useMemo(() => JSON.stringify(form), [form]);
  const isDirty = useDirtyForm(currentForm, formBaseline);

  const fetchTasks = () => {
    fetch("/api/tasks")
      .then((r) => r.json())
      .then((data) => setTasks(Array.isArray(data) ? data : []))
      .catch(() => toast.error(t("toast.loadFailed")))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchTasks(); }, [scope]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Build the assignee dropdown: own name first (labelled "Me"), then every
    // active team member. Dedup on EMAIL — name-based dedup was hiding team
    // members that happen to share a first/last name with the owner (real
    // case: a host hiring a same-named relative as collaborator). Failures
    // are silent — the form still works with the empty list.
    Promise.all([
      fetch("/api/auth/role").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/team").then((r) => (r.ok ? r.json() : [])).catch(() => []),
    ]).then(([role, team]) => {
      const list: { name: string; label: string }[] = [];
      const seenEmails = new Set<string>();
      const ownerName = (role?.name as string | undefined)?.trim();
      const ownerEmail = (role?.email as string | undefined)?.trim().toLowerCase();
      if (ownerName) {
        list.push({ name: ownerName, label: `${ownerName} (${t("tasks.assigneeMe")})` });
        if (ownerEmail) seenEmails.add(ownerEmail);
      }
      if (Array.isArray(team)) {
        for (const m of team as { name?: string; email?: string; active?: boolean }[]) {
          const n = m.name?.trim();
          if (!n || m.active === false) continue;
          const e = m.email?.trim().toLowerCase();
          if (e && seenEmails.has(e)) continue;
          list.push({ name: n, label: n });
          if (e) seenEmails.add(e);
        }
      }
      setAssignees(list);
    });
    // t is stable per locale; we deliberately don't include it in deps to avoid
    // a refetch on every render that touches the i18n context.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todayStr = localISODate(new Date());
  const nextWeekStr = localISODate(new Date(Date.now() + 7 * 86400000));

  const overdue = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < todayStr);
  const today = tasks.filter((t) => t.status !== "done" && t.due_date === todayStr);
  const upcoming = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date > todayStr && t.due_date <= nextWeekStr);
  const noDate = tasks.filter((t) => t.status !== "done" && !t.due_date);
  const completed = tasks.filter((t) => t.status === "done").slice(0, 10);

  const handleDialogOpenChange = (open: boolean) => {
    if (!open && isDirty) {
      if (!window.confirm(t("common.unsavedDiscard"))) return;
    }
    setDialogOpen(open);
    if (!open) setFormBaseline("");
  };

  const openNewDialog = () => {
    setEditingTask(null);
    const initial = { description: "", type: "custom", assignee: "", due_date: todayStr, priority: "medium" };
    setForm(initial);
    setFormBaseline(JSON.stringify(initial));
    setDialogOpen(true);
  };

  const openEditDialog = (task: Task) => {
    setEditingTask(task);
    const initial = {
      description: task.description,
      type: task.type || "custom",
      assignee: task.assignee || "",
      due_date: task.due_date || "",
      priority: task.priority,
    };
    setForm(initial);
    setFormBaseline(JSON.stringify(initial));
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.description.trim()) return;
    setSaving(true);

    try {
      if (editingTask) {
        const res = await fetch("/api/tasks", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingTask.id, ...form }),
        });
        if (!res.ok) throw new Error();
        toast.success(t("toast.taskUpdated"));
      } else {
        // Multi-property: send the explicit picker target if the host
        // chose one, otherwise the server falls back to getPropertyId().
        const targetPropertyId = isMulti ? (pickedPropertyId || activePropertyId) : "";
        const body = targetPropertyId
          ? { ...form, property_id: targetPropertyId }
          : form;
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error();
        toast.success(t("toast.taskCreated"));
        analytics.taskCreated(form.priority || "medium");
      }
      setDialogOpen(false);
      fetchTasks();
    } catch {
      toast.error(t("toast.taskSaveFailed"));
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deletingTask) return;
    const deleted = deletingTask;
    try {
      const res = await fetch(`/api/tasks?id=${deleted.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setDeleteDialogOpen(false);
      fetchTasks();
      pushUndo({
        label: t("toast.taskDeleted"),
        undo: async () => {
          await fetch("/api/tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ description: deleted.description, type: deleted.type, assignee: deleted.assignee, due_date: deleted.due_date, priority: deleted.priority }),
          });
          fetchTasks();
        },
      });
    } catch {
      toast.error(t("toast.taskDeleteFailed"));
    }
  };

  const toggleStatus = async (task: Task) => {
    const newStatus = task.status === "done" ? "pending" : "done";
    const oldStatus = task.status;
    setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: newStatus } : t));
    try {
      const res = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, status: newStatus }),
      });
      if (!res.ok) throw new Error();
      if (newStatus === "done") analytics.taskCompleted();

      pushUndo({
        label: newStatus === "done" ? t("toast.taskCompleted") : t("toast.taskReopened"),
        undo: async () => {
          setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: oldStatus } : t));
          await fetch("/api/tasks", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: task.id, status: oldStatus }),
          });
        },
      });
    } catch {
      setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: oldStatus } : t));
      toast.error(t("toast.taskUpdateFailed"));
    }
  };

  const renderTaskRow = (task: Task) => (
    <div key={task.id} className="flex items-start gap-3 py-3 px-4 hover:bg-muted/30 transition-colors group">
      <Checkbox
        checked={task.status === "done"}
        onCheckedChange={() => toggleStatus(task)}
        className="mt-0.5"
      />
      <div className="flex-1 min-w-0">
        <div className={cn("text-base font-medium", task.status === "done" && "line-through text-muted-foreground")}>
          {task.description}
        </div>
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          {task.type && (
            <Badge variant="secondary" className="text-xs">
              {typeBadgeLabel[task.type] || task.type}
            </Badge>
          )}
          {isMulti && task.property_id && task.properties?.id && (
            <PropertyBadge propertyId={task.properties.id} propertyName={task.properties.name ?? undefined} />
          )}
          {task.assignee && (
            <span className="text-xs text-muted-foreground">{task.assignee}</span>
          )}
          {task.due_date && formatDueDate(task.due_date, locale) && (
            <span className="text-xs text-muted-foreground">{formatDueDate(task.due_date, locale)}</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className={cn("h-2.5 w-2.5 rounded-full", priorityDot[task.priority] || priorityDot.medium)} title={task.priority} />
        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100" onClick={() => openEditDialog(task)} aria-label={t("common.edit")}>
          <Edit3 size={14} />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 text-destructive" onClick={() => { setDeletingTask(task); setDeleteDialogOpen(true); }} aria-label={t("common.delete")}>
          <Trash2 size={14} />
        </Button>
      </div>
    </div>
  );

  const renderSection = (title: string, items: Task[], accent?: "destructive") => {
    if (items.length === 0) return null;
    return (
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">{title}</CardTitle>
            <Badge variant={accent === "destructive" ? "destructive" : "secondary"}>{items.length}</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border">
            {items.map(renderTaskRow)}
          </div>
        </CardContent>
      </Card>
    );
  };

  if (loading) {
    return (
      <div className="p-2 lg:p-0 space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-9 w-28" />
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="space-y-3">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-36" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="p-2 lg:p-0 space-y-6">
      <FeatureGate feature="task_management" title="Task Management">
      {/* Header */}
      <PageHeader
        icon={ClipboardList}
        title={t("nav.tasks")}
        trailing={<Badge variant="secondary">{tasks.filter((t) => t.status !== "done").length}</Badge>}
      />
      {/* Filter / header-actions row */}
      <div className="-mt-4 mb-4">
        <ListPageToolbar
          filtersLabel={t("common.filters")}
          activeFilterCount={showCompleted ? 1 : 0}
          filters={
            completed.length > 0 ? (
              <label className="flex items-center gap-2 text-sm cursor-pointer shrink-0 whitespace-nowrap">
                <Checkbox
                  checked={showCompleted}
                  onCheckedChange={(v) => setShowCompleted(v === true)}
                />
                {t("tasks.showCompleted")} ({completed.length})
              </label>
            ) : undefined
          }
          action={
            <Button size="sm" onClick={openNewDialog}>
              <Plus size={16} className="mr-1" /> {t("tasks.newTask")}
            </Button>
          }
        />
      </div>

      {/* Overdue alert */}
      {overdue.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle size={16} />
          <AlertTitle>
            {overdue.length} {t("home.overdue").toLowerCase()} {overdue.length !== 1 ? t("home.tasks").toLowerCase() : t("home.tasks").toLowerCase()}
          </AlertTitle>
        </Alert>
      )}

      {/* Sections */}
      {renderSection(t("tasks.overdue"), overdue, "destructive")}
      {renderSection(t("tasks.today"), today)}
      {renderSection(t("tasks.upcoming"), upcoming)}
      {noDate.length > 0 && renderSection(t("tasks.noDate"), noDate)}

      {/* Completed — toggled via the show-completed filter in the toolbar */}
      {completed.length > 0 && showCompleted && renderSection(t("tasks.completed"), completed)}

      {tasks.filter((t) => t.status !== "done").length === 0 && (
        <Card>
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <ClipboardList size={40} className="text-muted-foreground" />
            <h3 className="font-semibold text-foreground text-sm">{t("tasks.allDone")}</h3>
            <p className="text-sm text-muted-foreground">{t("tasks.allDoneDesc")}</p>
          </CardContent>
        </Card>
      )}

      {/* New/Edit Dialog */}
      <ResponsiveDialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{editingTask ? t("tasks.editTask") : t("tasks.newTask")}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          <div className="space-y-4">
            {isMulti && scopeProperties.length > 1 && !editingTask && (
              <div className="space-y-2">
                <Label>{t("rooms.targetProperty")}</Label>
                <Select
                  value={pickedPropertyId || activePropertyId}
                  onValueChange={setPickedPropertyId}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {scopeProperties.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>{t("tasks.description")}</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder={t("tasks.descriptionPlaceholder")} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("common.type")}</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TASK_TYPES.map((tt) => <SelectItem key={tt} value={tt}>{typeBadgeLabel[tt] || tt}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("tasks.priority")}</Label>
                <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((p) => <SelectItem key={p} value={p}>{priorityLabel[p] || p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("tasks.assignee")}</Label>
                <Select
                  value={form.assignee || "__unassigned__"}
                  onValueChange={(v) => setForm({ ...form, assignee: v === "__unassigned__" ? "" : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("tasks.assigneeSelect")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__unassigned__">{t("tasks.assigneeUnassigned")}</SelectItem>
                    {/* Editing a task whose previous assignee is no longer in
                        the team list (deactivated, renamed) keeps the legacy
                        value visible so it doesn't silently disappear. */}
                    {form.assignee && !assignees.some((a) => a.name === form.assignee) && (
                      <SelectItem value={form.assignee}>{form.assignee}</SelectItem>
                    )}
                    {assignees.map((a) => (
                      <SelectItem key={a.name} value={a.name}>{a.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("tasks.dueDate")}</Label>
                <DatePicker
                  value={form.due_date}
                  onValueChange={(v) => setForm({ ...form, due_date: v })}
                  locale={LOCALE_BCP47[locale] || "en-GB"}
                />
              </div>
            </div>
          </div>
          <ResponsiveDialogFooter>
            <Button variant="outline" onClick={() => handleDialogOpenChange(false)}>{t("common.cancel")}</Button>
            <Button onClick={handleSave} disabled={saving || !form.description.trim() || !isDirty}>
              {saving ? t("tasks.saving") : editingTask ? t("tasks.update") : t("tasks.create")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* Delete confirmation */}
      <ResponsiveDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("tasks.deleteTitle")}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          <p className="text-sm text-muted-foreground">{t("tasks.deleteConfirm")}</p>
          <ResponsiveDialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>{t("common.cancel")}</Button>
            <Button variant="destructive" onClick={handleDelete}>{t("common.delete")}</Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
      </FeatureGate>
    </div>
  );
}
