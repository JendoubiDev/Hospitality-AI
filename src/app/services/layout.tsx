import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Website Service — Bedly | Professional Booking Pages for B&Bs",
  description:
    "We design and build your booking page. From \u20AC299. Professional photos, SEO optimization, custom branding. Ready in 5-10 days.",
  keywords: [
    "B&B website design",
    "hotel website service",
    "booking page design",
    "hospitality web design",
    "B&B branding",
    "professional booking page",
  ],
  openGraph: {
    title: "Website Service — Bedly | Professional Booking Pages for B&Bs",
    description:
      "We design and build your booking page. From \u20AC299. Professional photos, SEO optimization, custom branding. Ready in 5-10 days.",
    url: "https://bedly.io/services",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Website Service — Bedly | Professional Booking Pages for B&Bs",
    description:
      "We design and build your booking page. From \u20AC299. Professional photos, SEO optimization, custom branding.",
  },
  alternates: {
    canonical: "https://bedly.io/services",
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

export default function ServicesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
