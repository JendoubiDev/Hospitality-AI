import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Coming Soon — Bedly",
  description: "Bedly is launching soon. Join the waitlist to be the first to know.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
