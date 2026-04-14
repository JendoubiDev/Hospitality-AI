import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bedly — Système de réservation directe pour B&B et petits hôtels",
  description: "Système de réservation directe pour B&B et petits hôtels. Arrêtez de payer les commissions OTA. Mise en place en 15 minutes. Plan gratuit disponible.",
  openGraph: {
    title: "Bedly — Système de réservation directe pour B&B et petits hôtels",
    description: "Arrêtez de payer les commissions OTA. Page de réservation, tableau de bord intelligent, concierge IA. En ligne en 15 minutes.",
    url: "https://bedly.io/fr",
    siteName: "Bedly",
    type: "website",
    locale: "fr_FR",
  },
  alternates: {
    canonical: "https://bedly.io/fr",
    languages: {
      en: "https://bedly.io",
      de: "https://bedly.io/de",
      it: "https://bedly.io/it",
      fr: "https://bedly.io/fr",
    },
  },
};

export default function FrenchLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
