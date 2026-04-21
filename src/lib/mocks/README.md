# Mocks

Fixture per sviluppare l'UI in parallelo al backend.

## Perché esistono

Giuseppe (FE) lavora contro questi mock finché Ali (BE) non ha l'endpoint pronto. Al momento dell'integrazione, basta cambiare l'import da `@/lib/mocks/xyz` a `@/lib/api/xyz` (o a una fetch diretta a `/api/xyz`).

## Regole

1. **Una entità per file** (`bookings.ts`, `rooms.ts`, `guests.ts`…).
2. Ogni file esporta:
   - un array `MOCK_<ENTITY>` (array tipato)
   - una o più funzioni `fetch<Entity>()` con la stessa signature che avrà l'API reale
3. I type vengono **sempre** da `@/lib/supabase/types` — mai ridefinirli qui.
4. Simula una latenza (`await new Promise(r => setTimeout(r, 200))`) per beccare bug di loading state.
5. Non importare i mock in codice di produzione (`api/**`, `actions/**`, `supabase/**`).

## Come usarli in una pagina

```tsx
// src/app/manager/bookings/page.tsx
import { fetchBookings } from "@/lib/mocks/bookings"; // 👈 solo finché l'API non è pronta

export default async function Page() {
  const bookings = await fetchBookings({ status: "confirmed" });
  return <BookingsList bookings={bookings} />;
}
```

Quando Ali ha finito l'endpoint:

```tsx
import { fetchBookings } from "@/lib/api/bookings"; // ✅ API reale
```

Nessun altro cambiamento nella pagina.

## Migrazione dal vecchio `src/lib/mock-data.ts`

Il file `src/lib/mock-data.ts` è il precursore di questa cartella. Nuovi mock vanno qui, divisi per entità. Quando tocchi una feature, sposta i mock pertinenti da `mock-data.ts` al file dedicato.
