#!/usr/bin/env node
/**
 * Migration sanity guard (CI).
 *
 * Prevents the duplicate-number collision class: feature branches cut from an
 * older main reused migration numbers already taken (e.g. 092/093 vs the
 * compliance 092/093 already on main), producing two files with the same NNN
 * prefix — ambiguous apply order + silent overwrite risk.
 *
 * Checks:
 *   1. Every file matches `NNN_snake_name.sql` (3-digit zero-padded prefix).
 *   2. No two files share the same NNN prefix.
 *
 * Gaps are allowed on purpose (numbers are sometimes reserved for an open PR,
 * e.g. 102 for #333 while #331 took 103/104).
 *
 * Exit 1 on any violation so it can gate PRs in CI.
 */
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

const errors = [];
const byPrefix = new Map();
const NAME = /^(\d{3})_[a-z0-9]+(?:_[a-z0-9]+)*\.sql$/;

for (const f of files) {
  if (!NAME.test(f)) {
    errors.push(`Bad name (expected NNN_snake_name.sql): ${f}`);
    continue;
  }
  const prefix = f.slice(0, 3);
  (byPrefix.get(prefix) ?? byPrefix.set(prefix, []).get(prefix)).push(f);
}

for (const [prefix, group] of byPrefix) {
  if (group.length > 1) {
    errors.push(`Duplicate migration number ${prefix}: ${group.join(", ")} — renumber the newer one (use the next free number).`);
  }
}

if (errors.length) {
  console.error("✗ Migration check failed:\n  " + errors.join("\n  "));
  process.exit(1);
}

const max = [...byPrefix.keys()].sort().at(-1) ?? "(none)";
console.log(`✓ Migrations OK — ${files.length} files, no duplicate numbers (highest: ${max}).`);
