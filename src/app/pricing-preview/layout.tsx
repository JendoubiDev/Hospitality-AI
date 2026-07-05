import type { Metadata } from "next";

// Internal preview of the new base + per-unit revenue model. NOT indexed —
// live billing still charges the old flat €49/€149, so this must not surface
// publicly until the Stripe quantity subscription honours the new model.
export const metadata: Metadata = {
  title: "Pricing preview — Bedly",
  robots: { index: false, follow: false },
};

export default function PricingPreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
