import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Booking Widget — Bedly | Beautiful Direct Booking Page for B&Bs",
  description:
    "A mobile-first booking widget your guests will love. No account needed, 90-second booking flow, Apple Pay & Google Pay. Share one link anywhere.",
  keywords: [
    "booking widget",
    "direct booking page",
    "B&B booking form",
    "mobile booking",
    "hotel booking engine",
    "embeddable booking widget",
    "guest booking flow",
  ],
  openGraph: {
    title: "Booking Widget — Bedly | Beautiful Direct Booking Page for B&Bs",
    description:
      "A mobile-first booking widget your guests will love. No account needed, 90-second booking flow, Apple Pay & Google Pay. Share one link anywhere.",
    url: "https://bedly.io/features/booking-widget",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Booking Widget — Bedly | Beautiful Direct Booking Page for B&Bs",
    description:
      "A mobile-first booking widget your guests will love. No account needed, 90-second booking flow, Apple Pay & Google Pay.",
  },
  alternates: {
    canonical: "https://bedly.io/features/booking-widget",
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

export default function BookingWidgetLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
