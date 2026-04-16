"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Upload, Download, CheckCircle2, AlertTriangle, Users, BookOpen, BedDouble, ArrowRight, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  parseCSV,
  autoMapColumns,
  GUEST_FIELDS,
  BOOKING_FIELDS,
  ROOM_FIELDS,
  type ParseResult,
} from "@/lib/import/csv-parser";

import { useI18n } from "@/lib/i18n/context";
import { InfoPopover } from "@/components/manager/InfoPopover";

type ImportType = "guests" | "bookings" | "rooms";
type Step = "choose" | "upload" | "map" | "result";

const TYPE_CONFIG = {
  guests: { label: "Guests", icon: Users, fields: GUEST_FIELDS, template: "/templates/guests-template.csv" },
  bookings: { label: "Bookings", icon: BookOpen, fields: BOOKING_FIELDS, template: "/templates/bookings-template.csv" },
  rooms: { label: "Rooms", icon: BedDouble, fields: ROOM_FIELDS, template: "/templates/rooms-template.csv" },
};

export default function ImportPage() {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>("choose");
  const [importType, setImportType] = useState<ImportType>("guests");
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ imported: number; updated: number; skipped: number; errors: string[] } | null>(null);

  const config = TYPE_CONFIG[importType];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const result = parseCSV(text);
      setParsed(result);

      // Auto-map columns
      const autoMapping = autoMapColumns(result.headers, config.fields);
      setMapping(autoMapping);
      setStep("map");
    };
    reader.readAsText(file);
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
        toast.success(`Imported ${data.imported}, updated ${data.updated}`);
      }
    } catch {
      toast.error("Import failed");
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
    <div className="p-4 lg:p-0 space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-foreground">Import Data</h2>
          <InfoPopover
            title="How to import your data"
            steps={[
              "Export CSV from your current PMS (Settings → Export)",
              "Import in this order: 1) Rooms, 2) Guests, 3) Bookings",
              "Upload the CSV file and map columns",
              "Preview and confirm the import",
            ]}
            note="Supported formats: CSV (.csv). Column names are auto-detected in EN, IT, DE, FR."
          />
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Import guests, bookings, and rooms from CSV files exported from your previous system.
        </p>
      </div>

      {/* Step: Choose type */}
      {step === "choose" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(Object.entries(TYPE_CONFIG) as [ImportType, typeof TYPE_CONFIG.guests][]).map(([key, cfg]) => {
              const Icon = cfg.icon;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => { setImportType(key); }}
                  className={cn(
                    "p-5 rounded-xl border text-left transition-all",
                    importType === key ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                  )}
                >
                  <Icon size={24} className={cn(importType === key ? "text-primary" : "text-muted-foreground")} />
                  <h3 className="font-semibold text-foreground mt-3">{cfg.label}</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    {key === "guests" && "Import guest names, emails, phones"}
                    {key === "bookings" && "Import past and future bookings"}
                    {key === "rooms" && "Import rooms with prices and amenities"}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4">
            <Button onClick={() => setStep("upload")}>
              Continue <ArrowRight size={14} />
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href={config.template} download>
                <Download size={14} className="mr-1" /> Download CSV template
              </a>
            </Button>
          </div>

          <Alert variant="info">
            <Info size={16} />
            <AlertTitle className="text-xs font-normal">{t("alert.importTip")}</AlertTitle>
          </Alert>
        </div>
      )}

      {/* Step: Upload */}
      {step === "upload" && (
        <Card>
          <CardContent className="p-6 text-center space-y-4">
            <Upload size={40} className="text-muted-foreground mx-auto" />
            <h3 className="font-semibold text-foreground">Upload {config.label} CSV</h3>
            <p className="text-sm text-muted-foreground">
              Select a CSV file exported from your previous system.
            </p>
            <div>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer"
              />
            </div>
            <Button variant="ghost" size="sm" onClick={() => setStep("choose")}>
              Back
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step: Map columns */}
      {step === "map" && parsed && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground">Map columns</h3>
                <Badge variant="secondary">{parsed.totalRows} rows found</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Match your CSV columns to Bedly fields. We auto-detected what we could.
              </p>

              <div className="space-y-3">
                {config.fields.map((field) => (
                  <div key={field.key} className="grid grid-cols-2 gap-3 items-center">
                    <Label className="text-sm">{field.key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</Label>
                    <Select
                      value={mapping[field.key] || "_skip"}
                      onValueChange={(v) => setMapping({ ...mapping, [field.key]: v === "_skip" ? "" : v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select column" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_skip">-- Skip --</SelectItem>
                        {parsed.headers.map((h) => (
                          <SelectItem key={h} value={h}>{h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>

              {/* Preview */}
              <div className="rounded-lg border border-border overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-muted/50">
                      {parsed.headers.map((h) => (
                        <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.slice(0, 3).map((row, i) => (
                      <tr key={i} className="border-t border-border">
                        {parsed.headers.map((h) => (
                          <td key={h} className="px-3 py-2 text-foreground whitespace-nowrap">{row[h] || ""}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed.totalRows > 3 && (
                  <div className="px-3 py-2 text-xs text-muted-foreground bg-muted/30">
                    ...and {parsed.totalRows - 3} more rows
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button onClick={handleImport} disabled={importing}>
              {importing ? "Importing..." : `Import ${parsed.totalRows} ${config.label.toLowerCase()}`}
            </Button>
            <Button variant="ghost" onClick={() => setStep("upload")}>Back</Button>
          </div>
        </div>
      )}

      {/* Step: Result */}
      {step === "result" && result && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="text-center">
              <CheckCircle2 size={40} className="text-green-500 mx-auto mb-3" />
              <h3 className="font-semibold text-foreground text-lg">Import Complete</h3>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="rounded-lg bg-green-50 p-3">
                <div className="text-2xl font-bold text-green-700">{result.imported}</div>
                <div className="text-xs text-green-600">Imported</div>
              </div>
              <div className="rounded-lg bg-blue-50 p-3">
                <div className="text-2xl font-bold text-blue-700">{result.updated}</div>
                <div className="text-xs text-blue-600">Updated</div>
              </div>
              <div className="rounded-lg bg-muted p-3">
                <div className="text-2xl font-bold text-muted-foreground">{result.skipped}</div>
                <div className="text-xs text-muted-foreground">Skipped</div>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700">
                  <AlertTriangle size={12} /> {result.errors.length} issues
                </div>
                {result.errors.slice(0, 5).map((err, i) => (
                  <p key={i} className="text-xs text-amber-600">{err}</p>
                ))}
                {result.errors.length > 5 && (
                  <p className="text-xs text-amber-500">...and {result.errors.length - 5} more</p>
                )}
              </div>
            )}

            <Button onClick={reset} className="w-full">Import more data</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
