import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Channel Sync — Bedly",
  description: "Sync your Bedly calendar with Booking.com, Airbnb, and Vrbo via iCal. No more overbookings, no more manual calendar updates.",
  openGraph: {
    title: "Channel Sync — Bedly",
    description: "One calendar for all your booking channels. Sync automatically with Booking.com, Airbnb, Vrbo via iCal.",
    url: "https://bedly.io/features/channel-sync",
    siteName: "Bedly",
    type: "website",
  },
  alternates: {
    canonical: "https://bedly.io/features/channel-sync",
  },
};

export default function ChannelSyncLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`html { scroll-behavior: smooth; }`}</style>
      {children}
    </>
  );
}
