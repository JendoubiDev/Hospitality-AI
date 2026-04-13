import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Smart Dashboard — Bedly | Mobile-First B&B Management",
  description:
    "Manage your B&B from anywhere. Bookings, calendar, guests, tasks, inbox, and analytics — all in one mobile-first dashboard. Designed for small properties.",
  keywords: [
    "B&B dashboard",
    "property management dashboard",
    "hotel management app",
    "mobile PMS",
    "booking management",
    "hospitality dashboard",
    "small hotel software",
  ],
  openGraph: {
    title: "Smart Dashboard — Bedly | Mobile-First B&B Management",
    description:
      "Manage your B&B from anywhere. Bookings, calendar, guests, tasks, inbox, and analytics — all in one mobile-first dashboard. Designed for small properties.",
    url: "https://bedly.io/features/smart-dashboard",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Smart Dashboard — Bedly | Mobile-First B&B Management",
    description:
      "Manage your B&B from anywhere. Bookings, calendar, guests, tasks, inbox, and analytics — all in one mobile-first dashboard.",
  },
  alternates: {
    canonical: "https://bedly.io/features/smart-dashboard",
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

export default function SmartDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
