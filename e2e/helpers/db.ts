import { Client } from "pg";

// Direct Postgres reader for E2E assertions. Deliberately bypasses the
// Supabase JS client so tests assert on raw rows the app actually wrote,
// independent of RLS / service-role wiring. Points at the local-Docker
// Supabase DB by default; override with E2E_DATABASE_URL in CI.
const CONN =
  process.env.E2E_DATABASE_URL ||
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export async function dbQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const client = new Client({ connectionString: CONN });
  await client.connect();
  try {
    const res = await client.query(sql, params);
    return res.rows as T[];
  } finally {
    await client.end();
  }
}

export const bookingByRef = (ref: string) =>
  dbQuery("select * from bookings where booking_ref = $1", [ref]).then(
    (r) => r[0]
  );

export const guestByEmail = (email: string) =>
  dbQuery("select * from guests where email = $1", [email]).then((r) => r[0]);
