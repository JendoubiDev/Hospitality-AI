import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Simple in-memory rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();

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

  const response = NextResponse.next();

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

  // Coming soon: redirect / to /coming-soon (remove after launch)
  if (request.nextUrl.pathname === "/") {
    return NextResponse.redirect(new URL("/coming-soon", request.url));
  }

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
    httpOnly: false,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24, // 24h
  });

  return response;
}

export const config = {
  matcher: ["/", "/manager/:path*", "/login", "/signup", "/bedly"],
};
