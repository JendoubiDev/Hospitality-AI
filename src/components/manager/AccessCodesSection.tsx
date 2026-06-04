"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import type { AccessMode } from "@/lib/checkin/access-codes";
import { X, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";

export interface AccessUnit {
  roomId: string;
  name: string;
}

interface Props {
  locale: Locale;
  propertyId: string;
  units: AccessUnit[];
  mode: AccessMode;
  onModeChange: (m: AccessMode) => void;
  shared: { code: string; instructions: string; photos: string[] };
  onSharedChange: (v: { code: string; instructions: string; photos: string[] }) => void;
  perUnit: Record<string, { code: string; instructions: string; photos: string[] }>;
  onPerUnitChange: (roomId: string, v: { code: string; instructions: string; photos: string[] }) => void;
}

function CheckinPhotos({ propertyId, photos, onChange, tt }: {
  propertyId: string;
  photos: string[];
  onChange: (next: string[]) => void;
  tt: (k: Parameters<typeof translate>[0]) => string;
}) {
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("propertyId", propertyId);
      const res = await fetch("/api/manager/checkin-photo", { method: "POST", body: fd });
      const json = await res.json() as { url?: string; error?: string };
      if (!res.ok) throw new Error(json.error ?? "upload failed");
      onChange([...photos, json.url!]);
    } catch {
      toast.error(tt("settings.access.photoUploadError"));
    } finally { setBusy(false); }
  };
  return (
    <div className="space-y-1.5">
      <Label>{tt("settings.access.photosLabel")}</Label>
      <div className="flex flex-wrap items-center gap-2">
        {photos.map((url) => (
          <div key={url} className="relative h-16 w-16 overflow-hidden rounded-lg border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="h-full w-full object-cover" />
            <button type="button" onClick={() => onChange(photos.filter((p) => p !== url))}
              className="absolute right-0 top-0 bg-background/80 p-0.5" aria-label={tt("settings.access.photoRemove")}>
              <X size={12} />
            </button>
          </div>
        ))}
        {photos.length < 3 && (
          <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border text-muted-foreground hover:bg-muted/30">
            {busy ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only"
              disabled={busy}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
          </label>
        )}
      </div>
    </div>
  );
}

export function AccessCodesSection(props: Props) {
  const { locale, propertyId, units, mode, onModeChange, shared, onSharedChange, perUnit, onPerUnitChange } = props;
  const tt = useMemo(
    () => (k: Parameters<typeof translate>[0]) => translate(k, locale),
    [locale],
  );
  const multi = units.length > 1;

  const applyToAll = () => {
    for (const u of units) onPerUnitChange(u.roomId, { ...shared });
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-foreground">{tt("settings.access.sectionTitle")}</h3>

      {multi && (
        <ToggleGroup
          type="single"
          value={mode}
          onValueChange={(v) => { if (v === "shared" || v === "per_unit") onModeChange(v); }}
          className="justify-start"
        >
          <ToggleGroupItem value="shared">{tt("settings.access.modeShared")}</ToggleGroupItem>
          <ToggleGroupItem value="per_unit">{tt("settings.access.modePerUnit")}</ToggleGroupItem>
        </ToggleGroup>
      )}

      {(!multi || mode === "shared") && (
        <div className="space-y-2">
          <div className="space-y-1.5">
            <Label htmlFor="shared_access_code">{tt("settings.access.codeLabel")}</Label>
            <Input
              id="shared_access_code"
              value={shared.code}
              onChange={(e) => onSharedChange({ ...shared, code: e.target.value })}
              placeholder="••••"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shared_access_instructions">{tt("settings.access.instructionsLabel")}</Label>
            <Textarea
              id="shared_access_instructions"
              value={shared.instructions}
              onChange={(e) => onSharedChange({ ...shared, instructions: e.target.value })}
              rows={3}
              className="rounded-xl"
            />
          </div>
          <CheckinPhotos
            propertyId={propertyId}
            photos={shared.photos}
            onChange={(photos) => onSharedChange({ ...shared, photos })}
            tt={tt}
          />
        </div>
      )}

      {multi && mode === "per_unit" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">{tt("settings.access.perUnitHint")}</p>
            <Button type="button" variant="ghost" size="sm" onClick={applyToAll}>
              {tt("settings.access.applyToAll")}
            </Button>
          </div>
          {units.map((u) => {
            const v = perUnit[u.roomId] ?? { code: "", instructions: "", photos: [] };
            return (
              <div key={u.roomId} className="space-y-2 rounded-xl border border-border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{u.name}</span>
                  {!v.code && !v.instructions && !(v.photos?.length) && (
                    <span className="text-xs text-muted-foreground">{tt("settings.access.noCodeHint")}</span>
                  )}
                </div>
                <Input
                  value={v.code}
                  onChange={(e) => onPerUnitChange(u.roomId, { ...v, code: e.target.value })}
                  placeholder="••••"
                  autoComplete="off"
                  aria-label={`${u.name} ${tt("settings.access.codeLabel")}`}
                />
                <Textarea
                  value={v.instructions}
                  onChange={(e) => onPerUnitChange(u.roomId, { ...v, instructions: e.target.value })}
                  rows={2}
                  className="rounded-xl"
                  aria-label={`${u.name} ${tt("settings.access.instructionsLabel")}`}
                />
                <CheckinPhotos
                  propertyId={propertyId}
                  photos={v.photos ?? []}
                  onChange={(photos) => onPerUnitChange(u.roomId, { ...v, photos })}
                  tt={tt}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
