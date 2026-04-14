import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bedly — Sistema di prenotazione diretta per B&B e piccoli hotel",
  description: "Sistema di prenotazione diretta per B&B e piccoli hotel. Smetti di pagare commissioni alle OTA. Setup in 15 minuti. Piano gratuito disponibile.",
  openGraph: {
    title: "Bedly — Sistema di prenotazione diretta per B&B e piccoli hotel",
    description: "Smetti di pagare commissioni alle OTA. Pagina di prenotazione, dashboard intelligente, concierge AI. Setup in 15 minuti.",
    url: "https://bedly.io/it",
    siteName: "Bedly",
    type: "website",
    locale: "it_IT",
  },
  alternates: {
    canonical: "https://bedly.io/it",
    languages: {
      en: "https://bedly.io",
      de: "https://bedly.io/de",
      it: "https://bedly.io/it",
      fr: "https://bedly.io/fr",
    },
  },
};

export default function ItalianLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
