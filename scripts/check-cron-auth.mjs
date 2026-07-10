#!/usr/bin/env node
/**
 * Critical-cron auth wiring guard (CI).
 *
 * Round 2 architectural review, §11 "Verification-before-merge gap": a
 * phantom cron auth check silently 401'd all 13 crons for ~2 months (5 May →
 * 2 Jul) with no test catching it — balance charges, access-code release,
 * and OTA import were dead the entire window. `src/lib/cron-auth.ts` itself
 * is unit-tested, but nothing verified every cron route actually WIRES it
 * in — a route that forgets the call, or drops the early return, ships
 * either fully unauthenticated or (worse) silently inert, with lint/tsc/
 * build all green.
 *
 * Checks every `src/app/api/cron/*\/route.ts`:
 *   1. Imports `requireCronAuth` from "@/lib/cron-auth".
 *   2. Calls it and captures the result.
 *   3. Early-returns that result before doing any work.
 *
 * This is deliberately a fast static check (mirrors check-migrations.mjs),
 * not a live HTTP smoke test — it catches "the wiring is missing/broken",
 * which is what actually shipped broken; a live smoke test would need real
 * Stripe/Supabase creds to be meaningful and doesn't belong in every PR's CI.
 *
 * Exit 1 on any violation so it can gate PRs in CI.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const cronDir = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "app", "api", "cron");

// Recursive: a cron route nested deeper than cron/<name>/route.ts (e.g. a
// future cron/<group>/<name>/route.ts) must not silently escape the guard.
function collectRouteFiles(dir) {
  const found = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...collectRouteFiles(path));
    else if (name === "route.ts") found.push(path);
  }
  return found;
}
const routeFiles = collectRouteFiles(cronDir);

const IMPORT_RE = /requireCronAuth/;
const CALL_RE = /(\w+)\s*=\s*requireCronAuth\(/;
// Brace-tolerant: matches `if (x) return x`, `if (x) { return x; }`, and
// newline-separated forms — a future braced guard must not fail CI.
const EARLY_RETURN_RE = (varName) =>
  new RegExp(`if\\s*\\(\\s*${varName}\\s*\\)\\s*\\{?\\s*return\\s+${varName}\\b`);

const errors = [];

for (const path of routeFiles) {
  const src = readFileSync(path, "utf8");
  const rel = path.split(join("src", "app")).pop();

  if (!IMPORT_RE.test(src)) {
    errors.push(`${rel}: does not reference requireCronAuth at all — cron is unauthenticated.`);
    continue;
  }

  const callMatch = src.match(CALL_RE);
  if (!callMatch) {
    errors.push(`${rel}: imports requireCronAuth but never calls it (\`const x = requireCronAuth(request)\`).`);
    continue;
  }

  const varName = callMatch[1];
  if (!EARLY_RETURN_RE(varName).test(src)) {
    errors.push(
      `${rel}: calls requireCronAuth() into \`${varName}\` but has no \`if (${varName}) return ${varName}\` guard — the auth result is computed but never enforced.`
    );
  }
}

if (errors.length) {
  console.error("✗ Cron auth wiring check failed:\n  " + errors.join("\n  "));
  process.exit(1);
}

console.log(`✓ Cron auth wiring OK — ${routeFiles.length} cron routes all call and enforce requireCronAuth().`);
