#!/usr/bin/env node
// Generate a stay-portal token for a booking on the env loaded from .env.staging
// Usage: node scripts/gen-stay-token.mjs <bookingId>

import { readFileSync, existsSync } from "node:fs";
import { createHmac } from "node:crypto";
import { resolve } from "node:path";

const bookingId = process.argv[2];
if (!bookingId) {
  console.error("Usage: node scripts/gen-stay-token.mjs <bookingId>");
  process.exit(1);
}

const envPath = resolve(process.cwd(), ".env.staging");
if (!existsSync(envPath)) {
  console.error("[error] .env.staging not found");
  process.exit(1);
}

const env = {};
for (const line of readFileSync(envPath, "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (!m) continue;
  let v = m[2];
  if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
  env[m[1]] = v;
}

const SECRET = env.GUIDE_TOKEN_SECRET;
if (!SECRET) {
  console.error("[error] GUIDE_TOKEN_SECRET missing in .env.staging");
  process.exit(1);
}

const ts = Date.now().toString();
const sig = createHmac("sha256", SECRET).update(`${bookingId}:${ts}`).digest("hex");
const token = `${ts}.${sig}`;
const url = `https://staging.bedly.io/stay/${bookingId}/check-in?token=${token}`;
console.log(url);
