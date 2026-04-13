import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Guest CRM — Bedly",
  description: "Know your guests before they arrive. Automatic guest profiles, returning guest detection, stay history, notes, and CSV export. Free plan available.",
  openGraph: {
    title: "Guest CRM — Bedly",
    description: "Automatic guest profiles, returning guest detection, stay history, and notes. Built into every Bedly plan.",
    url: "https://bedly.io/features/guest-crm",
    siteName: "Bedly",
    type: "website",
  },
  alternates: {
    canonical: "https://bedly.io/features/guest-crm",
  },
};

export default function GuestCrmLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`html { scroll-behavior: smooth; }`}</style>
      {children}
    </>
  );
}
