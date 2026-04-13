import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Concierge — Bedly | 24/7 Guest Assistant for B&Bs",
  description:
    "An AI chatbot that knows your property, answers guest questions instantly, and speaks 4 languages. Built into every guest guide. No training needed.",
  keywords: [
    "AI concierge",
    "hotel chatbot",
    "guest assistant",
    "AI for hospitality",
    "multilingual chatbot",
    "automated guest communication",
    "B&B AI",
  ],
  openGraph: {
    title: "AI Concierge — Bedly | 24/7 Guest Assistant for B&Bs",
    description:
      "An AI chatbot that knows your property, answers guest questions instantly, and speaks 4 languages. Built into every guest guide. No training needed.",
    url: "https://bedly.io/features/ai-concierge",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Concierge — Bedly | 24/7 Guest Assistant for B&Bs",
    description:
      "An AI chatbot that knows your property, answers guest questions instantly, and speaks 4 languages. No training needed.",
  },
  alternates: {
    canonical: "https://bedly.io/features/ai-concierge",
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

export default function AIConciergeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
