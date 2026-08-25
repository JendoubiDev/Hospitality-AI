# Fix Alloggiati Web SOAP Client — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the Alloggiati Web SOAP client to the real WS contract (GenerateToken with WsKey → token; Test/Send with Utente+token+ElencoSchedine array), collect the WsKey, and surface raw Alloggiati errors so the connection can be validated live.

**Architecture:** Rewrite `src/lib/compliance/alloggiati-api.ts` (auth + send/test + payload + error surfacing), add `alloggiati_ws_key` to the schema + settings UI, thread the WsKey through the gate + the two test endpoints. SOAP construction/parsing is isolated so exact element/namespace names can be tuned during live validation. Unit tests lock the OUTGOING envelope shape (which we control) + parse representative documented responses.

**Tech Stack:** TypeScript, SOAP-over-fetch (WCF service), Supabase, Vitest, Next.js route handlers.

**Spec:** `docs/superpowers/specs/2026-06-05-alloggiati-ws-client-fix-design.md`

> ⚠️ **No WSDL available.** Exact SOAP method/namespace/response-field names are best-effort from documented Alloggiati knowledge. Tasks mark the uncertain spots; the host validates live via "Verifica connessione". Tests assert what we control (the request envelope structure) + parse sample responses.

---

## File Structure

- `supabase/migrations/095_alloggiati_ws_key.sql` — **create** — `alloggiati_ws_key` column.
- `src/lib/compliance/alloggiati-api.ts` — **rewrite** — auth/send/test/payload/errors.
- `src/lib/compliance/__tests__/alloggiati-api.test.ts` — **modify/create** — envelope + parsing tests.
- `src/lib/checkin/compliance-gate.ts` — **modify** — `alloggiati_ws_key` in creds + `requiredProviders`.
- `src/lib/checkin/__tests__/compliance-gate.test.ts` — **modify** — wskey gating.
- `src/lib/checkin/release-access.ts` — **modify** — select + pass `alloggiati_ws_key`.
- `src/app/api/settings/alloggiati/test/route.ts` — **modify** — accept + pass wsKey, surface raw error.
- `src/app/api/manager/bookings/[id]/compliance-test/route.ts` — **modify** — pass wsKey.
- `src/lib/validations.ts` — **modify** — `alloggiati_ws_key` on `updatePropertySchema`.
- `src/app/manager/settings/property/page.tsx` — **modify** — WsKey field + load/save + test call.

---

## Task 1: Migration — `alloggiati_ws_key`

**Files:** Create `supabase/migrations/095_alloggiati_ws_key.sql`.

- [ ] **Step 1: Write the migration**

```sql
-- 095_alloggiati_ws_key.sql
-- Alloggiati Web Web Service requires THREE credentials: Utente, Password and
-- a WsKey (a long key the host generates in the Alloggiati portal under
-- "Gestione Certificati"). The client previously only stored user+password and
-- could never authenticate. See 2026-06-05-alloggiati-ws-client-fix.
ALTER TABLE properties ADD COLUMN IF NOT EXISTS alloggiati_ws_key TEXT;
```

- [ ] **Step 2: Apply to staging** (Supabase project `agtahelcbqaqhwaqqius`)

Run the SQL. Verify:
```sql
select column_name from information_schema.columns where table_name='properties' and column_name='alloggiati_ws_key';
```
Expected: one row. (Production apply happens at promote time.)

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/095_alloggiati_ws_key.sql
git commit -m "feat(db): alloggiati_ws_key column (#pilot)"
```

---

## Task 2: Rewrite auth — `generateToken` + `testAlloggiatiCredentials`

**Files:** Modify `src/lib/compliance/alloggiati-api.ts` + `src/lib/compliance/__tests__/alloggiati-api.test.ts`. Read the whole file first.

The current `generaToken(wsUser, wsPassword)` and `soapCall` exist. Replace the auth with the 3-input real contract and surface raw errors.

- [ ] **Step 1: Write the failing test**

In `alloggiati-api.test.ts`, add a `describe("generateToken")` block. Stub `global.fetch`:
```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { testAlloggiatiCredentials } from "../alloggiati-api";

const fetchMock = vi.fn();
beforeEach(() => { vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

function soapResponse(xml: string) {
  return { ok: true, text: () => Promise.resolve(xml) } as Response;
}

describe("testAlloggiatiCredentials", () => {
  it("sends Utente, Password AND WsKey, returns ok on a token response", async () => {
    fetchMock.mockResolvedValue(soapResponse(
      `<s:Envelope><s:Body><GenerateTokenResponse><GenerateTokenResult>
         <result><esito>true</esito></result>
         <token>ABC123</token><issued>2026-06-05</issued><expires>2026-06-06</expires>
       </GenerateTokenResult></GenerateTokenResponse></s:Body></s:Envelope>`,
    ));
    const r = await testAlloggiatiCredentials("user1", "pass1", "WSKEY-LONG");
    expect(r.ok).toBe(true);
    // assert the OUTGOING envelope carried all three credentials
    const sentBody = fetchMock.mock.calls[0][1].body as string;
    expect(sentBody).toContain("GenerateToken");
    expect(sentBody).toContain("user1");
    expect(sentBody).toContain("WSKEY-LONG");
  });

  it("returns the raw Alloggiati error on esito=false", async () => {
    fetchMock.mockResolvedValue(soapResponse(
      `<s:Envelope><s:Body><GenerateTokenResponse><GenerateTokenResult>
         <result><esito>false</esito><ErroreDes>Credenziali non valide</ErroreDes></result>
       </GenerateTokenResult></GenerateTokenResponse></s:Body></s:Envelope>`,
    ));
    const r = await testAlloggiatiCredentials("user1", "pass1", "WSKEY");
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Credenziali non valide");
  });
});
```

- [ ] **Step 2: Run, confirm RED.** `npx vitest run src/lib/compliance/__tests__/alloggiati-api.test.ts`

- [ ] **Step 3: Rewrite the auth in `alloggiati-api.ts`**

Replace `generaToken` with:
```ts
// GenerateToken(Utente, Password, WsKey) → session token. WsKey is the
// host's Web Service key from the Alloggiati portal (Gestione Certificati),
// NOT the returned token. (Best-effort element names — tune live if needed.)
async function generateToken(utente: string, password: string, wsKey: string): Promise<string> {
  const xml = await soapCall(
    "GenerateToken",
    `<tns:GenerateToken>
      <tns:Utente>${utente}</tns:Utente>
      <tns:Password>${password}</tns:Password>
      <tns:WsKey>${wsKey}</tns:WsKey>
    </tns:GenerateToken>`,
  );
  const token = extractTag(xml, "token");
  const esito = extractTag(xml, "esito");
  if (!token || esito === "false") {
    const msg =
      extractTag(xml, "ErroreDes") ??
      extractTag(xml, "ErroreDettaglio") ??
      extractTag(xml, "DescrizioneEsitoOperazione") ??
      "GenerateToken failed";
    throw new Error(msg);
  }
  return token;
}

export async function testAlloggiatiCredentials(
  utente: string, password: string, wsKey: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await generateToken(utente, password, wsKey);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
```
Keep `soapCall`/`extractTag`/`extractAllTags`/`soapEnvelope` as-is. Remove the old `generaToken`. (Other callers of `generaToken` — sendSchedule/testSchedule/submit/test — are rewritten in Task 3; the file will not typecheck cleanly until Task 3, which is fine within this branch. Confirm the only tsc errors are those intra-file references + the external callers updated in Tasks 4-7.)

- [ ] **Step 4: Run the test, confirm GREEN (the two auth tests).**

- [ ] **Step 5: Commit**

```bash
git add src/lib/compliance/alloggiati-api.ts src/lib/compliance/__tests__/alloggiati-api.test.ts
git commit -m "feat(alloggiati): GenerateToken with WsKey + raw error (#pilot)"
```

---

## Task 3: Rewrite send/test — `ElencoSchedine` array + `(Utente, token)`

**Files:** Modify `src/lib/compliance/alloggiati-api.ts` + its test.

- [ ] **Step 1: Write failing tests** (envelope shape + schedine array)

```ts
import { submitAlloggiatiForBooking } from "../alloggiati-api";
// (reuse fetchMock + soapResponse from Task 2's block)

// minimal admin mock returning a booking with 1 foreign guest
function adminWithBooking() {
  return {
    from: () => ({
      select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: {
        booking_ref: "CS-1", check_in: "2026-07-01", check_out: "2026-07-03",
        guests: { email: "g@x.com" },
        rooms: { properties: { name: "P", address: "Via 1" } },
        booking_guests: [{
          id: "bg1", email: "g@x.com", first_name: "John", last_name: "Doe",
          full_name: "John Doe", sex: "M", birth_date: "1985-01-01",
          birth_place_country: "US", nationality: "US", residence_country: "US",
          doc_type: "passport", doc_number: "X1", doc_issuing_country: "US",
          is_minor: false, created_at: "2026-06-01",
        }],
      }, error: null }) }) }),
      insert: () => Promise.resolve({ error: null }),
    }),
  };
}

it("Send carries Utente + token (distinct) + an ElencoSchedine string array (not base64)", async () => {
  // first fetch = GenerateToken, second = Send
  fetchMock
    .mockResolvedValueOnce(soapResponse(`<x><result><esito>true</esito></result><token>TOK</token></x>`))
    .mockResolvedValueOnce(soapResponse(`<x><result><esito>true</esito></result><IdOperazione>RCPT-1</IdOperazione></x>`));
  const r = await submitAlloggiatiForBooking("bk1", "p1", "user1", "pass1", "WSKEY", adminWithBooking() as never);
  expect(r.ok).toBe(true);
  const sendBody = fetchMock.mock.calls[1][1].body as string;
  expect(sendBody).toContain("<tns:Send>");
  expect(sendBody).toContain("user1");          // Utente
  expect(sendBody).toContain("TOK");            // token (separate from Utente)
  expect(sendBody).toContain("ElencoSchedine");
  expect(sendBody).not.toMatch(/Content>[A-Za-z0-9+/=]{40,}/); // not a base64 blob
});
```

- [ ] **Step 2: Run, confirm RED.**

- [ ] **Step 3: Rewrite send/test + payload in `alloggiati-api.ts`**

Add an ArrayOfString serialiser + rewrite the ops:
```ts
function serializeSchedine(schedine: string[]): string {
  // WCF ArrayOfString. NOTE (live-tune): the <string> elements may require the
  // Microsoft Arrays namespace (xmlns:arr=".../Arrays" → <arr:string>). Start
  // with the tns/default and switch if the service rejects it.
  return `<tns:ElencoSchedine>${schedine
    .map((s) => `<tns:string>${s}</tns:string>`)
    .join("")}</tns:ElencoSchedine>`;
}

async function sendSchedine(utente: string, token: string, schedine: string[]): Promise<string> {
  const xml = await soapCall(
    "Send",
    `<tns:Send>
      <tns:Utente>${utente}</tns:Utente>
      <tns:token>${token}</tns:token>
      ${serializeSchedine(schedine)}
    </tns:Send>`,
  );
  const esito = extractTag(xml, "esito");
  if (esito === "false") {
    throw new Error(extractTag(xml, "ErroreDes") ?? extractAllTags(xml, "ErroreDettaglio").join("; ") ?? "Send failed");
  }
  return extractTag(xml, "IdOperazione") ?? extractTag(xml, "ricevuta") ?? "";
}

async function testSchedine(utente: string, token: string, schedine: string[]): Promise<{ ok: boolean; rowErrors: string[] }> {
  const xml = await soapCall(
    "Test",
    `<tns:Test>
      <tns:Utente>${utente}</tns:Utente>
      <tns:token>${token}</tns:token>
      ${serializeSchedine(schedine)}
    </tns:Test>`,
  );
  const rowErrors = extractAllTags(xml, "ErroreDettaglio").filter(Boolean);
  return { ok: rowErrors.length === 0 && extractTag(xml, "esito") !== "false", rowErrors };
}
```
Add `buildSchedineForBooking` derived from the existing `buildTxtForBooking`: keep its booking fetch + IT-born skip + `generateAlloggiatiTxt`, then split the buffer into the schedina array:
```ts
async function buildSchedineForBooking(bookingId: string, admin: SupabaseClient<any, any, any>): Promise<string[]> {
  const buf = await buildTxtForBooking(bookingId, admin); // existing helper → Buffer
  return buf.toString("latin1").split("\r\n").map((s) => s).filter((s) => s.length > 0);
}
```
(Use `"latin1"` — the Alloggiati tracciato is single-byte; verify against `buildRecord`'s encoding. If `buildTxtForBooking` currently returns early for IT-born guests, that behaviour is preserved.)

Rewrite the public functions to the new flow + add the `wsKey` param:
- `submitAlloggiatiForBooking(bookingId, propertyId, utente, password, wsKey, admin): Promise<SubmitResult>` — idempotent short-circuit unchanged → `const token = await generateToken(utente, password, wsKey); const schedine = await buildSchedineForBooking(bookingId, admin); const ref = await sendSchedine(utente, token, schedine); recordSubmission(...); return { ok: true, ref };` wrapped in try/catch that `recordFailure` + returns `{ ok: false, error: <raw> }`. Keep the IT-born `{ ok:false, needsManual:true }` path.
- `testAlloggiatiSubmission(bookingId, utente, password, wsKey, admin): Promise<{ ok; rowErrors; error? }>` — `token → buildSchedine → testSchedine`; on thrown error return `{ ok:false, rowErrors:[], error:<raw> }`.

Remove the old `sendSchedule`/`testSchedule` (base64 `Content`, token-as-Utente).

- [ ] **Step 4: Run the test, confirm GREEN. Run `npx tsc --noEmit`** — expect errors ONLY at the external callers (settings test route, compliance-test route, release-access) updated in Tasks 5-7 (they pass the old arg lists). Confirm no intra-file errors remain.

- [ ] **Step 5: Commit**

```bash
git add src/lib/compliance/alloggiati-api.ts src/lib/compliance/__tests__/alloggiati-api.test.ts
git commit -m "feat(alloggiati): Test/Send with token + ElencoSchedine array (#pilot)"
```

---

## Task 4: Gate on the WsKey

**Files:** Modify `src/lib/checkin/compliance-gate.ts` + `src/lib/checkin/__tests__/compliance-gate.test.ts`.

- [ ] **Step 1: Update the test**

In `compliance-gate.test.ts`, change the Alloggiati cases so the provider is required ONLY when user, password AND key are all set:
```ts
it("requires alloggiati user, password AND ws_key", () => {
  expect(requiredProviders({ alloggiati_ws_user: "u", alloggiati_ws_password: "p" })).toEqual([]);
  expect(requiredProviders({ alloggiati_ws_user: "u", alloggiati_ws_password: "p", alloggiati_ws_key: "k" })).toEqual(["alloggiati_web"]);
});
```
Update any existing alloggiati case that set only user+password and expected `["alloggiati_web"]` to also set `alloggiati_ws_key`.

- [ ] **Step 2: Run, confirm RED.**

- [ ] **Step 3: Update `compliance-gate.ts`**

Add `alloggiati_ws_key?: string | null;` to `ProviderCreds`, and require it:
```ts
if (p.alloggiati_ws_user && p.alloggiati_ws_password && p.alloggiati_ws_key) out.push("alloggiati_web");
```

- [ ] **Step 4: Run, confirm GREEN. Commit.**

```bash
git add src/lib/checkin/compliance-gate.ts src/lib/checkin/__tests__/compliance-gate.test.ts
git commit -m "feat(checkin): gate Alloggiati on ws_key too (#pilot)"
```

---

## Task 5: Wire release-access

**Files:** Modify `src/lib/checkin/release-access.ts`.

- [ ] **Step 1: Add `alloggiati_ws_key` to the property select + type**

In the booking fetch select (`release-access.ts:63`), add `alloggiati_ws_key` to the properties columns. In the local property type (~line 100), add `alloggiati_ws_key: string | null;`.

- [ ] **Step 2: Pass the WsKey to the submit call**

At `release-access.ts:130`, update the call:
```ts
res: await submitAlloggiatiForBooking(bookingId, property.id, property.alloggiati_ws_user!, property.alloggiati_ws_password!, property.alloggiati_ws_key!, admin),
```
The `!` on `alloggiati_ws_key` is safe — `requiredProviders` (Task 4) only returns `alloggiati_web` when the key is set.

- [ ] **Step 3: Verify** — `npx vitest run src/lib/checkin/__tests__/release-access.test.ts` (the release-access tests mock `submitAlloggiatiForBooking`, so they still pass; if a test constructs the property without `alloggiati_ws_key`, add it). `npx tsc --noEmit` — release-access now clean.

- [ ] **Step 4: Commit**

```bash
git add src/lib/checkin/release-access.ts
git commit -m "feat(checkin): pass alloggiati_ws_key through the gate (#pilot)"
```

---

## Task 6: Wire the test endpoints

**Files:** Modify `src/app/api/settings/alloggiati/test/route.ts` + `src/app/api/manager/bookings/[id]/compliance-test/route.ts`.

- [ ] **Step 1: settings/alloggiati/test — accept + pass wsKey**

```ts
const bodySchema = z.object({
  wsUser: z.string().min(1),
  wsPassword: z.string().min(1),
  wsKey: z.string().min(1),
});
// ...
const { ok, error } = await testAlloggiatiCredentials(parsed.data.wsUser, parsed.data.wsPassword, parsed.data.wsKey);
if (!ok) return NextResponse.json({ error: error ?? "Authentication failed" }, { status: 401 });
return NextResponse.json({ ok: true });
```
(The `error` is already the raw Alloggiati message from Task 2 — passed through verbatim. Update the 400 message to mention wsKey.)

- [ ] **Step 2: compliance-test — read + pass wsKey**

In `compliance-test/route.ts`, the booking→property select already pulls `alloggiati_ws_user, alloggiati_ws_password`. Add `alloggiati_ws_key`; require all three present (else 400 "Credenziali Alloggiati non configurate"); call `testAlloggiatiSubmission(id, user, pass, key, admin)`.

- [ ] **Step 3: Verify** — run both route tests if present (`npx vitest run "src/app/api/manager/bookings/[id]/compliance-test" src/app/api/settings/alloggiati`); update test bodies to include `wsKey`. `npx tsc --noEmit` clean.

- [ ] **Step 4: Commit**

```bash
git add "src/app/api/settings/alloggiati/test/route.ts" "src/app/api/manager/bookings/[id]/compliance-test/route.ts"
git commit -m "feat(api): thread alloggiati ws_key through test endpoints (#pilot)"
```

---

## Task 7: Settings UI — WsKey field + validations

**Files:** Modify `src/app/manager/settings/property/page.tsx` + `src/lib/validations.ts`.

- [ ] **Step 1: validations** — in `updatePropertySchema` (`validations.ts:167`), add `alloggiati_ws_key: z.string().max(500).nullable().optional(),`. Confirm `PUT /api/property` writes it (the property route applies the parsed schema — verify `alloggiati_ws_key` flows to the DB update like `alloggiati_ws_user`).

- [ ] **Step 2: page state + load + save**

- Add `const [alloggiatiWsKey, setAlloggiatiWsKey] = useState("");`.
- In the load effect (near `setAlloggiatiUser(...)` ~line 268): `setAlloggiatiWsKey((data as Record<string, unknown>).alloggiati_ws_key as string || "");`.
- In the save payload (near `alloggiati_ws_user: alloggiatiUser || null` ~line 426): add `alloggiati_ws_key: alloggiatiWsKey || null,`.
- Include `alloggiatiWsKey` in the dirty snapshot if the page tracks alloggiati fields there (match how `alloggiatiUser` is tracked).

- [ ] **Step 3: the WsKey input + Verifica connessione**

- Add a DS `Input` "Chiave Web Service" in the Alloggiati block (after user/password), bound to `alloggiatiWsKey`, with a hint (i18n) "Generala nel portale Alloggiati → Gestione Certificati".
- The "Verifica connessione" button: include `wsKey: alloggiatiWsKey` in the POST body to `/api/settings/alloggiati/test`; enable the button only when user+password+wsKey are all filled; on failure, render the RAW `error` returned (not a generic message) so the host sees the exact Alloggiati response. (The handler already sets `alloggiatiTestStatus`; also store + show the error text.)
- Add i18n keys for the WsKey label + hint (EN/IT/DE/FR), matching the existing settings key style.

- [ ] **Step 4: Verify** — `npx tsc --noEmit` clean, `npx eslint` on the two files clean, `npx vitest run` green.

- [ ] **Step 5: Commit**

```bash
git add src/app/manager/settings/property/page.tsx src/lib/validations.ts
git commit -m "feat(settings): Alloggiati Web Service key field + raw connection error (#pilot)"
```

---

## Task 8: Full verification + docs

- [ ] **Step 1: Full suite + typecheck + lint**

Run: `npx vitest run && npx tsc --noEmit && npx eslint src/lib/compliance src/lib/checkin "src/app/api/settings/alloggiati" "src/app/api/manager/bookings/[id]/compliance-test"`
Expected: all green.

- [ ] **Step 2: Docs**

- CLAUDE.md: note the Alloggiati client was rewritten to the real WS contract (GenerateToken+WsKey → token; Test/Send with Utente+token+ElencoSchedine array); `alloggiati_ws_key` added; raw errors surfaced for live validation; migration 095. Flag that the exact SOAP names were tuned against the live endpoint.
- No new endpoint/table for architecture.html (column + client change only) — skip unless a node materially changed.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: Alloggiati WS client fix (#pilot)"
```

- [ ] **Step 4: LIVE validation (host-driven, after staging deploy)**

This is the real acceptance test — it cannot be unit-tested (no WSDL). On staging:
1. Host enters Utente + Password + WsKey in Settings → Check-in → presses "Verifica connessione".
2. Read the surfaced result. If not OK, the raw Alloggiati error guides the next tweak (likely the `ElencoSchedine` string namespace, the response field names, or the SOAPAction). Iterate `alloggiati-api.ts` (envelope/parsing only) + redeploy until `esito=OK`.
3. "Prova invio" (Test) on a real booking with a FOREIGN guest → expect a clean validation or specific row errors (fix `buildRecord` field formatting if flagged — separate follow-up).
4. Only then a real `Send` with a genuine check-in.

---

## Self-Review notes (author)

- **Spec coverage:** WsKey column → T1; GenerateToken+WsKey + raw error → T2; Test/Send + ElencoSchedine array + (Utente,token) → T3; gate on wskey → T4; release-access wiring → T5; test endpoints → T6; UI field + validations + raw connection error → T7; suite/docs + live loop → T8. All covered.
- **Type/signature consistency:** `submitAlloggiatiForBooking` gains a `wsKey` param (T3) — every caller updated: release-access (T5), compliance-test (T6). `testAlloggiatiCredentials(utente,password,wsKey)` (T2) — caller settings route (T6). `testAlloggiatiSubmission(bookingId,utente,password,wsKey,admin)` (T3) — caller compliance-test (T6). `ProviderCreds.alloggiati_ws_key` (T4).
- **Live-tune flags (uncertain w/o WSDL):** SOAP method names (`GenerateToken`/`Test`/`Send`), the `ElencoSchedine`/`<string>` namespace, the response field names (`token`/`esito`/`ErroreDes`/`ErroreDettaglio`/`IdOperazione`). All isolated in `alloggiati-api.ts` envelope builders + `extractTag` calls; tests assert the request structure we control + parse representative responses. T8 step 4 is the live acceptance loop.
- **Safety:** GenerateToken + Test register nothing; only Send registers — first real Send is deliberate (T8). No credentials in code/tests (mocked).
