export type Severity = "critical" | "high" | "medium" | "low" | "info";
export type FindingStatus = "fixed" | "mitigated" | "accepted" | "open";
export type CheckStatus = "pass" | "fail" | "partial" | "na";

export interface SecurityFinding {
  id: string;
  severity: Severity;
  title: string;
  location: string;
  status: FindingStatus;
  session: string;
  description: string;
}

export interface ChecklistItem {
  id: string;
  category: string;
  label: string;
  status: CheckStatus;
  note?: string;
}

export const AUDIT_DATE = "2026-04-29";
export const AUDIT_VERSION = "Sessions A-C + D (29 Apr 2026)";

export const FINDINGS: SecurityFinding[] = [
  {
    id: "A-01",
    severity: "critical",
    title: "Wi-Fi password exposed in AI assistant tool output",
    location: "src/lib/assistant/tools.ts — getSettings()",
    status: "fixed",
    session: "A",
    description: "wifiPassword was returned to the client as part of getSettings tool response. Removed from output.",
  },
  {
    id: "A-02",
    severity: "high",
    title: "iCal import syncs all tenants when called with manager session",
    location: "src/app/api/ical/import/route.ts",
    status: "fixed",
    session: "A",
    description: "Authenticated manager could trigger iCal sync for all properties. Feed query now scoped to caller property_id when not a cron invocation.",
  },
  {
    id: "A-03",
    severity: "high",
    title: "charge-balance lacks booking ownership check",
    location: "src/app/api/bookings/charge-balance/route.ts",
    status: "fixed",
    session: "A",
    description: "Any authenticated manager could POST with any booking_id and trigger an off-session Stripe charge. Fixed by verifying booking.room.property_id === callerPropertyId.",
  },
  {
    id: "A-04",
    severity: "medium",
    title: "FALLBACK_PROPERTY_ID leaks data on misconfigured deploy",
    location: "src/app/api/property/public/route.ts, src/app/api/availability/route.ts",
    status: "fixed",
    session: "A",
    description: "Missing propertyId param silently fell back to a hardcoded UUID. Now returns 400 when param is absent.",
  },
  {
    id: "A-05",
    severity: "medium",
    title: "MFA unenroll allows AAL1 session to remove factor silently",
    location: "src/app/api/auth/mfa/route.ts",
    status: "fixed",
    session: "A",
    description: "Unenroll action required factorId but no TOTP proof. Fixed by requiring a fresh TOTP challenge before unenroll.",
  },
  {
    id: "A-06",
    severity: "medium",
    title: "Concierge conversationHistory unbounded — cost amplification",
    location: "src/lib/validations.ts — conciergeSchema",
    status: "fixed",
    session: "A",
    description: "role was z.string() (any value) and text had no length cap. Now bounded to enum roles, 2000-char messages, 20 turns max.",
  },
  {
    id: "A-07",
    severity: "medium",
    title: "Month param NaN injection in availability calendar",
    location: "src/app/api/availability/route.ts",
    status: "fixed",
    session: "A",
    description: "?month=abc produced NaN dates causing undefined date range behaviour. Validated to YYYY-MM regex before use.",
  },
  {
    id: "A-08",
    severity: "low",
    title: "CSV import has no row-count limit",
    location: "src/app/api/import/route.ts",
    status: "fixed",
    session: "A",
    description: "Large payload could cause excessive DB writes. Capped at 500 rows with 400 response.",
  },
  {
    id: "A-09",
    severity: "low",
    title: "GUIDE_TOKEN_SECRET defaults to empty string — silent deploy failure",
    location: "src/lib/guide-token.ts:3",
    status: "accepted",
    session: "A",
    description: "When env var is unset, generateGuideToken throws at runtime but no startup alert fires. Visible in Sentry logs.",
  },
  {
    id: "A-10",
    severity: "info",
    title: "In-memory rate limiter ineffective on multi-instance deploy",
    location: "src/lib/rate-limit.ts",
    status: "mitigated",
    session: "A",
    description: "Each Vercel function instance has its own counter. Upstash Redis path documented but not enforced at startup.",
  },
  {
    id: "B-01",
    severity: "high",
    title: "Anon Realtime subscription reads all messages (RLS USING true)",
    location: "supabase/migrations/024_rls_isolation_restore.sql",
    status: "accepted",
    session: "B",
    description: "messages table RLS for anon SELECT uses USING (true). Accepted: guest chat requires anon read; full fix requires adding property_id to messages.",
  },
  {
    id: "B-02",
    severity: "medium",
    title: "CSP unsafe-inline + unsafe-eval fully weaponizes XSS",
    location: "src/middleware.ts:61-71",
    status: "accepted",
    session: "B",
    description: "Nonce-based CSP reverted due to Next.js App Router limitations. Any XSS vector is fully executable. No user-supplied HTML is rendered.",
  },
  {
    id: "B-03",
    severity: "info",
    title: "SSRF guard relies on DNS resolution at allow-time",
    location: "src/lib/ical/ssrf-guard.ts",
    status: "mitigated",
    session: "B",
    description: "DNS rebinding could allow a URL to pass SSRF check. Mitigated by RFC-1918 range blocking in assertExternalUrl().",
  },
  {
    id: "C-01",
    severity: "high",
    title: "Stripe webhook signing secret missing causes silent accept",
    location: "src/app/api/webhook/stripe/route.ts",
    status: "fixed",
    session: "C",
    description: "Without STRIPE_WEBHOOK_SECRET the handler would process unverified events. constructEvent throws if secret unset.",
  },
  {
    id: "C-02",
    severity: "medium",
    title: "HTML injection in booking confirmation emails",
    location: "src/lib/email/booking-confirmation.ts",
    status: "fixed",
    session: "C",
    description: "guest_name and other user-supplied fields interpolated directly into HTML. Fixed via escapeHtml() wrapper.",
  },
  {
    id: "C-03",
    severity: "medium",
    title: "Email From header injection via property name",
    location: "src/lib/email/index.ts",
    status: "fixed",
    session: "C",
    description: "Property name from DB used in From header without sanitisation. Fixed by safeFromName() stripping CRLF characters.",
  },
  {
    id: "D-01",
    severity: "medium",
    title: "iCal multi-tenant scope fix also tightens cron path",
    location: "src/app/api/ical/import/route.ts",
    status: "fixed",
    session: "D",
    description: "See A-02. SSRF guard was already applied to the fetch call; tenant scope fix benefits all invocation paths.",
  },
  {
    id: "D-02",
    severity: "low",
    title: "Demo-property page passed no propertyId to booking widget",
    location: "src/app/demo-property/page.tsx",
    status: "fixed",
    session: "D",
    description: "After removing FALLBACK_PROPERTY_ID, the demo page broke. Fixed by passing NEXT_PUBLIC_DEMO_PROPERTY_ID env var explicitly.",
  },
  {
    id: "D-03",
    severity: "info",
    title: "Double-booking race condition mitigated by DB exclusion constraint",
    location: "supabase/migrations/028_btree_gist_exclusion.sql",
    status: "fixed",
    session: "D",
    description: "btree_gist exclusion constraint prevents overlapping confirmed bookings at the DB level.",
  },
  {
    id: "D-04",
    severity: "info",
    title: "Booking refs used Math.random() — predictable",
    location: "src/lib/booking-ref.ts",
    status: "fixed",
    session: "D",
    description: "randomBytes(4) from crypto module now used for CSPRNG booking reference generation.",
  },
];

export const CHECKLIST: ChecklistItem[] = [
  { id: "auth-01", category: "Authentication", label: "Passwordless OTP flow implemented", status: "pass" },
  { id: "auth-02", category: "Authentication", label: "TOTP MFA available and enforced via middleware AAL2 gate", status: "pass" },
  { id: "auth-03", category: "Authentication", label: "MFA unenroll requires TOTP re-verification", status: "pass", note: "Fixed this session" },
  { id: "auth-04", category: "Authentication", label: "Google OAuth scoped to email + profile only", status: "pass" },
  { id: "auth-05", category: "Authentication", label: "Session expiry and rotation handled by Supabase Auth", status: "pass" },
  { id: "authz-01", category: "Authorization", label: "requireAuth() used on all manager API routes", status: "pass" },
  { id: "authz-02", category: "Authorization", label: "getPropertyId() scopes all DB queries to caller tenant", status: "pass" },
  { id: "authz-03", category: "Authorization", label: "RLS policies enabled on all 12 tables", status: "pass" },
  { id: "authz-04", category: "Authorization", label: "IDOR check on charge-balance endpoint", status: "pass", note: "Fixed this session" },
  { id: "authz-05", category: "Authorization", label: "Role-based access enforced in middleware", status: "pass" },
  { id: "authz-06", category: "Authorization", label: "Anon messages RLS scoped to property", status: "fail", note: "Open — requires messages table migration" },
  { id: "input-01", category: "Input Validation", label: "Zod schemas on all API route bodies", status: "pass" },
  { id: "input-02", category: "Input Validation", label: "Month param validated (YYYY-MM regex)", status: "pass", note: "Fixed this session" },
  { id: "input-03", category: "Input Validation", label: "Concierge payload bounded (role enum, text max, history max)", status: "pass", note: "Fixed this session" },
  { id: "input-04", category: "Input Validation", label: "CSV import row count capped at 500", status: "pass", note: "Fixed this session" },
  { id: "input-05", category: "Input Validation", label: "iCal URL SSRF guard (assertExternalUrl)", status: "pass" },
  { id: "output-01", category: "Output Encoding", label: "escapeHtml() applied to all user fields in email templates", status: "pass" },
  { id: "output-02", category: "Output Encoding", label: "safeFromName() strips CRLF from email From header", status: "pass" },
  { id: "output-03", category: "Output Encoding", label: "Wi-Fi password excluded from AI tool output", status: "pass", note: "Fixed this session" },
  { id: "csrf-01", category: "CSRF", label: "Origin header check in middleware for state-changing requests", status: "pass" },
  { id: "csrf-02", category: "CSRF", label: "SameSite=Lax cookies enforced by Supabase Auth", status: "pass" },
  { id: "csp-01", category: "CSP", label: "CSP header present on all responses", status: "partial", note: "unsafe-inline + unsafe-eval present; nonce approach deferred post-launch" },
  { id: "csp-02", category: "CSP", label: "Referrer-Policy: strict-origin-when-cross-origin", status: "pass" },
  { id: "csp-03", category: "CSP", label: "X-Frame-Options: DENY", status: "pass" },
  { id: "csp-04", category: "CSP", label: "X-Content-Type-Options: nosniff", status: "pass" },
  { id: "pay-01", category: "Payment Security", label: "Stripe webhook signature verification (constructEvent)", status: "pass" },
  { id: "pay-02", category: "Payment Security", label: "Idempotency via stripe_webhook_logs dedup", status: "pass" },
  { id: "pay-03", category: "Payment Security", label: "Direct Charges route through connected account", status: "pass" },
  { id: "pay-04", category: "Payment Security", label: "charge-balance scoped to caller property", status: "pass", note: "Fixed this session" },
  { id: "sec-01", category: "Secrets Management", label: "All secrets in env vars, not committed", status: "pass" },
  { id: "sec-02", category: "Secrets Management", label: "GUIDE_TOKEN_SECRET has startup alert when unset", status: "fail", note: "Accepted risk — visible in Sentry" },
  { id: "sec-03", category: "Secrets Management", label: "Upstash Redis enforced on production", status: "partial", note: "In-memory fallback active on multi-instance" },
  { id: "audit-01", category: "Audit Trail", label: "audit_logs table captures key manager actions", status: "pass" },
  { id: "audit-02", category: "Audit Trail", label: "Stripe webhook events logged with timestamp", status: "pass" },
  { id: "rl-01", category: "Rate Limiting", label: "MFA endpoint rate-limited (10 req/15 min per IP)", status: "pass" },
  { id: "rl-02", category: "Rate Limiting", label: "Rate limiter uses Upstash Redis on production", status: "partial", note: "In-memory fallback active" },
  { id: "dep-01", category: "Dependencies", label: "pnpm audit clean (no high/critical CVEs)", status: "pass" },
];

export function computeScore(): number {
  const weights: Record<CheckStatus, number> = { pass: 1, partial: 0.5, fail: 0, na: 1 };
  const applicable = CHECKLIST.filter((c) => c.status !== "na");
  if (applicable.length === 0) return 0;
  const earned = applicable.reduce((sum, c) => sum + weights[c.status], 0);
  return Math.round((earned / applicable.length) * 100);
}

export function countBySeverity(): Record<Severity, number> {
  const counts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of FINDINGS) counts[f.severity]++;
  return counts;
}

export function countByStatus(): Record<FindingStatus, number> {
  const counts: Record<FindingStatus, number> = { fixed: 0, mitigated: 0, accepted: 0, open: 0 };
  for (const f of FINDINGS) counts[f.status]++;
  return counts;
}
