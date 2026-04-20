import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Simple in-memory rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();

const ALLOWED_ORIGINS = [
  "https://bedly.io",
  "https://staging.bedly.io",
  "http://localhost:3000",
];

const CSRF_METHODS = ["POST", "PATCH", "DELETE", "PUT"];

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000; // 15 minutes
  const maxAttempts = 10;
  const entry = authAttempts.get(ip);

  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) return false;
  entry.count++;
  return true;
}

export async function middleware(request: NextRequest) {
  // CSRF origin check for state-mutating methods
  if (CSRF_METHODS.includes(request.method)) {
    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");
    const isApi = request.nextUrl.pathname.startsWith("/api/");

    // Skip CSRF check for webhook endpoints (third parties can't send Origin)
    const isWebhook = request.nextUrl.pathname.startsWith("/api/webhook") ||
      request.nextUrl.pathname.startsWith("/api/stripe/webhook");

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

  // Rate limit login/signup POST attempts
  if (
    (request.nextUrl.pathname === "/login" || request.nextUrl.pathname === "/signup") &&
    request.method === "POST"
  ) {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    if (!checkAuthRateLimit(ip)) {
      return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
    }
  }

  // NOTE: no CSP nonce here. CSP Level 3 says a nonce in script-src makes
  // 'unsafe-inline' be ignored by modern browsers, so Next.js runtime
  // inline scripts (which don't receive the nonce) were all blocked and
  // every page rendered blank. Proper nonce propagation into Next.js 16
  // requires threading headers() through every layout/Script component —
  // revisit as a dedicated security task. For now we ship with
  // 'unsafe-inline' + 'unsafe-eval' (the Next.js default) and still keep
  // object-src, frame-ancestors, base-uri, etc. locked down.
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://*.posthog.com https://vercel.live",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https: data: blob:",
    "font-src 'self' https://fonts.gstatic.com",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://api.anthropic.com https://*.ingest.de.sentry.io https://*.posthog.com https://eu.posthog.com https://vercel.live",
    "frame-src 'self' https://js.stripe.com https://vercel.live",
    "form-action 'self'",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join("; ");

  const response = NextResponse.next();

  // Set CSP on the response for every route
  response.headers.set("Content-Security-Policy", csp);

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

  // Redirect authenticated users away from login/signup
  if (user && (request.nextUrl.pathname === "/login" || request.nextUrl.pathname === "/signup")) {
    return NextResponse.redirect(new URL("/manager/home", request.url));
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
