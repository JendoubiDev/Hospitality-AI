import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Booking Cancelled — Bedly",
  description: "Your booking was cancelled. No charges were made.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
