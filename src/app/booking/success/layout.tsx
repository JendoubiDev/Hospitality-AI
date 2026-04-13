import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Booking Confirmed — Bedly",
  description: "Your booking has been confirmed. Check your email for details.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
