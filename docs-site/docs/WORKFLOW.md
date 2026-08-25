# Bedly — Team Workflow

Questo documento definisce **come** Giuseppe (Product Design / Frontend) e Ali (Backend) lavorano insieme sul progetto Bedly senza pestarsi i piedi.

---

## Principio guida: **contract-first, mock-first**

Prima di scrivere codice ci mettiamo d'accordo su cosa scambiano frontend e backend (il **contratto**). Dopo, ognuno lavora in parallelo:

- **Giuseppe** costruisce UI e flow **contro mock data**, senza dipendere dal backend.
- **Ali** implementa API, DB, RLS **rispettando il contratto**, senza dover aspettare l'UI.
- Quando entrambi i lati sono pronti, si collega l'UI all'API reale con **una singola PR di integrazione**.

---

## Il contratto (Single Source of Truth)

Tre file definiscono il contratto. **Modifiche qui richiedono review di entrambi** (vedi `.github/CODEOWNERS`):

| File | Cosa contiene |
|---|---|
| `src/lib/supabase/types.ts` | TypeScript types delle entità DB (Property, Room, Booking, Guest…) |
| `src/lib/validations.ts` | Schemi Zod per payload API (input validation + tipo inferito) |
| `supabase/migrations/*` | DDL del DB — Ali owner, ma cambio di shape → notifica Giuseppe |

**Regola d'oro**: se un campo cambia nome/tipo in una di queste 3 fonti, è un **breaking change** e si discute prima.

---

## Divisione per cartelle

| Cartella | Owner | Esempi |
|---|---|---|
| `src/app/**/page.tsx`, `layout.tsx` | 🎨 Giuseppe | Pagine, layout, flow |
| `src/components/**` | 🎨 Giuseppe | UI, DS wrappers, client components |
| `src/styles/**`, `src/lib/i18n/**`, `src/lib/hooks/**` | 🎨 Giuseppe | Stili, traduzioni, hook client |
| `src/lib/mocks/**` | 🎨 Giuseppe | Fixture per UI prototyping |
| `public/**`, `content/**` | 🎨 Giuseppe | Asset statici, blog MDX |
| `src/app/api/**` | ⚙️ Ali | Route handler Next.js |
| `src/lib/supabase/**` | ⚙️ Ali | Client Supabase, query helpers, auth guard |
| `src/lib/actions/**` | ⚙️ Ali | Server actions |
| `src/lib/api/**` | ⚙️ Ali | API client helpers che sostituiscono i mock all'integrazione |
| `src/lib/email/**`, `notifications/**`, `analytics/**` | ⚙️ Ali | Integrazioni esterne |
| `supabase/migrations/**` | ⚙️ Ali | Schema, RLS, funzioni SQL |
| Contratto condiviso | 🤝 Entrambi | `types.ts`, `validations.ts`, `CLAUDE.md` |

CODEOWNERS blocca automaticamente il merge senza la review corretta.

---

## Branching

```
main                         ← staging (auto-deploy su staging.bedly.io)
  └── feat/<area>-<breve>    ← feature branch (Giuseppe o Ali)
  └── fix/<breve>            ← bugfix
  └── chore/<breve>          ← config, CI, refactor
```

- Un branch = una feature/bug
- Naming: `feat/inbox-filters`, `fix/booking-total-calculation`, `chore/update-ds-tokens`
- **Mai** pushare direttamente su `main` per feature non triviali → sempre via PR
- **Production** (`bedly.io`) si promuove solo quando Giuseppe lo dice esplicitamente

---

## Lifecycle di una feature

### 1. Allineamento (Notion / Slack, 10 min)

Prima di scrivere codice, Giuseppe e Ali si mettono d'accordo su:

- **Cosa** si costruisce (flow utente, screen coinvolti)
- **Endpoint API** necessari (metodo, path, payload, response)
- **Tabelle DB** impattate (nuove colonne? nuove tabelle? RLS?)
- **Chi fa cosa** (a volte Giuseppe fa tutto FE da solo, a volte serve supporto)

Output: una issue GitHub o un task Notion con la check-list.

### 2. Contratto (Giuseppe + Ali, 5 min)

Si apre una PR piccola (`chore/contract-<feature>`) che aggiunge:

- Eventuali nuovi **type** in `src/lib/supabase/types.ts`
- Eventuali nuovi **Zod schema** in `src/lib/validations.ts`
- Eventuale **migration stub** in `supabase/migrations/` (anche vuota, solo per prenotarla)

Si mergea subito. Ora FE e BE possono partire in parallelo.

### 3. Frontend (Giuseppe, in parallelo)

Giuseppe lavora su `feat/<feature>`:

- Crea pagine, componenti, flow
- Usa **dati dai mock** (`src/lib/mocks/<entity>.ts`) finché l'API non è pronta
- Testa il flow UI completo con mock
- Non tocca `api/**`, `supabase/**`, `actions/**`

Apre PR. Review di Ali solo se tocca file condivisi.

### 4. Backend (Ali, in parallelo)

Ali lavora su `feat/<feature>-api`:

- Scrive migration (se serve)
- Implementa endpoint rispettando lo schema Zod
- Aggiunge RLS policy, rate limit, audit log
- Scrive test

Apre PR. Merge indipendente dalla PR di Giuseppe.

### 5. Integrazione (chi finisce per ultimo)

Ultima PR: **sostituisce i mock con chiamate API reali**.

- Trova i `fetch()` / `import` da `src/lib/mocks/*`
- Li sostituisce con `fetch('/api/...')` o query Supabase
- Test E2E su staging
- Review incrociata

### 6. Deploy

- Merge su `main` → auto-deploy su `staging.bedly.io`
- Test manuale sullo staging
- Giuseppe dice "ok, promuovi" → deploy manuale su production

---

## Workflow FE con mock (dettaglio per Giuseppe)

### Cartella `src/lib/mocks/`

Un file per entità. Ogni file esporta **sia un array mock che una funzione fetch che simula l'API reale**, in modo che al momento dell'integrazione basti sostituire l'import.

```ts
// src/lib/mocks/bookings.ts
import type { Booking } from "@/lib/supabase/types";

export const MOCK_BOOKINGS: Booking[] = [ /* ... */ ];

// Stessa signature dell'API reale futura
export async function fetchBookings(filters?: { status?: string }) {
  await new Promise(r => setTimeout(r, 200)); // simula latenza
  return filters?.status
    ? MOCK_BOOKINGS.filter(b => b.status === filters.status)
    : MOCK_BOOKINGS;
}
```

Nella pagina:

```tsx
// prima (mock)
import { fetchBookings } from "@/lib/mocks/bookings";

// dopo (integrazione, cambia solo l'import)
import { fetchBookings } from "@/lib/api/bookings";
```

### Regole

- **Mai importare direttamente da `src/lib/supabase/*` nelle pagine/componenti FE.** Passa sempre da un'API route o da un helper in `src/lib/api/` (owned by Ali).
- **Mai scrivere migration o modificare RLS da FE**, anche se "ci vuole un attimo".
- Se scopri che ti serve un dato che il backend non espone → apri issue, non improvvisare.

---

## Workflow BE (dettaglio per Ali)

- Ogni endpoint `POST`/`PUT`/`PATCH` valida input con Zod (`src/lib/validations.ts`)
- Response TypeScript deve matchare i type in `src/lib/supabase/types.ts`
- Breaking change al contratto → PR separata, review Giuseppe, mai insieme ad altro
- Migrations in ordine numerico, mai editare una migration già mergiata

---

## PR checklist

Ogni PR deve avere:

- [ ] Descrizione chiara (cosa cambia, perché)
- [ ] Screenshot/GIF se tocca UI
- [ ] Test aggiunti/aggiornati se tocca logica
- [ ] `pnpm typecheck && pnpm test` passano in locale
- [ ] Nessun file fuori dalla propria area di ownership (o review esplicita dell'owner)

## Comunicazione

- **Slack**: domande rapide, stato deploy, alert
- **GitHub issues**: bug, feature request, discussioni tecniche
- **Notion**: roadmap, documenti di design, decisioni
- **PR comments**: review tecnica del codice

**Regola**: se una domanda/risposta richiede più di 3 scambi in Slack, apri una issue.

---

## Emergency: cosa fare se rompi main

1. Prima cosa: avvisa su Slack
2. Se è un fix rapido (< 15 min): apri PR `fix/rollback-xyz`, mergia dopo review
3. Se è complesso: `git revert` del commit incriminato, poi discutete la fix
4. **Mai** `git push --force` su main

---

## Environment variables

Il file `.env.example` è la **Single Source of Truth** delle env var che il progetto usa. Chi aggiunge una nuova variabile deve aggiungerla anche lì (con commento) nella stessa PR.

### Quando servono

- **FE puro (Giuseppe)** — bastano `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`. Il resto può restare vuoto: le feature che dipendono da integrazioni esterne (Stripe, Twilio, Anthropic) degradano gracefully.
- **BE / integration testing full-stack** — servono anche le chiavi server-side: `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `RESEND_API_KEY`, `ANTHROPIC_API_KEY`, `CRON_SECRET`, `GUIDE_TOKEN_SECRET`.

### Come ottenerle

1. **`.env.local` condiviso** — Giuseppe lo passa tramite 1Password / canale privato Slack. Non in chiaro.
2. **Vercel dashboard** — ogni env (staging + production) ha già le sue. `vercel env pull .env.local` scarica quelle dell'env corrente.
3. **Nuova variabile** → chi la aggiunge:
   - aggiorna `.env.example` con una riga commentata che spiega a cosa serve
   - aggiunge la var su Vercel (staging + production) via dashboard o `vercel env add`
   - avvisa l'altro su Slack così aggiorna il suo `.env.local`

Regola: **mai committare `.env.local`**. È in `.gitignore` — se ti appare come staged, fermati e rimuovilo.

---

## Da aggiornare quando cambia qualcosa

Questo file è **vivo**. Se il workflow cambia (nuova convenzione, nuovo tool, nuova area), aggiornalo con una PR. Review obbligatoria di entrambi.
