import { createAdminClient } from "@/lib/supabase/admin";
import { isReserved } from "./reserved";

// DNS-safe slug regex enforced both here and at the DB level (CHECK
// constraint in migration 060). 4-32 chars, [a-z0-9] start/end, hyphens
// allowed in between. Mirrors GitHub / Slack handle conventions.
export const HANDLE_REGEX = /^[a-z0-9][a-z0-9-]{2,30}[a-z0-9]$/;

export type HandleValidation =
  | { valid: true }
  | { valid: false; reason: "too_short" | "too_long" | "invalid_chars" | "reserved" };

export function validateHandle(handle: string): HandleValidation {
  if (handle.length < 4) return { valid: false, reason: "too_short" };
  if (handle.length > 32) return { valid: false, reason: "too_long" };
  if (!HANDLE_REGEX.test(handle)) return { valid: false, reason: "invalid_chars" };
  if (isReserved(handle)) return { valid: false, reason: "reserved" };
  return { valid: true };
}

// Lowercase, hyphen-collapse non-alphanumerics, strip edges, cap at 30.
// Keeps the result regex-compliant in the common case; very short outputs
// fall through to the "host" pad below.
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip diacritics
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

// Derive a starting handle from the most informative source available.
// Property name wins (it's the brand the host already uses); email local
// part is the fallback for accounts that haven't created a property yet.
export function deriveBaseHandle(opts: { email: string; propertyName?: string }): string {
  const fromProperty = opts.propertyName ? slugify(opts.propertyName) : "";
  const candidate = fromProperty.length >= 4 ? fromProperty : slugify(opts.email.split("@")[0] || "");
  // Pad short or empty results to satisfy the 4-char minimum.
  if (candidate.length >= 4) return candidate;
  return (candidate + "host").slice(0, 30);
}

// Walk numeric suffixes (-2, -3, …) until we find a free slot. After 50
// collisions fall back to a 6-char random suffix — virtually unbounded
// uniqueness even in pathological cases.
async function findAvailable(base: string): Promise<string> {
  const admin = createAdminClient();
  const baseSafe = base.length >= 4 ? base : (base + "host").slice(0, 30);

  // First try the base unmodified
  const { data: hit } = await admin
    .from("host_profiles")
    .select("user_id")
    .eq("handle", baseSafe)
    .maybeSingle();
  if (!hit && !isReserved(baseSafe) && HANDLE_REGEX.test(baseSafe)) return baseSafe;

  for (let suffix = 2; suffix <= 50; suffix++) {
    const candidate = baseSafe.slice(0, 30 - String(suffix).length - 1) + "-" + suffix;
    if (isReserved(candidate) || !HANDLE_REGEX.test(candidate)) continue;
    const { data: hit2 } = await admin
      .from("host_profiles")
      .select("user_id")
      .eq("handle", candidate)
      .maybeSingle();
    if (!hit2) return candidate;
  }

  // Fallback: random 6-char suffix
  const rand = Math.random().toString(36).slice(2, 8);
  return baseSafe.slice(0, 30 - rand.length - 1) + "-" + rand;
}

// Public entry: generate-and-insert in one call. Returns the assigned
// handle. Idempotent: if a row already exists for this user_id, returns
// the existing handle untouched.
export async function ensureHostHandle(
  userId: string,
  opts: { email: string; propertyName?: string }
): Promise<string> {
  const admin = createAdminClient();

  const { data: existing } = await admin
    .from("host_profiles")
    .select("handle")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing?.handle) return existing.handle as string;

  const base = deriveBaseHandle(opts);
  const free = await findAvailable(base);

  const { error } = await admin
    .from("host_profiles")
    .insert({ user_id: userId, handle: free });
  if (error) {
    // Race: another concurrent caller inserted first. Re-read the row.
    const { data: reread } = await admin
      .from("host_profiles")
      .select("handle")
      .eq("user_id", userId)
      .maybeSingle();
    if (reread?.handle) return reread.handle as string;
    throw error;
  }
  return free;
}
