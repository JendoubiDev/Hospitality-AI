import type { Metadata, Viewport } from "next";
import { DM_Sans, DM_Mono } from "next/font/google";
import { headers } from "next/headers";
import { Suspense } from "react";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { PostHogProvider } from "@/components/PostHogProvider";
import CookieBanner from "@/components/CookieBanner";
import { createClient } from "@/lib/supabase/server";
import {
  isSupportedLang,
  resolveHtmlLang,
  type SupportedLang,
} from "@/lib/i18n/resolve-html-lang";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

const dmMono = DM_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Bedly — Direct Booking System for B&Bs & Small Hotels",
  description:
    "Direct booking system for B&Bs and small hotels. Stop paying OTA commissions. Setup in 15 minutes. Free plan available.",
  keywords: [
    "B&B booking system",
    "direct booking software",
    "hotel management software",
    "alternative to Lodgify",
    "bed and breakfast software",
    "property management system",
    "PMS for small hotels",
    "booking engine B&B",
    "direct booking tool",
    "hospitality software",
  ],
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Bedly",
  },
  openGraph: {
    title: "Bedly — Direct Booking System for B&Bs & Small Hotels",
    description:
      "Stop paying OTA commissions. Beautiful booking page, smart dashboard, AI concierge. Setup in 15 minutes.",
    url: "https://bedly.io",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
    images: [
      {
        url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&h=630&q=80&auto=format&fit=crop",
        width: 1200,
        height: 630,
        alt: "Bedly — Direct Booking System for B&Bs & Small Hotels",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bedly — Direct Booking System for B&Bs",
    description:
      "Stop paying OTA commissions. Setup in 15 minutes. Free plan available.",
    images: [
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&h=630&q=80&auto=format&fit=crop",
    ],
  },
  alternates: {
    canonical: "https://bedly.io",
    languages: {
      en: "https://bedly.io",
      de: "https://bedly.io/de",
      it: "https://bedly.io/it",
      fr: "https://bedly.io/fr",
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#e00016",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Audit M1-003 (WCAG 3.1.1): pick <html lang> per-request.
  //
  // Manager dashboard renders in the host's chosen language (it/de/fr per
  // user_metadata.locale on the Supabase session); marketing surfaces are
  // English-only. Middleware sets x-pathname on every response so this RSC
  // can read the current route without usePathname (client-only).
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-pathname") ?? "/";

  let userLanguage: SupportedLang | undefined;
  // Skip the auth lookup on non-Manager routes — saves ~60-150ms of
  // Supabase round-trip on every marketing page render. The pure resolver
  // would return "en" anyway, so the user language is irrelevant there.
  if (pathname.startsWith("/manager")) {
    try {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const metaLocale = user?.user_metadata?.locale;
      if (isSupportedLang(metaLocale)) {
        userLanguage = metaLocale;
      }
    } catch {
      // Auth failures degrade gracefully to the "en" fallback inside
      // resolveHtmlLang — never block the page render on a lang lookup.
    }
  }

  const htmlLang = resolveHtmlLang({ pathname, userLanguage });

  return (
    <html
      lang={htmlLang}
      data-theme="airbnb"
      className={`${dmSans.variable} ${dmMono.variable} h-full antialiased scroll-smooth`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <Suspense fallback={null}>
          <PostHogProvider>
            <ServiceWorkerRegistration />
            {children}
            <CookieBanner />
          </PostHogProvider>
        </Suspense>
      </body>
    </html>
  );
}
