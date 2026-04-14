import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing — Bedly",
  description: "Simple, transparent pricing for B&Bs and small hotels. Free plan available. No credit card required. Pro from €29/month, Business from €59/month.",
  openGraph: {
    title: "Pricing — Bedly",
    description: "Free forever for 1 room. Pro €29/month, Business €59/month. 20% off annual billing. No hidden fees.",
    url: "https://bedly.io/pricing",
    siteName: "Bedly",
    type: "website",
  },
  alternates: {
    canonical: "https://bedly.io/pricing",
    languages: {
      en: "https://bedly.io/pricing",
      de: "https://bedly.io/de/pricing",
      it: "https://bedly.io/it/pricing",
      fr: "https://bedly.io/fr/pricing",
    },
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
