"use client";

import { useState, useEffect } from "react";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { InfoPopover } from "@/components/manager/InfoPopover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Copy, Check, Plus, Trash2, RefreshCw, ExternalLink, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

function minutesAgo(iso: string | null, now: number): string {
  if (!iso) return "never";
  const m = Math.floor((now - new Date(iso).getTime()) / 60000);
  return m < 1 ? "just now" : `${m} min ago`;
}

function FeedHealthBadge({ feed }: { feed: Feed }) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  if (feed.last_error) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="destructive" className="shrink-0 text-xs cursor-help">{t("channelSync.error")}</Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p className="max-w-[240px] break-words">{feed.last_error}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  if (!feed.last_synced_at) {
    return <Badge variant="secondary" className="shrink-0 text-xs">{t("channelSync.neverSynced")}</Badge>;
  }
  const minsAgo = (now - new Date(feed.last_synced_at).getTime()) / 60000;
  if (minsAgo < 60) {
    return <Badge variant="success" className="shrink-0 text-xs">{t("channelSync.synced")}</Badge>;
  }
  if (minsAgo < 1440) {
    return <Badge className="shrink-0 bg-warning text-warning-foreground border border-warning-foreground/20 text-xs">{t("channelSync.stale")}</Badge>;
  }
  return <Badge variant="destructive" className="shrink-0 text-xs">{t("channelSync.overdue")}</Badge>;
}

interface Feed {
  id: string;
  direction: "import" | "export";
  channel: string;
  url: string | null;
  export_token: string | null;
  enabled: boolean;
  last_synced_at: string | null;
  last_error: string | null;
}

export function ChannelSync({ roomId }: { roomId: string }) {
  const { t } = useI18n();
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newChannel, setNewChannel] = useState("booking.com");
  const [newUrl, setNewUrl] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://bedly.io";

  const fetchFeeds = async () => {
    try {
      const r = await fetch(`/api/ical/feeds?roomId=${roomId}`);
      const data = await r.json();
      if (Array.isArray(data)) setFeeds(data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { fetchFeeds(); }, [roomId]);

  const exportFeed = feeds.find((f) => f.direction === "export");
  const importFeeds = feeds.filter((f) => f.direction === "import");

  const exportUrl = exportFeed?.export_token
    ? `${baseUrl}/api/ical/export?token=${exportFeed.export_token}`
    : null;

  const [generating, setGenerating] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const createExportFeed = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/ical/feeds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId, direction: "export" }),
      });
      if (res.ok) {
        await fetchFeeds();
        toast.success(t("channelSync.urlGenerated"));
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || t("toast.icalFailed"));
      }
    } catch {
      toast.error(t("toast.icalFailed"));
    }
    setGenerating(false);
  };

  const addImportFeed = async () => {
    if (!newUrl.trim()) return;
    setAdding(true);
    try {
      const res = await fetch("/api/ical/feeds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId, direction: "import", channel: newChannel, url: newUrl }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      toast.success(`${newChannel} ${t("channelSync.feedAdded")}`);
      setNewUrl("");
      fetchFeeds();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add feed");
    }
    setAdding(false);
  };

  const deleteFeed = async (id: string) => {
    await fetch(`/api/ical/feeds?id=${id}`, { method: "DELETE" });
    toast.success(t("channelSync.feedRemoved"));
    fetchFeeds();
  };

  const copyUrl = () => {
    if (exportUrl) {
      navigator.clipboard.writeText(exportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) return null;

  const lastSyncedAt = importFeeds
    .map((f) => f.last_synced_at)
    .filter(Boolean)
    .sort()
    .at(-1) ?? null;

  const syncNow = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/ical/import");
      if (res.ok) {
        const data = (await res.json()) as { synced?: number; errors?: number };
        const n = data.synced ?? 0;
        const msg = data.errors
          ? t("channelSync.syncedWithErrors").replace("{n}", String(n)).replace("{errors}", String(data.errors))
          : t("channelSync.syncedToast").replace("{n}", String(n));
        toast.success(msg);
        fetchFeeds();
      } else {
        toast.error(t("toast.icalFailed"));
      }
    } catch {
      toast.error(t("toast.icalFailed"));
    }
    setSyncing(false);
  };

  return (
    <div className="space-y-6">
      {importFeeds.length > 0 && (
        <Alert variant="warning">
          <Info className="h-4 w-4" />
          <AlertTitle className="flex items-center justify-between">
            iCal feeds sync every 30 minutes
            <Button variant="ghost" size="sm" onClick={syncNow} disabled={syncing} className="-my-1 h-7 text-xs">
              <RefreshCw size={12} className={syncing ? "animate-spin" : ""} />
              {syncing ? t("channelSync.syncing") : t("channelSync.syncNow")}
            </Button>
          </AlertTitle>
          <AlertDescription>
            There may be up to 30 minutes of delay before new OTA bookings appear.
            {lastSyncedAt && (
              <span className="block mt-1 text-xs opacity-75">Last sync: {minutesAgo(lastSyncedAt, now)}</span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Export */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <RefreshCw size={16} className="text-primary" />
          <h4 className="text-sm font-semibold text-foreground">{t("channelSync.exportTitle")}</h4>
          <InfoPopover
            title={t("channelSync.exportHowTo")}
            steps={[t("channelSync.exportStep1"), t("channelSync.exportStep2"), t("channelSync.exportStep3"), t("channelSync.exportStep4")]}
            note={t("channelSync.exportNote")}
          />
        </div>

        <div className="flex gap-2">
          <Input
            value={exportUrl || ""}
            readOnly
            placeholder={t("channelSync.urlPlaceholder")}
            className={cn("font-mono text-xs", !exportUrl && "text-muted-foreground")}
            aria-label="iCal export URL"
          />
          {exportUrl ? (
            <Button variant="outline" size="sm" onClick={copyUrl} className="shrink-0">
              {copied ? <Check size={14} className="text-primary" /> : <Copy size={14} />}
              {copied ? t("channelSync.copied") : t("channelSync.copy")}
            </Button>
          ) : (
            <Button variant="default" size="sm" onClick={createExportFeed} disabled={generating} className="shrink-0">
              {generating ? t("channelSync.generating") : t("channelSync.generate")}
            </Button>
          )}
        </div>

        {exportFeed?.last_synced_at && (
          <p className="text-xs text-muted-foreground">
            {t("channelSync.lastAccessed")}: {new Date(exportFeed.last_synced_at).toLocaleString()}
          </p>
        )}
      </div>

      <Separator />

      {/* Import */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ExternalLink size={16} className="text-primary" />
          <h4 className="text-sm font-semibold text-foreground">{t("channelSync.importTitle")}</h4>
          <InfoPopover
            title={t("channelSync.importHowTo")}
            steps={[t("channelSync.importStep1"), t("channelSync.importStep2"), t("channelSync.importStep3"), t("channelSync.importStep4")]}
            note={t("channelSync.importNote")}
          />
        </div>

        {/* Existing import feeds */}
        {importFeeds.length > 0 && (
          <div className="space-y-2">
            {importFeeds.map((feed) => (
              <div key={feed.id} className="flex items-center gap-2 p-3 rounded-lg border border-border">
                <Badge variant="secondary" className="shrink-0">{feed.channel}</Badge>
                <span className="text-xs text-muted-foreground font-mono truncate flex-1">{feed.url}</span>
                <FeedHealthBadge feed={feed} />
                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => deleteFeed(feed.id)} aria-label={`Remove ${feed.channel} feed`}>
                  <Trash2 size={14} className="text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Add new import */}
        <div className="flex flex-col sm:flex-row gap-2">
          <Select value={newChannel} onValueChange={setNewChannel}>
            <SelectTrigger className="sm:w-40 shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="booking.com">Booking.com</SelectItem>
              <SelectItem value="airbnb">Airbnb</SelectItem>
              <SelectItem value="vrbo">Vrbo</SelectItem>
              <SelectItem value="other">{t("channelSync.other")}</SelectItem>
            </SelectContent>
          </Select>
          <Input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder={t("channelSync.pasteUrl")}
            className="flex-1"
            aria-label="iCal import URL"
          />
          <Button onClick={addImportFeed} disabled={!newUrl.trim() || adding} size="sm" className="w-full sm:w-auto">
            <Plus size={14} /> {t("channelSync.add")}
          </Button>
        </div>
      </div>
    </div>
  );
}
