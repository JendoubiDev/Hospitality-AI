"use client";

import { useState, useEffect } from "react";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { InfoPopover } from "@/components/manager/InfoPopover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Copy, Check, Plus, Trash2, RefreshCw, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";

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
        toast.success("iCal URL generated — copy it and paste into your OTA.");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Could not generate iCal URL. Please try again.");
      }
    } catch {
      toast.error("Could not generate iCal URL. Please try again.");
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
      toast.success(`${newChannel} feed added`);
      setNewUrl("");
      fetchFeeds();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add feed");
    }
    setAdding(false);
  };

  const deleteFeed = async (id: string) => {
    await fetch(`/api/ical/feeds?id=${id}`, { method: "DELETE" });
    toast.success("Feed removed");
    fetchFeeds();
  };

  const copyUrl = () => {
    if (exportUrl) {
      navigator.clipboard.writeText(exportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success("URL copied");
    }
  };

  if (loading) return null;

  return (
    <div className="space-y-6">
      {/* Export */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <RefreshCw size={16} className="text-primary" />
          <h4 className="text-sm font-semibold text-foreground">Export to OTAs</h4>
          <InfoPopover
            title="How to export your calendar"
            steps={[
              "Click \"Generate iCal URL\" below",
              "Copy the URL",
              "Go to Booking.com or Airbnb → Calendar → Import",
              "Paste the URL and save",
            ]}
            note="Your availability will sync automatically."
          />
        </div>

        <div className="flex gap-2">
          <Input
            value={exportUrl || ""}
            readOnly
            placeholder="Click Generate to create your iCal URL"
            className={cn("font-mono text-xs", !exportUrl && "text-muted-foreground")}
            aria-label="iCal export URL"
          />
          {exportUrl ? (
            <Button variant="outline" size="sm" onClick={copyUrl} className="shrink-0">
              {copied ? <Check size={14} className="text-primary" /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy"}
            </Button>
          ) : (
            <Button variant="default" size="sm" onClick={createExportFeed} disabled={generating} className="shrink-0">
              {generating ? "Generating..." : "Generate"}
            </Button>
          )}
        </div>

        {exportFeed?.last_synced_at && (
          <p className="text-xs text-muted-foreground">
            Last accessed: {new Date(exportFeed.last_synced_at).toLocaleString()}
          </p>
        )}
      </div>

      <Separator />

      {/* Import */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ExternalLink size={16} className="text-primary" />
          <h4 className="text-sm font-semibold text-foreground">Import from OTAs</h4>
          <InfoPopover
            title="How to import from OTAs"
            steps={[
              "Go to Booking.com or Airbnb → Calendar → Export",
              "Copy the iCal URL they provide",
              "Select the platform below and paste the URL",
              "Click \"Add\"",
            ]}
            note="Bedly checks for updates every 15 minutes and blocks booked dates automatically."
          />
        </div>

        {/* Existing import feeds */}
        {importFeeds.length > 0 && (
          <div className="space-y-2">
            {importFeeds.map((feed) => (
              <div key={feed.id} className="flex items-center gap-2 p-3 rounded-lg border border-border">
                <Badge variant="secondary" className="shrink-0">{feed.channel}</Badge>
                <span className="text-xs text-muted-foreground font-mono truncate flex-1">{feed.url}</span>
                {feed.last_error && (
                  <Badge variant="destructive" className="shrink-0 text-xs">Error</Badge>
                )}
                {feed.last_synced_at && !feed.last_error && (
                  <Badge variant="success" className="shrink-0 text-xs">Synced</Badge>
                )}
                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => deleteFeed(feed.id)} aria-label={`Remove ${feed.channel} feed`}>
                  <Trash2 size={14} className="text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Add new import */}
        <div className="flex gap-2">
          <Select value={newChannel} onValueChange={setNewChannel}>
            <SelectTrigger className="w-40 shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="booking.com">Booking.com</SelectItem>
              <SelectItem value="airbnb">Airbnb</SelectItem>
              <SelectItem value="vrbo">Vrbo</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
          <Input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="Paste iCal URL here..."
            className="flex-1"
            aria-label="iCal import URL"
          />
          <Button onClick={addImportFeed} disabled={!newUrl.trim() || adding} size="sm">
            <Plus size={14} /> Add
          </Button>
        </div>
      </div>
    </div>
  );
}
