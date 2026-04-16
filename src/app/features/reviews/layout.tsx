import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reviews & Reputation — Bedly | More 5-Star Reviews Automatically",
  description:
    "Automatically request reviews after checkout, redirect happy guests to Google, and respond to every review with AI. Grow your online reputation while you sleep.",
  keywords: [
    "guest reviews automation",
    "Google reviews B&B",
    "review management hotel",
    "AI review response",
    "reputation management hospitality",
    "automatic review requests",
  ],
  openGraph: {
    title: "Reviews & Reputation — Bedly | More 5-Star Reviews Automatically",
    description:
      "Automatically request reviews after checkout, redirect happy guests to Google, and respond to every review with AI.",
    url: "https://bedly.io/features/reviews",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Reviews & Reputation — Bedly | More 5-Star Reviews Automatically",
    description:
      "Automatic review requests, Google redirect for happy guests, AI-powered responses. Grow your reputation effortlessly.",
  },
  alternates: {
    canonical: "https://bedly.io/features/reviews",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 },
  },
};

export default function ReviewsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
