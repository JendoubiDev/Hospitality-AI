import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign Up — Bedly",
  description: "Create your free Bedly account and set up your booking page in 15 minutes.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
