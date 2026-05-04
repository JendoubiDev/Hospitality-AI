"use client";

import { useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Upload, Download, CheckCircle2, AlertTriangle, Users, BookOpen, BedDouble, ArrowRight, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  parseCSV, autoMapColumns, GUEST_FIELDS, BOOKING_FIELDS, ROOM_FIELDS, type ParseResult,
} from "@/lib/import/csv-parser";
import { useI18n } from "@/lib/i18n/context";
import { SettingsHeader } from "@/components/manager/SettingsHeader";
import { InfoPopover } from "@/components/manager/InfoPopover";

type ImportType = "guests" | "bookings" | "rooms";
type Step = "choose" | "upload" | "map" | "result";

const TYPE_CONFIG = {
  guests: { labelKey: "import.guests" as const, descKey: "import.guestsDesc" as const, icon: Users, fields: GUEST_FIELDS, template: "/templates/guests-template.csv" },
  bookings: { labelKey: "import.bookings" as const, descKey: "import.bookingsDesc" as const, icon: BookOpen, fields: BOOKING_FIELDS, template: "/templates/bookings-template.csv" },
  rooms: { labelKey: "import.rooms" as const, descKey: "import.roomsDesc" as const, icon: BedDouble, fields: ROOM_FIELDS, template: "/templates/rooms-template.csv" },
};

const STEPS: { key: Step; labelKey: string }[] = [
  { key: "choose", labelKey: "import.step1" },
  { key: "upload", labelKey: "import.step2" },
  { key: "map", labelKey: "import.step3" },
  { key: "result", labelKey: "import.step4" },
];

export default function ImportPage() {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>("choose");
  const [importType, setImportType] = useState<ImportType>("guests");
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ imported: number; updated: number; skipped: number; errors: string[] } | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const config = TYPE_CONFIG[importType];
  const stepIndex = STEPS.findIndex((s) => s.key === step);

  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const res = parseCSV(text);
      setParsed(res);
      const autoMapping = autoMapColumns(res.headers, config.fields);
      setMapping(autoMapping);
      setStep("map");
    };
    reader.readAsText(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.name.endsWith(".csv") || file.name.endsWith(".txt"))) {
      processFile(file);
    }
  };

  const handleImport = async () => {
    if (!parsed) return;
    setImporting(true);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: importType, rows: parsed.rows, mapping }),
      });
      const data = await res.json();
      setResult(data);
      setStep("result");
      if (data.imported > 0 || data.updated > 0) {
        toast.success(`${t("import.imported")} ${data.imported}, ${t("import.updated").toLowerCase()} ${data.updated}`);
      }
    } catch {
      toast.error(t("import.failed"));
    }
    setImporting(false);
  };

  const reset = () => {
    setStep("choose");
    setParsed(null);
    setMapping({});
    setResult(null);
  };

  return (
    <div className="space-y-6">
      <SettingsHeader icon={Upload} title={t("import.title")} subtitle={t("settings.importSubtitle")} />
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
          <Upload size={18} className="text-emerald-500" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-foreground text-sm">{t("import.title")}</h3>
            <InfoPopover
              title={t("import.howTo")}
              steps={[t("import.howToStep1"), t("import.howToStep2"), t("import.howToStep3"), t("import.howToStep4")]}
              note={t("import.howToNote")}
            />
          </div>
          <p className="text-xs text-muted-foreground">{t("import.subtitle")}</p>
        </div>
      </div>

      {/* Step dots (minimal) */}
      <div className="flex items-center gap-1.5">
        {STEPS.map((s, i) => (
          <div key={s.key} className={cn(
            "h-1.5 rounded-full transition-all",
            i === stepIndex ? "w-6 bg-foreground" :
            i < stepIndex ? "w-1.5 bg-primary" :
            "w-1.5 bg-border"
          )} />
        ))}
        <span className="text-xs text-muted-foreground ml-2">
          {t(STEPS[stepIndex].labelKey as Parameters<typeof t>[0])}
        </span>
      </div>

      {/* Step: Choose type */}
      {step === "choose" && (
        <Card>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">{t("alert.importTip")}</p>

            {/* Radio-style list */}
            <div className="space-y-2">
              {(Object.entries(TYPE_CONFIG) as [ImportType, typeof TYPE_CONFIG.guests][]).map(([key, cfg]) => {
                const Icon = cfg.icon;
                const selected = importType === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setImportType(key)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
                      selected ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                    )}
                  >
                    <div className={cn(
                      "h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0",
                      selected ? "border-primary" : "border-muted-foreground/40"
                    )}>
                      {selected && <div className="h-2 w-2 rounded-full bg-primary" />}
                    </div>
                    <Icon size={16} className={cn(selected ? "text-primary" : "text-muted-foreground", "shrink-0")} />
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-medium text-foreground">{t(cfg.labelKey)}</span>
                      <span className="text-xs text-muted-foreground ml-2">{t(cfg.descKey)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button onClick={() => setStep("upload")}>
                {t("import.continue")} <ArrowRight size={14} />
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <a href={config.template} download>
                  <Download size={14} className="mr-1" /> {t("import.downloadTemplate")}
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step: Upload */}
      {step === "upload" && (
        <Card>
          <CardContent className="space-y-4">
            <h3 className="font-semibold text-foreground text-center">{t("import.uploadTitle")} — {t(config.labelKey)}</h3>

            {/* Drag & drop area */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors",
                dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
              )}
            >
              <Upload size={32} className={cn("mx-auto mb-3", dragging ? "text-primary" : "text-muted-foreground")} />
              <p className="text-sm text-muted-foreground">
                {t("import.dragDrop")} <span className="text-primary font-medium underline">{t("import.browse")}</span>
              </p>
              <p className="text-xs text-muted-foreground mt-2">CSV, TXT</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            <div className="text-center">
              <Button variant="ghost" size="sm" onClick={() => setStep("choose")}>
                {t("import.back")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step: Map columns */}
      {step === "map" && parsed && (
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground">{t("import.mapColumns")}</h3>
                <Badge variant="secondary">{parsed.totalRows} {t("import.rowsFound")}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{t("import.mapDesc")}</p>

              <div className="space-y-3">
                {config.fields.map((field) => (
                  <div key={field.key} className="grid grid-cols-2 gap-3 items-center">
                    <Label className="text-sm">{field.key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</Label>
                    <Select
                      value={mapping[field.key] || "_skip"}
                      onValueChange={(v) => setMapping({ ...mapping, [field.key]: v === "_skip" ? "" : v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("import.selectColumn")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_skip">{t("import.skip")}</SelectItem>
                        {parsed.headers.map((h) => (
                          <SelectItem key={h} value={h}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>

              {/* Preview */}
              <div className="rounded-lg border border-border overflow-x-auto text-xs">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {parsed.headers.map((h) => (
                        <TableHead key={h} className="whitespace-nowrap">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsed.rows.slice(0, 3).map((row, i) => (
                      <TableRow key={i}>
                        {parsed.headers.map((h) => (
                          <TableCell key={h} className="whitespace-nowrap">{row[h] || ""}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {parsed.totalRows > 3 && (
                  <div className="px-3 py-2 text-xs text-muted-foreground bg-muted/30">
                    ...{parsed.totalRows - 3} {t("import.moreRows")}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button onClick={handleImport} disabled={importing}>
              {importing ? t("import.importing") : `${t("import.importN")} ${parsed.totalRows} ${t(config.labelKey).toLowerCase()}`}
            </Button>
            <Button variant="ghost" onClick={() => setStep("choose")}>{t("import.back")}</Button>
          </div>
        </div>
      )}

      {/* Step: Result */}
      {step === "result" && result && (
        <Card>
          <CardContent className="space-y-4">
            <div className="text-center">
              <CheckCircle2 size={40} className="text-primary mx-auto mb-3" />
              <h3 className="font-semibold text-foreground text-base">{t("import.complete")}</h3>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-primary/5 border border-primary/10 p-3">
                <div className="text-2xl font-bold text-foreground">{result.imported}</div>
                <div className="text-xs text-muted-foreground">{t("import.imported")}</div>
              </div>
              <div className="rounded-xl bg-muted/50 border border-border p-3">
                <div className="text-2xl font-bold text-foreground">{result.updated}</div>
                <div className="text-xs text-muted-foreground">{t("import.updated")}</div>
              </div>
              <div className="rounded-xl bg-muted/50 border border-border p-3">
                <div className="text-2xl font-bold text-muted-foreground">{result.skipped}</div>
                <div className="text-xs text-muted-foreground">{t("import.skipped")}</div>
              </div>
            </div>

            {result.errors.length > 0 && (
              <Alert variant="warning">
                <AlertTriangle size={16} />
                <AlertTitle className="text-xs">{result.errors.length} {t("import.issues")}</AlertTitle>
                <div className="mt-2 space-y-1">
                  {result.errors.slice(0, 5).map((err, i) => (
                    <p key={i} className="text-xs text-muted-foreground">{err}</p>
                  ))}
                  {result.errors.length > 5 && (
                    <p className="text-xs text-muted-foreground">{t("import.andMore").replace("{count}", String(result.errors.length - 5))}</p>
                  )}
                </div>
              </Alert>
            )}

            <Button onClick={reset} className="w-full">{t("import.importMore")}</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
