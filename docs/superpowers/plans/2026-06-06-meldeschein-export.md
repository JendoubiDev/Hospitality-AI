# Meldeschein Export + Compliance Country-Gating Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Swiss property sees a "Meldewesen" settings section (canton selector, no credentials) instead of Alloggiati Web, and the booking-detail CompliancePanel offers a pre-filled Meldeschein PDF (guest registration form) built from the check-in wizard data, plus a Kurtaxe status row — while Italian properties keep exactly what they have today.

**Architecture:** The property's `country` column (CHF sub-project 1) gates the compliance modules: Alloggiati Web renders for `IT` or legacy `NULL`; a new credential-less Meldewesen section renders for `CH` (canton stored in `properties.settings.canton`, jsonb — no migration). A pure model-builder (`buildMeldescheinModel`) maps the existing authority-agnostic `loadComplianceBooking` output to form rows; a thin pdf-lib renderer draws it (same library/pattern as `src/lib/pdf/receipt.ts`). A new export route clones the ros1000-export auth/ownership pattern and returns `application/pdf`. The `/compliance` status API gains `country`/`canton`/city-tax fields so CompliancePanel can render the CH variant without prop threading. The access-code release gate is UNTOUCHED: CH properties have no compliance provider, so they release on manifest-completeness — exactly today's provider-less behavior (spec UX decision 9).

**Tech Stack:** Next.js App Router, Supabase, pdf-lib, Vitest.

**Spec:** `docs/superpowers/specs/2026-06-06-swiss-market-design.md` (sub-project 4; UX decisions 6, 8, 9 + core country-adaptive principle).

**Out of scope (v1):** per-canton e-submission APIs, HESTA, Meldewesen credentials/auto-submit (there is none — export only), canton-specific PDF templates (one generic bilingual DE/FR form; validate with the pilot host's canton), monthly Kurtaxe report changes (shipped in sub-project 3).

---

### Task 1: Settings — country-gate Alloggiati, add Meldewesen section

**Files:**
- Modify: `src/app/manager/settings/property/page.tsx` (Alloggiati section ~lines 1288-1427; new section after it; state/load/save/snapshots)
- Modify: `src/lib/validations.ts` (`propertySettingsSchema` gains `canton`)
- Modify: `src/lib/i18n/translations.ts` (5 keys × 4 locales)

- [ ] **Step 1: Gate the Alloggiati section.** Wrap the existing Alloggiati `<Card>` (the standalone card ~line 1288) in:

```tsx
{(country === "IT" || country === "") && ( /* existing Alloggiati card unchanged */ )}
```
Rationale comment to add above it: legacy properties (`country` not yet confirmed, "") keep seeing Alloggiati — every current host is Italian; gating to IT-only would hide live compliance settings from them. The `country` state already exists (CHF work).

- [ ] **Step 2: Meldewesen section (CH only).** Directly after the Alloggiati card, add:

```tsx
{country === "CH" && (
  <Card>
    <details className="group" open>
      <summary className="flex items-center gap-3 px-5 py-4 relative cursor-pointer lg:cursor-default list-none [&::-webkit-details-marker]:hidden">
        <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
          <ShieldCheck size={18} className="text-blue-500" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground text-base">{t("meldewesen.title")}</h3>
          <p className="text-sm text-muted-foreground">{t("meldewesen.desc")}</p>
        </div>
        <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <CardContent className="px-5 pb-5 pt-2 space-y-4">
        <div className="space-y-2 max-w-sm">
          <Label>{t("meldewesen.canton")}</Label>
          <Select value={canton || "__none__"} onValueChange={(v) => setCanton(v === "__none__" ? "" : v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">—</SelectItem>
              {SWISS_CANTONS.map((c) => (
                <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 p-3 text-sm text-blue-800 dark:text-blue-200">
          {t("meldewesen.info")}
        </div>
      </CardContent>
    </details>
  </Card>
)}
```
With a module-level constant (place near other constants in the file):

```typescript
// Swiss cantons (ISO 3166-2:CH codes). Names in the canton's own main language.
const SWISS_CANTONS = [
  { code: "AG", name: "Aargau" }, { code: "AI", name: "Appenzell Innerrhoden" },
  { code: "AR", name: "Appenzell Ausserrhoden" }, { code: "BE", name: "Bern" },
  { code: "BL", name: "Basel-Landschaft" }, { code: "BS", name: "Basel-Stadt" },
  { code: "FR", name: "Fribourg" }, { code: "GE", name: "Genève" },
  { code: "GL", name: "Glarus" }, { code: "GR", name: "Graubünden" },
  { code: "JU", name: "Jura" }, { code: "LU", name: "Luzern" },
  { code: "NE", name: "Neuchâtel" }, { code: "NW", name: "Nidwalden" },
  { code: "OW", name: "Obwalden" }, { code: "SG", name: "St. Gallen" },
  { code: "SH", name: "Schaffhausen" }, { code: "SO", name: "Solothurn" },
  { code: "SZ", name: "Schwyz" }, { code: "TG", name: "Thurgau" },
  { code: "TI", name: "Ticino" }, { code: "UR", name: "Uri" },
  { code: "VD", name: "Vaud" }, { code: "VS", name: "Valais" },
  { code: "ZG", name: "Zug" }, { code: "ZH", name: "Zürich" },
] as const;
```

- [ ] **Step 3: Plumbing.** Exactly the `vatRate` pattern: state `const [canton, setCanton] = useState<string>("");`, load `setCanton((data.settings as Record<string, unknown>)?.canton as string || "")` (adapt to how other settings keys are read), save payload adds `canton: canton || undefined` to the settings object, BOTH dirty snapshots + useMemo deps gain `canton`.

- [ ] **Step 4: Schema** — `propertySettingsSchema` gains:

```typescript
canton: z.string().length(2).optional(),
```

- [ ] **Step 5: i18n** (en/it/de/fr):
- `meldewesen.title`: "Guest registration (Meldewesen)" / "Registrazione ospiti (Meldewesen)" / "Gästemeldung (Meldewesen)" / "Déclaration des hôtes (Meldewesen)"
- `meldewesen.desc`: "Registration form for your canton" / "Modulo di notifica per il tuo cantone" / "Meldeschein für deinen Kanton" / "Formulaire de déclaration pour votre canton"
- `meldewesen.canton`: "Canton" / "Cantone" / "Kanton" / "Canton"
- `meldewesen.info`: "No credentials needed: Bedly generates a pre-filled registration form (Meldeschein) from the online check-in data. Download it from the booking page and submit it according to your commune or canton's rules." / "Niente credenziali: Bedly genera il Meldeschein precompilato dai dati del check-in online. Lo scarichi dal dettaglio prenotazione e lo invii secondo le regole del tuo comune o cantone." / "Keine Zugangsdaten nötig: Bedly erstellt den vorausgefüllten Meldeschein aus den Online-Check-in-Daten. Lade ihn auf der Buchungsseite herunter und reiche ihn gemäss den Regeln deiner Gemeinde oder deines Kantons ein." / "Aucun identifiant requis : Bedly génère le formulaire pré-rempli à partir des données du check-in en ligne. Téléchargez-le depuis la réservation et transmettez-le selon les règles de votre commune ou canton."
- `meldewesen.downloadPdf`: "Download Meldeschein (PDF)" / "Scarica Meldeschein (PDF)" / "Meldeschein herunterladen (PDF)" / "Télécharger le Meldeschein (PDF)" — (used by Task 4's panel)

- [ ] **Step 6: Verify + commit**

```bash
pnpm tsc --noEmit && pnpm vitest run && pnpm lint 2>&1 | tail -2
git add src/app/manager/settings/property/page.tsx src/lib/validations.ts src/lib/i18n/translations.ts
git commit -m "feat(settings): country-gate Alloggiati (IT/legacy) + Meldewesen canton section (CH)"
```

---

### Task 2: Meldeschein model + PDF generator (TDD on the model)

**Files:**
- Create: `src/lib/pdf/meldeschein.ts`
- Test: `src/lib/pdf/__tests__/meldeschein.test.ts` (create the dir if missing; check whether existing pdf tests live elsewhere first)

- [ ] **Step 1: Failing test for the pure model builder**

```typescript
import { describe, it, expect } from "vitest";
import { buildMeldescheinModel, generateMeldescheinPdf } from "../meldeschein";
import type { ComplianceBooking } from "@/lib/compliance/booking-data";

const BOOKING: ComplianceBooking = {
  bookingRef: "CS-TEST1234",
  checkIn: "2026-06-11",
  checkOut: "2026-06-13",
  nights: 2,
  propertyName: "B&B Galati",
  propertyAddress: "Bahnhofstrasse 1, 3011 Bern",
  guests: [
    {
      firstName: "Mario", lastName: "Rossi", sex: "M", birthDate: "1984-05-01",
      birthCountry: "IT", nationality: "IT", residenceCountry: "CH",
      docType: "passport", docNumber: "YA1234567", docIssuingCountry: "IT",
      isMinor: false, isLeadGuest: true,
    },
    {
      firstName: "Lina", lastName: "Rossi", sex: "F", birthDate: "2018-03-09",
      birthCountry: "CH", nationality: "IT", residenceCountry: "CH",
      docType: "identity_card", docNumber: "CA9876543", docIssuingCountry: "IT",
      isMinor: true, isLeadGuest: false,
    },
  ],
};

describe("buildMeldescheinModel", () => {
  it("maps booking + guests to form rows", () => {
    const m = buildMeldescheinModel(BOOKING, { canton: "BE" });
    expect(m.property).toEqual({ name: "B&B Galati", address: "Bahnhofstrasse 1, 3011 Bern", canton: "BE" });
    expect(m.stay).toEqual({ checkIn: "11.06.2026", checkOut: "13.06.2026", nights: 2, bookingRef: "CS-TEST1234" });
    expect(m.guests).toHaveLength(2);
    expect(m.guests[0]).toEqual({
      name: "Rossi Mario", birthDate: "01.05.1984", nationality: "IT",
      document: "Reisepass / Passeport · YA1234567", lead: true,
    });
    expect(m.guests[1].document).toBe("Identitätskarte / Carte d'identité · CA9876543");
  });
  it("formats dates dd.mm.yyyy (Swiss convention)", () => {
    const m = buildMeldescheinModel(BOOKING, { canton: "ZH" });
    expect(m.stay.checkIn).toBe("11.06.2026");
  });
  it("tolerates missing canton and missing doc number", () => {
    const noDoc = { ...BOOKING, guests: [{ ...BOOKING.guests[0], docNumber: "" }] };
    const m = buildMeldescheinModel(noDoc, { canton: "" });
    expect(m.property.canton).toBe("");
    expect(m.guests[0].document).toContain("—");
  });
});

describe("generateMeldescheinPdf", () => {
  it("produces a non-trivial PDF buffer", async () => {
    const buf = await generateMeldescheinPdf(buildMeldescheinModel(BOOKING, { canton: "BE" }));
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
```

- [ ] **Step 2: Run — FAIL (module not found).**

- [ ] **Step 3: Implementation**

```typescript
// src/lib/pdf/meldeschein.ts
// Swiss guest-registration form (Meldeschein) — assisted export, no auto-submit.
// One generic bilingual (DE/FR) A4 form per booking, built from the
// authority-agnostic ComplianceBooking (same source as the Alloggiati txt).
// Canton-specific templates are out of scope v1; hosts submit this per their
// commune/canton rules (spec 2026-06-06, sub-project 4).
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ComplianceBooking } from "@/lib/compliance/booking-data";

const DOC_LABELS: Record<string, string> = {
  passport: "Reisepass / Passeport",
  identity_card: "Identitätskarte / Carte d'identité",
  drivers_license: "Führerausweis / Permis de conduire",
  residence_permit: "Aufenthaltsbewilligung / Permis de séjour",
};

export interface MeldescheinModel {
  property: { name: string; address: string; canton: string };
  stay: { checkIn: string; checkOut: string; nights: number; bookingRef: string };
  guests: Array<{ name: string; birthDate: string; nationality: string; document: string; lead: boolean }>;
}

function chDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}.${m}.${y}` : iso;
}

export function buildMeldescheinModel(
  booking: ComplianceBooking,
  opts: { canton: string },
): MeldescheinModel {
  return {
    property: { name: booking.propertyName, address: booking.propertyAddress, canton: opts.canton },
    stay: {
      checkIn: chDate(booking.checkIn),
      checkOut: chDate(booking.checkOut),
      nights: booking.nights,
      bookingRef: booking.bookingRef,
    },
    guests: booking.guests.map((g) => ({
      name: `${g.lastName} ${g.firstName}`.trim(),
      birthDate: chDate(g.birthDate),
      nationality: g.nationality || "—",
      document: `${DOC_LABELS[g.docType] ?? g.docType ?? "—"} · ${g.docNumber || "—"}`,
      lead: g.isLeadGuest,
    })),
  };
}

export async function generateMeldescheinPdf(model: MeldescheinModel): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const black = rgb(0.1, 0.1, 0.1);
  const gray = rgb(0.45, 0.45, 0.45);
  const L = 50, R = 545;
  let y = 790;

  const text = (s: string, opts: { x?: number; size?: number; bold?: boolean; color?: ReturnType<typeof rgb> } = {}) => {
    page.drawText(s, { x: opts.x ?? L, y, font: opts.bold ? bold : font, size: opts.size ?? 10, color: opts.color ?? black });
  };
  const hr = () => { page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) }); };

  text("Meldeschein / Bulletin d'arrivée", { size: 18, bold: true }); y -= 16;
  text("Gästemeldung Beherbergungsbetrieb / Déclaration des hôtes", { size: 10, color: gray }); y -= 24;
  hr(); y -= 20;

  text("Betrieb / Établissement", { size: 8, color: gray }); y -= 13;
  text(model.property.name, { bold: true, size: 12 }); y -= 14;
  text(model.property.address); y -= 14;
  if (model.property.canton) { text(`Kanton / Canton: ${model.property.canton}`); y -= 14; }
  y -= 8; hr(); y -= 20;

  text("Aufenthalt / Séjour", { size: 8, color: gray }); y -= 13;
  text(`Ankunft / Arrivée: ${model.stay.checkIn}`); text(`Abreise / Départ: ${model.stay.checkOut}`, { x: 250 }); y -= 14;
  text(`Nächte / Nuits: ${model.stay.nights}`); text(`Referenz: ${model.stay.bookingRef}`, { x: 250 }); y -= 14;
  y -= 8; hr(); y -= 20;

  text("Gäste / Hôtes", { size: 8, color: gray }); y -= 16;
  // table header
  text("Name, Vorname / Nom, prénom", { size: 8, bold: true });
  text("Geburtsdatum", { x: 240, size: 8, bold: true });
  text("Nationalität", { x: 330, size: 8, bold: true });
  text("Ausweis / Document", { x: 395, size: 8, bold: true });
  y -= 6; hr(); y -= 14;
  for (const g of model.guests) {
    text(g.lead ? `${g.name} *` : g.name, { size: 9 });
    text(g.birthDate, { x: 240, size: 9 });
    text(g.nationality, { x: 330, size: 9 });
    text(g.document, { x: 395, size: 8 });
    y -= 16;
    if (y < 120) break; // generic form; >40 guests is out of scope
  }
  y -= 4;
  text("* Hauptgast / Hôte principal", { size: 7, color: gray }); y -= 30;
  hr(); y -= 30;

  text("Unterschrift Gast / Signature de l'hôte: ____________________________", { size: 9 }); y -= 24;
  text("Unterschrift Betrieb / Signature de l'établissement: ____________________________", { size: 9 }); y -= 24;
  text(`Erstellt mit Bedly · ${model.stay.bookingRef}`, { size: 7, color: gray });

  return Buffer.from(await doc.save());
}
```

- [ ] **Step 4: Run tests — PASS.** Note: pdf-lib's WinAnsi covers ä/ö/ü/é/è used above; if `drawText` throws on any glyph, replace it with the ASCII fallback and note it in the report.

- [ ] **Step 5: Commit**

```bash
git add src/lib/pdf/meldeschein.ts src/lib/pdf/__tests__/meldeschein.test.ts
git commit -m "feat(compliance): Meldeschein model builder + bilingual PDF generator"
```

---

### Task 3: Export route

**Files:**
- Create: `src/app/api/manager/bookings/[id]/meldeschein-export/route.ts`

- [ ] **Step 1: Clone the ros1000-export pattern** (read `src/app/api/manager/bookings/[id]/ros1000-export/route.ts` first and mirror auth/ownership EXACTLY):

```typescript
// GET /api/manager/bookings/[id]/meldeschein-export
// Swiss guest-registration form (Meldeschein) as a pre-filled PDF.
// Assisted export only — there is no cantonal API; the host downloads and
// submits per their commune/canton rules. Mirrors ros1000-export's
// auth/ownership pattern; reuses the authority-agnostic loadComplianceBooking.
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadComplianceBooking } from "@/lib/compliance/booking-data";
import { buildMeldescheinModel, generateMeldescheinPdf } from "@/lib/pdf/meldeschein";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id, properties!inner(country, settings))")
    .eq("id", id)
    .maybeSingle();
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  const rooms = booking.rooms as unknown as { property_id: string; properties: { country: string | null; settings: Record<string, unknown> | null } };
  const owned = await getOwnedPropertyIds(auth.user.id);
  if (!owned.includes(rooms.property_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const compBooking = await loadComplianceBooking(id, admin);
  if (compBooking.guests.length === 0) {
    return NextResponse.json({ error: "No complete guest records" }, { status: 422 });
  }

  const canton = typeof rooms.properties?.settings?.canton === "string" ? (rooms.properties.settings.canton as string) : "";
  const pdf = await generateMeldescheinPdf(buildMeldescheinModel(compBooking, { canton }));
  return new NextResponse(pdf as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="meldeschein-${compBooking.bookingRef}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
```
Adapt the params signature/select strings to EXACTLY match the ros1000-export route's current conventions (Next 15 `params: Promise<...>` vs not — copy what's there).

- [ ] **Step 2: Verify + commit**

```bash
pnpm tsc --noEmit && pnpm vitest run
git add src/app/api/manager/bookings/[id]/meldeschein-export
git commit -m "feat(compliance): meldeschein-export route (pre-filled PDF, ownership-checked)"
```

---

### Task 4: Compliance API + CompliancePanel CH variant

**Files:**
- Modify: `src/app/api/manager/bookings/[id]/compliance/route.ts` (response gains country/canton/city-tax)
- Modify: `src/components/manager/CompliancePanel.tsx`
- Modify: `src/lib/i18n/translations.ts` (3 keys × 4 locales; `meldewesen.downloadPdf` exists from Task 1)

- [ ] **Step 1: API.** In the compliance route, extend the booking select with `city_tax_amount, city_tax_collect` (bookings) and `country, settings, currency` (the nested properties select already pulls credentials — add the three fields). Add to the JSON response:

```typescript
country: prop.country ?? null,
canton: typeof (prop.settings as Record<string, unknown>)?.canton === "string" ? (prop.settings as Record<string, unknown>).canton : null,
currency: prop.currency ?? "EUR",
city_tax_amount: booking.city_tax_amount ?? null,
city_tax_collect: booking.city_tax_collect ?? null,
```
(adapt access paths to the route's actual variables.)

- [ ] **Step 2: Panel CH variant.** In `CompliancePanel.tsx`:
- Extend the local `ComplianceResponse` type with the five new fields.
- When `data.country === "CH"`:
  - HIDE the Alloggiati/ROS submission rows, the "Prova invio" test button, and the Alloggiati/ROS export buttons (they're Italian authorities).
  - Title row: `t("meldewesen.title")` + canton badge when `data.canton` (plain text, muted).
  - Render a **Meldeschein status row**: reuse the panel's existing row/badge styles — label `t("meldewesen.title")`, badge `manifestComplete ? t("compliance.ready") : t("compliance.waitingDocs")` (add keys below).
  - Render a **Kurtaxe status row** when `city_tax_amount` is a number > 0: label `t("bookingDetail.cityTax")` (existing key), value `formatMoney(amount, currency)` + suffix ` · ${city_tax_collect === "online" ? t("compliance.cityTaxCollected") : t("compliance.cityTaxOnArrival")}`. Import `formatMoney, normalizeCurrency` from `@/lib/currency` (`formatMoney(amount, normalizeCurrency(data.currency))`).
  - Render the download button (the panel's existing outline-button style; this is the panel's primary CH action so use the same variant the ROS download uses):

```tsx
<Button asChild variant="outline" size="sm">
  <a href={`/api/manager/bookings/${bookingId}/meldeschein-export`}>
    <Download size={14} className="mr-1.5" /> {t("meldewesen.downloadPdf")}
  </a>
</Button>
```
  - Keep the manual-release button visible for CH too (it's authority-independent).
- When country is anything else: render EXACTLY what exists today (zero diff for IT hosts).

- [ ] **Step 3: i18n** (en/it/de/fr):
- `compliance.ready`: "Ready" / "Pronto" / "Bereit" / "Prêt"
- `compliance.waitingDocs`: "Waiting for guest documents" / "In attesa dei documenti ospiti" / "Wartet auf Gästedokumente" / "En attente des documents"
- `compliance.cityTaxCollected`: "collected online" / "incassata online" / "online eingezogen" / "encaissée en ligne"
- `compliance.cityTaxOnArrival`: "due at the property" / "da incassare in struttura" / "vor Ort zu zahlen" / "à percevoir sur place"

- [ ] **Step 4: Verify + commit**

```bash
pnpm tsc --noEmit && pnpm vitest run && pnpm lint 2>&1 | tail -2
git add src/app/api/manager/bookings/[id]/compliance/route.ts src/components/manager/CompliancePanel.tsx src/lib/i18n/translations.ts
git commit -m "feat(compliance): CompliancePanel CH variant — Meldeschein download + Kurtaxe status"
```

---

### Task 5: Release-gate regression test (no code change)

**Files:**
- Test: extend the compliance-gate test file (find it: `grep -rl "requiredProviders" src --include="*.test.ts"`; if none exists, create `src/lib/checkin/__tests__/compliance-gate.test.ts`)

- [ ] **Step 1: Pin the CH behavior with a test** — a CH property with no Alloggiati credentials must have NO required providers (release gates on manifest-completeness only; Meldewesen NEVER gates — spec UX decision 9):

```typescript
import { describe, it, expect } from "vitest";
import { requiredProviders } from "../compliance-gate";

describe("requiredProviders — Swiss properties", () => {
  it("CH property without Alloggiati creds has no gating provider", () => {
    expect(requiredProviders({
      compliance_mode: "auto",
      alloggiati_ws_user: null, alloggiati_ws_password: null, alloggiati_ws_key: null,
    } as Parameters<typeof requiredProviders>[0])).toEqual([]);
  });
  it("manual mode never gates regardless of creds", () => {
    expect(requiredProviders({
      compliance_mode: "manual",
      alloggiati_ws_user: "u", alloggiati_ws_password: "p", alloggiati_ws_key: "k",
    } as Parameters<typeof requiredProviders>[0])).toEqual([]);
  });
});
```
(adapt the arg shape to the real `ProviderCreds` type — read `src/lib/checkin/compliance-gate.ts` first; if these exact cases are already covered by existing tests, add only what's missing and say so.)

- [ ] **Step 2: Run + commit**

```bash
pnpm vitest run src/lib/checkin
git add src/lib/checkin
git commit -m "test(compliance): pin provider-less release behavior for CH properties"
```

---

### Task 6: Verify, architecture map, ship

**Files:**
- Modify: `docs/architecture.html`

- [ ] **Step 1:** `pnpm vitest run && pnpm tsc --noEmit && pnpm lint 2>&1 | tail -2` — all green.
- [ ] **Step 2: architecture.html** — add `/api/manager/bookings/[id]/meldeschein-export` to the API nodes + a `lib-meldeschein` node (or fold into an existing compliance node if one exists — match granularity); validate embedded JSON parses.
- [ ] **Step 3:** Merge → main → push (staging). Smoke test on staging: B&B Galati (country=CH) settings show Meldewesen (no Alloggiati); set canton BE; a booking with completed check-in offers the PDF; open it and eyeball the form.

```bash
git add docs/architecture.html
git commit -m "docs(architecture): meldeschein export route + pdf module"
```

---

## Self-review notes

- **Spec coverage:** UX decision 6 (assisted export, no credentials, canton selector → Tasks 1-3), 8 (CompliancePanel CH: docs status, Meldeschein ready, Kurtaxe collected, download button → Task 4), 9 (release gate untouched, pinned by test → Task 5), core country-adaptive principle (Task 1 gating: IT/legacy vs CH).
- **Type consistency:** `buildMeldescheinModel`/`generateMeldescheinPdf`/`MeldescheinModel` (Task 2) used in Task 3; `settings.canton` written by Task 1, read by Tasks 3-4; i18n `meldewesen.*` keys defined in Task 1, consumed in Task 4.
- **Judgment calls:** legacy `country=""` keeps Alloggiati visible (all current hosts are IT); one generic bilingual DE/FR PDF (canton templates deferred to pilot feedback); guest table capped at one page.
