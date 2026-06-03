#!/usr/bin/env node
// One-shot helper: mint a Supabase magic-link for an email and print it.
// Bypasses Bedly's app-level rate limits because it talks straight to the
// GoTrue admin API with the service-role key.
//
// Usage:
//   1. Pull the two env vars we need:
//        vercel env pull .env.local --environment=production --yes
//   2. Run:
//        node scripts/issue-magic-link.mjs nadiaelmhami@gmail.com
//   3. Paste the printed link into the host's chat (Slack/WhatsApp/etc).
//
// The .env.local file contains production secrets — delete or .gitignore it
// after use. Already in the repo's .gitignore, but worth confirming.

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const target = process.argv[2];
if (!target) {
  console.error("Usage: node scripts/issue-magic-link.mjs <email>");
  process.exit(1);
}

// Load env from .env.local (vercel env pull writes here by default).
// Avoid pulling in dotenv as a dep — this is a one-off helper.
const envPath = resolve(process.cwd(), ".env.local");
if (!existsSync(envPath)) {
  console.error("[error] .env.local not found. Run first:");
  console.error("  vercel env pull .env.local --environment=production --yes");
  process.exit(1);
}

const envText = readFileSync(envPath, "utf8");
const env = {};
for (const line of envText.split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (!m) continue;
  let v = m[2];
  if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
  env[m[1]] = v;
}

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("[error] Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const res = await fetch(`${url}/auth/v1/admin/generate_link`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "apikey": key,
    "Authorization": `Bearer ${key}`,
  },
  body: JSON.stringify({ type: "magiclink", email: target }),
});

const json = await res.json();
if (!res.ok) {
  console.error("[error] Supabase responded", res.status, JSON.stringify(json, null, 2));
  process.exit(1);
}

const link = json?.action_link || json?.properties?.action_link;
if (!link) {
  console.error("[error] No action_link in response:", JSON.stringify(json, null, 2));
  process.exit(1);
}

console.log("\n✅ Magic link for", target);
console.log("\n" + link + "\n");
console.log("Send this link to the host. It's single-use; clicking signs them in.");
