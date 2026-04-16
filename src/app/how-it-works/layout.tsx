import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How It Works — Bedly | From Signup to First Booking in 15 Minutes",
  description:
    "Set up your B&B on Bedly in 15 minutes. AI generates your listing, you share one booking link, guests book in 90 seconds. No tech skills needed.",
  keywords: [
    "how Bedly works",
    "B&B setup guide",
    "direct booking setup",
    "PMS onboarding",
    "hotel booking system tutorial",
    "15 minute setup",
  ],
  openGraph: {
    title: "How It Works — Bedly | From Signup to First Booking in 15 Minutes",
    description:
      "Set up your B&B on Bedly in 15 minutes. AI generates your listing, you share one booking link, guests book in 90 seconds.",
    url: "https://bedly.io/how-it-works",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "How It Works — Bedly | Setup in 15 Minutes",
    description:
      "AI generates your listing, guests book in 90 seconds, you manage from one dashboard. No tech skills needed.",
  },
  alternates: {
    canonical: "https://bedly.io/how-it-works",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 },
  },
};

export default function HowItWorksLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
