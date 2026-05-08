"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Copy, ExternalLink, Check as CheckIcon, Edit3, Link as LinkIcon, AlertTriangle, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { toast } from "sonner";
import { HANDLE_REGEX } from "@/lib/host-handle/generate";

type OwnedProperty = { id: string; name: string };

// Self-contained section dropped into Settings → Property. Fetches the
// host's current handle + owned properties on mount, exposes copy + open
// + embed actions, and an edit-handle dialog with debounced availability
// check. Decoupled from the property form's dirty/save state — handle
// changes commit immediately on dialog confirm.
export function BookingLinkSection() {
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState("");
  const [handle, setHandle] = useState<string | null>(null);
  const [properties, setProperties] = useState<OwnedProperty[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    const load = async () => {
      try {
        const [profileRes, propsRes] = await Promise.all([
          fetch("/api/property"),
          fetch("/api/properties"),
        ]);
        const profile = profileRes.ok ? await profileRes.json() : null;
        const props = propsRes.ok ? await propsRes.json() : [];
        // The /api/property endpoint may not yet return host_profiles.handle
        // for every plan; we fall back to a separate fetch if missing.
        let h = profile?.host_handle ?? null;
        if (!h) {
          const r = await fetch("/api/host/me");
          if (r.ok) {
            const me = await r.json();
            h = me?.handle ?? null;
          }
        }
        setHandle(h);
        setProperties(Array.isArray(props) ? props : props ? [props] : []);
      } catch {
        // silent — section just renders empty state below
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const copy = useCallback(async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
      toast.success(t("host.settings.copied"));
    } catch {
      toast.error(t("common.error"));
    }
  }, [t]);

  if (loading) {
    return (
      <Card>
        <CardContent>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner /> {t("common.loading")}
          </div>
        </CardContent>
      </Card>
    );
  }

  const hostUrl = handle ? `${origin}/h/${handle}` : null;

  return (
    <Card>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-2">
          <LinkIcon size={18} className="text-primary" />
          <h3 className="font-semibold text-foreground text-base">{t("host.settings.title")}</h3>
        </div>

        {/* Host link */}
        {hostUrl && (
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Sparkles size={14} className="text-primary" />
              {t("host.settings.hostLink")}
            </Label>
            <div className="flex gap-2">
              <Input value={hostUrl} readOnly className="font-mono" />
              <Button
                size="icon"
                variant="outline"
                onClick={() => copy(hostUrl, "host")}
                aria-label={t("host.settings.copy")}
              >
                {copied === "host" ? <CheckIcon /> : <Copy />}
              </Button>
              <Button size="icon" variant="outline" asChild>
                <a href={hostUrl} target="_blank" rel="noreferrer" aria-label={t("host.settings.open")}>
                  <ExternalLink />
                </a>
              </Button>
              <EditHandleDialog
                open={editOpen}
                onOpenChange={setEditOpen}
                currentHandle={handle ?? ""}
                onSaved={(newHandle) => setHandle(newHandle)}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {t("host.settings.hostLinkHint")}
            </p>
          </div>
        )}

        {/* Per-property links — same row pattern as host link for visual
             consistency: Label per property, Input with the URL, then the
             same outline copy + open buttons. Earlier this was a custom
             bordered <li> with text-only URL — different rendering for the
             same shape of data, plus ghost-vs-outline button mismatch. */}
        {properties.length > 0 && (
          <div className="space-y-3">
            <Label>{t("host.settings.perPropertyLinks")}</Label>
            <div className="space-y-3">
              {properties.map((p) => {
                const url = `${origin}/book/${p.id}`;
                return (
                  <div key={p.id} className="space-y-1.5">
                    <div className="text-sm font-medium text-foreground">{p.name}</div>
                    <div className="flex gap-2">
                      <Input value={url} readOnly className="font-mono" />
                      <Button
                        size="icon"
                        variant="outline"
                        onClick={() => copy(url, `prop-${p.id}`)}
                        aria-label={t("host.settings.copy")}
                      >
                        {copied === `prop-${p.id}` ? <CheckIcon /> : <Copy />}
                      </Button>
                      <Button size="icon" variant="outline" asChild aria-label={t("host.settings.open")}>
                        <a href={url} target="_blank" rel="noreferrer">
                          <ExternalLink />
                        </a>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Edit handle dialog ────────────────────────────────────────────────
interface EditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentHandle: string;
  onSaved: (newHandle: string) => void;
}

function EditHandleDialog({ open, onOpenChange, currentHandle, onSaved }: EditDialogProps) {
  const { t } = useI18n();
  const [value, setValue] = useState(currentHandle);
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<"idle" | "available" | "unavailable" | "invalid" | "reserved">("idle");
  const [saving, setSaving] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (open) {
      setValue(currentHandle);
      setStatus("idle");
    }
  }, [open, currentHandle]);

  useEffect(() => {
    if (!open) return;
    if (!value || value === currentHandle) {
      setStatus("idle");
      return;
    }
    if (!HANDLE_REGEX.test(value)) {
      setStatus("invalid");
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setChecking(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/host/handle-available?handle=${encodeURIComponent(value)}`);
        const data = await res.json();
        if (data.available) setStatus("available");
        else if (data.reason === "reserved") setStatus("reserved");
        else if (data.reason === "invalid_chars" || data.reason === "too_short" || data.reason === "too_long") {
          setStatus("invalid");
        } else setStatus("unavailable");
      } catch {
        setStatus("unavailable");
      } finally {
        setChecking(false);
      }
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value, open, currentHandle]);

  const handleSave = async () => {
    if (status !== "available") return;
    setSaving(true);
    try {
      const res = await fetch("/api/host/handle", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: value }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Failed");
        return;
      }
      const data = await res.json();
      onSaved(data.handle);
      onOpenChange(false);
      toast.success(t("host.editDialog.saved"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="icon" variant="outline" aria-label={t("host.settings.editHandle")}>
          <Edit3 />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("host.editDialog.title")}</DialogTitle>
          <DialogDescription>{t("host.editDialog.description")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Alert variant="warning">
            <AlertTriangle size={14} />
            <AlertDescription>
              {t("host.editDialog.warning")}
            </AlertDescription>
          </Alert>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground font-mono">bedly.io/h/</span>
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
              placeholder="casa-galati"
              className="font-mono"
              maxLength={32}
              autoFocus
            />
          </div>
          <div className="text-xs h-4">
            {checking && <span className="text-muted-foreground">…</span>}
            {!checking && status === "available" && <span className="text-success-foreground">✓ {t("host.editDialog.available")}</span>}
            {!checking && status === "unavailable" && <span className="text-destructive">✗ {t("host.editDialog.unavailable")}</span>}
            {!checking && status === "invalid" && <span className="text-destructive">✗ {t("host.editDialog.invalid")}</span>}
            {!checking && status === "reserved" && <span className="text-destructive">✗ {t("host.editDialog.reserved")}</span>}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("host.editDialog.cancel")}
          </Button>
          <Button
            onClick={handleSave}
            disabled={status !== "available" || saving || value === currentHandle}
          >
            {saving ? <Spinner /> : t("host.editDialog.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
