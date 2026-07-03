import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

const ALLOWED_ORIGINS = [
  "https://bedly.io",
  "https://staging.bedly.io",
  "http://localhost:3000",
  // Vercel injects VERCEL_URL automatically per-deployment (no scheme prefix)
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  // Explicit override for custom domains / staging aliases
  ...(process.env.NEXT_PUBLIC_APP_URL ? [process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")] : []),
].filter(Boolean) as string[];

const CSRF_METHODS = ["POST", "PATCH", "DELETE", "PUT"];

// Pilot mode (May 2026): bedly.io is not publicly launched yet, so every
// marketing route should funnel visitors through the waitlist on
// /coming-soon. Pilot host (Nadia) and her guests still need /manager,
// /login, /setup, /book, /chat, /verify, /guide and /api to keep working,
// plus /(legal) so privacy / terms / cookies stay accessible from the
// coming-soon footer.
//
// Toggling per-environment:
// - Production (bedly.io): no env var set → COMING_SOON stays true → gate ON
// - Preview (staging.bedly.io): NEXT_PUBLIC_COMING_SOON=0 in Vercel Preview
//   scope → gate OFF, full landing visible for E2E testing.
// - Public launch (1 June 2026): set NEXT_PUBLIC_COMING_SOON=0 in Production
//   scope too. No code change needed — just flip the env var.
const COMING_SOON =
  process.env.NEXT_PUBLIC_COMING_SOON !== "0" &&
  process.env.NEXT_PUBLIC_COMING_SOON !== "false";

const COMING_SOON_ALLOWLIST = [
  "/coming-soon",
  "/manager",
  "/login",
  // Persistent sales-demo entry point — bypasses /login's email-OTP flow
  // so prospects can return without us forwarding a fresh OTP each time.
  // The route itself host-checks for staging only.
  "/demo-login",
  "/setup",
  "/book",
  // Stripe Checkout's success_url and cancel_url land guests on
  // bedly.io/booking/success and /booking/cancelled. Pre-fix the
  // coming-soon gate was bouncing those redirects to /coming-soon, so
  // every paying guest landed on the waitlist page instead of their
  // confirmation. Surfaced during live E2E test on 2026-05-07.
  "/booking",
  "/chat",
  "/verify",
  // /verify-email?token=... is the URL the booking-confirmation email
  // sends guests to. The allowlist's prefix match (`/verify` + startsWith
  // `/verify/`) doesn't catch `/verify-email`, so the link was bouncing
  // every guest to /coming-soon — same coming-soon-leak class as /booking.
  "/verify-email",
  // Post-stay review request email links here — same allowlist gap as
  // /booking and /verify-email. Audited all baseUrl/* references in
  // src/lib/email/ on 2026-05-07; this closes the set.
  "/review",
  "/guide",
  // Per-guest document upload page from #195 — guests land here from
  // the booking-confirmation email. Same shape as /verify and /guide.
  "/guest-doc",
  // Stay portal — token-authenticated guest home for the duration of their
  // stay (PR #8). Same public-but-token-gated pattern as /guide and /guest-doc.
  "/stay",
  "/h",
  "/api",
  "/privacy",
  "/terms",
  "/cookies",
];

// Top-level public assets that are NOT under /_next/static — manifest.json
// and the service worker live at the root for PWA install. The middleware
// matcher already excludes /_next/static and image extensions, but these
// two have a .json / .js extension that the matcher doesn't filter, so
// without an explicit allowance the coming-soon redirect rewrites them to
// the HTML waitlist page. The PWA then has no valid manifest and the SW
// fails to parse — surfacing as 'SecurityError' when pushManager.subscribe
// runs on iOS, where the spec requires a valid registered SW. Discovered
// during the 2026-05-07 live E2E test.
const COMING_SOON_FILE_ALLOWLIST = new Set<string>([
  "/manifest.json",
  "/sw.js",
  "/robots.txt",
  "/sitemap.xml",
]);

function isComingSoonAllowed(pathname: string): boolean {
  if (pathname === "/coming-soon") return true;
  if (COMING_SOON_FILE_ALLOWLIST.has(pathname)) return true;
  return COMING_SOON_ALLOWLIST.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

// Public API paths that never require authentication. Skipping getUser()
// on these removes 60-150ms of Supabase round-trip per booking widget call
// (5 widget calls × ~100ms = ~500ms unnecessary LCP on first load).
const PUBLIC_API_PATHS = new Set([
  "/api/availability",
  // D-8: the widget room catalog. The ?all=true manager branch self-auths via
  // requireAuth() inside the route, so skipping the proxy getUser() here is safe
  // (it only removed the redundant session round-trip on the public branch).
  "/api/rooms",
  "/api/property/public",
  "/api/property/cancellation-policy",
  "/api/extras",
  "/api/health",
  "/api/readiness",
  "/api/concierge",
  "/api/booking",
  "/api/translate",
  "/api/reviews",
  "/api/guest-doc",
  "/api/stay",
  "/api/host",
  "/api/csp-report",
]);

const CSP_DIRECTIVES_BASE = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:",
  "font-src 'self' https://fonts.gstatic.com",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://api.anthropic.com https://*.ingest.de.sentry.io https://*.posthog.com https://eu.posthog.com https://vercel.live",
  "frame-src 'self' https://js.stripe.com https://vercel.live",
  "form-action 'self'",
  "object-src 'none'",
  "base-uri 'self'",
];

// Enforced CSP (current safe state — keeps unsafe-inline while nonce rollout is validated).
// M-9: /book/* uses frame-ancestors * so hosts can embed the widget in their own site.
// All other routes keep frame-ancestors 'self' to prevent clickjacking.
function buildCsp(allowEmbed = false): string {
  return [
    "script-src 'self' 'unsafe-inline' https://js.stripe.com https://*.posthog.com https://vercel.live",
    ...CSP_DIRECTIVES_BASE,
    allowEmbed ? "frame-ancestors *" : "frame-ancestors 'self'",
  ].join("; ");
}

// Report-Only CSP with nonce for HTML paths. Browsers report violations to
// /api/csp-report (→ Sentry) without blocking anything. Once all violations
// are resolved this becomes the enforced CSP.
function buildCspReportOnly(nonce: string, allowEmbed = false): string {
  return [
    `script-src 'nonce-${nonce}' 'strict-dynamic' https://js.stripe.com https://*.posthog.com https://vercel.live`,
    ...CSP_DIRECTIVES_BASE,
    allowEmbed ? "frame-ancestors *" : "frame-ancestors 'self'",
    "report-uri /api/csp-report",
  ].join("; ");
}

function isPublicApi(pathname: string): boolean {
  for (const p of PUBLIC_API_PATHS) {
    if (pathname === p || pathname.startsWith(`${p}/`)) return true;
  }
  return (
    pathname.startsWith("/api/cron/") ||
    // E-1: QStash queue workers authenticate via the Upstash signature
    // (verifyQStash), not a session — skip proxy auth/CSRF like other webhooks.
    pathname.startsWith("/api/queue/") ||
    pathname.startsWith("/api/webhook/") ||
    pathname.startsWith("/api/stripe/webhook") ||
    pathname.startsWith("/api/stripe/connect/webhook") ||
    pathname === "/api/auth/email-hook" ||
    pathname === "/api/sentry/webhook"
  );
}

export async function proxy(request: NextRequest) {
  // E-7 (audit): a correlation id per request. Reuse an upstream x-request-id
  // if a proxy set one, else mint one. Forwarded to the handler (readable via
  // getRequestId()) and echoed on the response so support can tie a failing
  // call to its logs. Set on every /api response path below.
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();

  // Pilot-mode gate: anything that isn't an app surface or legal page
  // bounces to /coming-soon. Runs before everything else so we never
  // bother authenticating against marketing routes.
  if (
    COMING_SOON &&
    request.method === "GET" &&
    !isComingSoonAllowed(request.nextUrl.pathname)
  ) {
    return NextResponse.redirect(new URL("/coming-soon", request.url));
  }

  // Public API paths: skip auth entirely. CSP headers still applied below.
  if (isPublicApi(request.nextUrl.pathname)) {
    const publicHeaders = new Headers(request.headers);
    publicHeaders.set("x-request-id", requestId);
    const response = NextResponse.next({ request: { headers: publicHeaders } });
    const csp = buildCsp();
    response.headers.set("Content-Security-Policy", csp);
    response.headers.set("x-request-id", requestId);
    return response;
  }

  // Auth v2: /signup is absorbed into /login (single email entry branches
  // new vs returning users via /api/auth/check-email). Redirect stale links.
  if (request.nextUrl.pathname === "/signup") {
    const loginUrl = new URL("/login", request.url);
    request.nextUrl.searchParams.forEach((v, k) => loginUrl.searchParams.set(k, v));
    return NextResponse.redirect(loginUrl);
  }

  // CSRF origin check for state-mutating methods
  if (CSRF_METHODS.includes(request.method)) {
    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");
    const isApi = request.nextUrl.pathname.startsWith("/api/");

    // Skip CSRF check for webhook endpoints (third parties can't send Origin)
    // Whitelist all server-to-server webhook receivers from CSRF checks —
    // third parties (Stripe, etc.) can't send a same-origin Origin header.
    // The check matches /api/webhook*, /api/stripe/webhook*, and also
    // /api/stripe/connect/webhook* which was previously falling through to
    // the 403 branch because "connect/webhook" doesn't startsWith
    // "stripe/webhook".
    const pathname = request.nextUrl.pathname;
    const isWebhook = pathname.startsWith("/api/webhook") ||
      pathname.startsWith("/api/stripe/webhook") ||
      pathname.startsWith("/api/stripe/connect/webhook") ||
      pathname === "/api/auth/email-hook" ||
      pathname === "/api/sentry/webhook";

    if (!isWebhook) {
      if (origin !== null) {
        if (!ALLOWED_ORIGINS.includes(origin)) {
          return new NextResponse("Forbidden", { status: 403 });
        }
      } else if (isApi) {
        // No Origin header — require a same-origin Referer for /api/* mutations
        const refererOk = referer && ALLOWED_ORIGINS.some((o) => referer.startsWith(o + "/") || referer === o);
        if (!refererOk) {
          return new NextResponse("Forbidden", { status: 403 });
        }
      }
    }
  }

  // Auth-v2: /login and /signup no longer receive POSTs (FE calls
  // /api/auth/check-email, /send-otp, /verify-otp instead, each of which has
  // its own per-endpoint rate limit). The old page-level IP bucket here is
  // obsolete — dropping it keeps middleware lean.

  // Enforced CSP keeps unsafe-inline so existing inline scripts aren't
  // blocked while we diagnose. Report-Only CSP uses a per-request nonce
  // + strict-dynamic and reports violations to /api/csp-report (→ Sentry)
  // without blocking anything. Once all Report-Only violations are resolved
  // the nonce policy will graduate to enforced and unsafe-inline will drop.
  //
  // Skip nonce for /api/* paths: those responses may be cached with
  // s-maxage; a frozen nonce in the CDN would mismatch per-request HTML
  // nonces and trigger false positives in the report stream.
  const pathname = request.nextUrl.pathname;
  const isApiPath = pathname.startsWith("/api/");

  let nonce: string | undefined;
  const requestHeaders = new Headers(request.headers);
  // x-pathname: the root layout (RSC) reads this to pick <html lang> per
  // route. usePathname is client-only and Next 16 doesn't expose the
  // current URL to server components, so middleware injects it. Audit
  // M1-003 (WCAG 3.1.1).
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  requestHeaders.set("x-request-id", requestId); // E-7: forward to the handler
  if (!isApiPath) {
    const nonceBytes = new Uint8Array(16);
    crypto.getRandomValues(nonceBytes);
    nonce = btoa(String.fromCharCode(...nonceBytes));
    requestHeaders.set("x-nonce", nonce);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("x-request-id", requestId); // E-7: echo for log correlation

  // M-9: booking widget must be embeddable in hosts' own websites via <iframe>.
  // Allow cross-origin framing only for /book/* — all other routes stay locked.
  const allowEmbed = pathname.startsWith("/book/");
  response.headers.set("Content-Security-Policy", buildCsp(allowEmbed));
  if (nonce) {
    response.headers.set("Content-Security-Policy-Report-Only", buildCspReportOnly(nonce, allowEmbed));
  }
  // Remove X-Frame-Options on widget paths — it's redundant with frame-ancestors
  // but some older proxies enforce it independently and would block embedding.
  if (allowEmbed) {
    response.headers.delete("X-Frame-Options");
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  // Protect /manager/* routes — redirect to login if not authenticated
  if (!user && request.nextUrl.pathname.startsWith("/manager")) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  // MFA gate: if the user has a verified TOTP factor, `signInWithPassword`
  // only lands AAL1. Block /manager/* until they complete the TOTP challenge
  // (AAL2). Without this the password alone is enough to reach the dashboard.
  if (user && request.nextUrl.pathname.startsWith("/manager")) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("mfa", "1");
      loginUrl.searchParams.set("redirect", request.nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Post-auth gate: authed user (AAL satisfied) with no property → force
  // onboarding. Without this, /api/property, /api/rooms, /api/tasks etc. all
  // throw "Property not found" → 500 flood on /manager/home. Mirrors the
  // bedly_has_prop cookie cache used by the /login redirect below.
  // Covers both owners (owner_user_id) and collaborators (team_members).
  if (user && request.nextUrl.pathname.startsWith("/manager")) {
    let hasProperty = request.cookies.get("bedly_has_prop")?.value === "1";
    if (!hasProperty) {
      const [{ count: ownedCount }, { count: memberCount }] = await Promise.all([
        supabase
          .from("properties")
          .select("id", { count: "exact", head: true })
          .eq("owner_user_id", user.id),
        supabase
          .from("team_members")
          .select("property_id", { count: "exact", head: true })
          .eq("auth_user_id", user.id)
          .eq("active", true),
      ]);
      hasProperty = (ownedCount ?? 0) > 0 || (memberCount ?? 0) > 0;
      if (hasProperty) {
        response.cookies.set("bedly_has_prop", "1", {
          httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30,
        });
      }
    }
    if (!hasProperty) {
      return NextResponse.redirect(new URL("/setup", request.url));
    }
  }

  // Redirect authenticated users away from login/signup. If they haven't
  // completed setup yet (no property), send them to /setup instead of the
  // dashboard — otherwise they land on an empty "no property" state.
  // `bedly_has_prop` cookie is set at /api/setup success to skip the lookup
  // on the hot path.
  //
  // Exception: if the user is AAL1 but AAL2 is required, they still need to
  // finish the TOTP challenge on /login — don't redirect them away.
  if (user && request.nextUrl.pathname === "/login") {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const mfaPending = aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2";
    if (mfaPending) {
      return response;
    }
    let hasProperty = request.cookies.get("bedly_has_prop")?.value === "1";
    if (!hasProperty) {
      // Cover owners and active team members — a collaborator without an
      // owned property still has dashboard access via team_members.
      const [{ count: ownedCount }, { count: memberCount }] = await Promise.all([
        supabase
          .from("properties")
          .select("id", { count: "exact", head: true })
          .eq("owner_user_id", user.id),
        supabase
          .from("team_members")
          .select("property_id", { count: "exact", head: true })
          .eq("auth_user_id", user.id)
          .eq("active", true),
      ]);
      hasProperty = (ownedCount ?? 0) > 0 || (memberCount ?? 0) > 0;
      if (hasProperty) {
        response.cookies.set("bedly_has_prop", "1", {
          httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30,
        });
      }
    }
    const target = hasProperty ? "/manager/home" : "/setup";
    return NextResponse.redirect(new URL(target, request.url));
  }

  // Geo-detection: set country cookie from Vercel header
  const country = request.headers.get("x-vercel-ip-country") || "unknown";
  response.cookies.set("country", country, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24, // 24h
  });

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.svg$|.*\\.png$|.*\\.jpg$|.*\\.jpeg$|.*\\.gif$|.*\\.webp$|.*\\.ico$|.*\\.woff2?$|.*\\.ttf$).*)"],
};
