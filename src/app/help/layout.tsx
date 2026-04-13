import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Help Center — Bedly | Guides & FAQ",
  description:
    "Everything you need to know about Bedly. Getting started, booking management, guest communication, payments, and account settings.",
  keywords: [
    "Bedly help",
    "B&B software guide",
    "booking system FAQ",
    "hotel management help",
    "PMS documentation",
  ],
  openGraph: {
    title: "Help Center — Bedly | Guides & FAQ",
    description:
      "Everything you need to know about Bedly. Getting started, booking management, guest communication, payments, and account settings.",
    url: "https://bedly.io/help",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Help Center — Bedly | Guides & FAQ",
    description:
      "Everything you need to know about Bedly. Getting started, booking management, guest communication, payments, and account settings.",
  },
  alternates: {
    canonical: "https://bedly.io/help",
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

export default function HelpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
