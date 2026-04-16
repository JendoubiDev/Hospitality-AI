import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Manager Assistant — Bedly | Manage Your B&B by Asking",
  description:
    "The first AI-powered assistant for hospitality. Ask about bookings, guests, stats, tasks, and reviews — get real answers from your live data. Multilingual, zero setup.",
  keywords: [
    "AI property manager",
    "B&B AI assistant",
    "hotel management AI",
    "conversational PMS",
    "AI hospitality chatbot",
    "property management assistant",
  ],
  openGraph: {
    title: "AI Manager Assistant — Bedly | Manage Your B&B by Asking",
    description:
      "The first AI-powered assistant for hospitality. Ask about bookings, guests, stats, tasks, and reviews — get real answers from your live data.",
    url: "https://bedly.io/features/ai-assistant",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Manager Assistant — Bedly | Manage Your B&B by Asking",
    description:
      "The first AI-powered assistant for hospitality. Ask about bookings, guests, stats, and reviews — get real answers instantly.",
  },
  alternates: {
    canonical: "https://bedly.io/features/ai-assistant",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 },
  },
};

export default function AIAssistantLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
