import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";

// Receives Content-Security-Policy-Report-Only violations from the browser.
// This endpoint is used during the CSP nonce rollout to identify which scripts
// are blocked on each page type before switching to enforced mode.
//
// Violations appear in Sentry as breadcrumb-style messages tagged with the
// blocked-uri and the violated-directive so we can fix them one by one.

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { "csp-report"?: Record<string, unknown> };
    const report = body?.["csp-report"];
    if (!report) return NextResponse.json({ ok: true });

    const blockedUri = report["blocked-uri"] as string | undefined;
    const violatedDirective = report["violated-directive"] as string | undefined;
    const documentUri = report["document-uri"] as string | undefined;
    const scriptSample = report["script-sample"] as string | undefined;

    Sentry.captureMessage(`CSP violation: ${violatedDirective} — ${blockedUri}`, {
      level: "warning",
      tags: {
        csp_blocked_uri: blockedUri?.substring(0, 200) ?? "inline",
        csp_directive: violatedDirective ?? "unknown",
        csp_page: documentUri ?? "unknown",
      },
      extra: {
        ...report,
        // Truncate sample to avoid PII leakage from inline script content
        "script-sample": scriptSample?.substring(0, 100),
      },
    });
  } catch {
    // Never 500 on a report endpoint — browser may retry aggressively
  }

  return NextResponse.json({ ok: true });
}
