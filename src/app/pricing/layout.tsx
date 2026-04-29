import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing — Bedly",
  description: "Simple, transparent pricing for B&Bs and small hotels. Free plan available. No credit card required. Pro from €49/month (yearly), Business from €149/month (yearly).",
  openGraph: {
    title: "Pricing — Bedly",
    description: "Free forever for 1 room. Pro €49/month, Business €149/month — discounted annual rate. No hidden fees.",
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
