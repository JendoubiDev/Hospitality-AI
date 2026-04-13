import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Partner Program — Bedly | Earn 20% Recurring Commission",
  description:
    "Recommend Bedly to B&B owners and earn 20% recurring commission for 12 months. Perfect for web agencies, consultants, and hospitality professionals.",
  keywords: [
    "B&B affiliate program",
    "hospitality partner program",
    "hotel software referral",
    "PMS partner",
    "booking system affiliate",
    "recurring commission",
  ],
  openGraph: {
    title: "Partner Program — Bedly | Earn 20% Recurring Commission",
    description:
      "Recommend Bedly to B&B owners and earn 20% recurring commission for 12 months. Perfect for web agencies, consultants, and hospitality professionals.",
    url: "https://bedly.io/partners",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Partner Program — Bedly | Earn 20% Recurring Commission",
    description:
      "Recommend Bedly to B&B owners and earn 20% recurring commission for 12 months.",
  },
  alternates: {
    canonical: "https://bedly.io/partners",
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

export default function PartnersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
