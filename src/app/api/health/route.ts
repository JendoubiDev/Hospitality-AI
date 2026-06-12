import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Health endpoint — fast (target <500ms) configuration + database ping. Used
// by uptime monitors and the deploy smoke test. Env-presence checks are
// strings, not booleans, so the response is human-scannable in a browser tab.
//
// What this DOES verify:
//   - Process is up and serving HTTP
//   - Supabase service-role client can SELECT 1 from `properties`
//   - All critical secrets are present in the environment
//
// What this does NOT verify (intentionally — would slow it down):
//   - Stripe / Anthropic / Twilio / Resend reachability
//   - Supabase Auth OTP send actually works
//   - Stripe webhook signature validity
//
// For deeper readiness checks build a separate /api/readiness with timeouts.
export async function GET(request: NextRequest) {
  // M-8: Gate the detailed checks object behind the CRON_SECRET to prevent
  // recon of which third-party services are configured in this environment.
  // Public monitors only need status + version — not which keys are present.
  const cronSecret = process.env.CRON_SECRET;
  const callerSecret = request.headers.get("x-cron-secret");
  const isInternal = cronSecret && callerSecret === cronSecret;
  const env = (...names: string[]): "ok" | "error" =>
    names.every((n) => Boolean(process.env[n])) ? "ok" : "error";

  const checks: Record<string, "ok" | "error"> = {
    api: "ok",
    database: "error",
    supabase: env("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"),
    resend: env("RESEND_API_KEY"),
    stripe: env("STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"),
    stripe_connect: env("STRIPE_CONNECT_WEBHOOK_SECRET"),
    anthropic: env("ANTHROPIC_API_KEY"),
    twilio: env("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SERVICE_SID"),
    slack: env("SLACK_WEBHOOK_URL"),
    // Reads VAPID_PRIVATE_KEY (the name `src/lib/push/server.ts` actually
    // uses). If the Vercel env was set under a different name (e.g.
    // VAPID_PRI_KEY), this check surfaces the mismatch instead of letting
    // push silently no-op.
    vapid: env("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"),
    upstash: env("UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"),
    cron: env("CRON_SECRET"),
    guide_token: env("GUIDE_TOKEN_SECRET"),
  };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("properties").select("id").limit(1);
    checks.database = error ? "error" : "ok";
  } catch {
    checks.database = "error";
  }

  // Healthy = every required check passes. `upstash` is treated as a soft
  // warning rather than failure: rate limits fall back to in-memory if it's
  // missing, so the app still serves traffic — but uptime checks should
  // notice via the explicit `error` status on that key.
  const required = Object.entries(checks).filter(([k]) => k !== "upstash");
  const healthy = required.every(([, v]) => v === "ok");

  return NextResponse.json(
    {
      status: healthy ? "healthy" : "degraded",
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "unknown",
      // Only expose detailed per-service checks to internal callers with the cron secret.
      // Public monitors (Vercel uptime, StatusPage, etc.) only need the top-level status.
      ...(isInternal ? { checks } : {}),
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
