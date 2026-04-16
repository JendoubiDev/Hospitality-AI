import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Easy Migration — Bedly | Switch From Any Booking System in Minutes",
  description:
    "Import guests, bookings, and rooms from any PMS or spreadsheet via CSV. Smart column matching in 4 languages, preview before importing, zero downtime.",
  keywords: [
    "PMS migration",
    "booking system migration",
    "CSV import hotel",
    "switch PMS",
    "import guest data",
    "migrate from Lodgify",
    "hotel data migration",
  ],
  openGraph: {
    title: "Easy Migration — Bedly | Switch From Any Booking System in Minutes",
    description:
      "Import guests, bookings, and rooms from any PMS or spreadsheet via CSV. Smart column matching, preview before importing, zero downtime.",
    url: "https://bedly.io/features/migration",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Easy Migration — Bedly | Switch Booking Systems in Minutes",
    description:
      "Import your guests, bookings, and rooms via CSV. Auto column detection in 4 languages. Zero downtime migration.",
  },
  alternates: {
    canonical: "https://bedly.io/features/migration",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 },
  },
};

export default function MigrationLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
