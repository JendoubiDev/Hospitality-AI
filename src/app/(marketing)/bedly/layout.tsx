import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bedly — Direct Booking System for B&Bs & Small Hotels",
  description:
    "Direct booking system for B&Bs and small hotels. Stop paying OTA commissions. Setup in 15 minutes. Free plan available.",
  keywords: [
    "B&B booking system",
    "direct booking software",
    "hotel management software",
    "alternative to Lodgify",
    "bed and breakfast software",
    "property management system",
    "PMS for small hotels",
    "booking engine B&B",
    "direct booking tool",
    "hospitality software",
    "B&B management app",
    "small hotel booking engine",
    "Airbnb alternative for hosts",
    "commission-free booking",
  ],
  openGraph: {
    title: "Bedly — Direct Booking System for B&Bs & Small Hotels",
    description:
      "Stop paying OTA commissions. Beautiful booking page, smart dashboard, AI concierge. Setup in 15 minutes.",
    url: "https://bedly.io",
    siteName: "Bedly",
    type: "website",
    locale: "en_US",
    alternateLocale: ["de_CH", "it_IT", "fr_FR"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bedly — Direct Booking System for B&Bs",
    description:
      "Stop paying OTA commissions. Setup in 15 minutes. Free plan available.",
  },
  alternates: {
    canonical: "https://bedly.io",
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

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <style>{`html { scroll-behavior: smooth; }`}</style>
      {children}
    </>
  );
}
