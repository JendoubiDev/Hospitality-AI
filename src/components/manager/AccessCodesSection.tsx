"use client";

import { useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import type { AccessMode } from "@/lib/checkin/access-codes";

export interface AccessUnit {
  roomId: string;
  name: string;
}

interface Props {
  locale: Locale;
  units: AccessUnit[];
  mode: AccessMode;
  onModeChange: (m: AccessMode) => void;
  shared: { code: string; instructions: string };
  onSharedChange: (v: { code: string; instructions: string }) => void;
  perUnit: Record<string, { code: string; instructions: string }>;
  onPerUnitChange: (roomId: string, v: { code: string; instructions: string }) => void;
}

export function AccessCodesSection(props: Props) {
  const { locale, units, mode, onModeChange, shared, onSharedChange, perUnit, onPerUnitChange } = props;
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
            const v = perUnit[u.roomId] ?? { code: "", instructions: "" };
            return (
              <div key={u.roomId} className="space-y-2 rounded-xl border border-border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{u.name}</span>
                  {!v.code && !v.instructions && (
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
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
