import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bedly — Direktbuchungssystem für Pensionen und kleine Hotels",
  description: "Direktbuchungssystem für Pensionen und kleine Hotels. Hören Sie auf, OTA-Provisionen zu zahlen. Einrichtung in 15 Minuten. Kostenloser Plan verfügbar.",
  openGraph: {
    title: "Bedly — Direktbuchungssystem für Pensionen und kleine Hotels",
    description: "Hören Sie auf, OTA-Provisionen zu zahlen. Buchungsseite, smartes Dashboard, KI-Concierge. In 15 Minuten online.",
    url: "https://bedly.io/de",
    siteName: "Bedly",
    type: "website",
    locale: "de_CH",
  },
  alternates: {
    canonical: "https://bedly.io/de",
    languages: {
      en: "https://bedly.io",
      de: "https://bedly.io/de",
      it: "https://bedly.io/it",
      fr: "https://bedly.io/fr",
    },
  },
};

export default function GermanLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
