import { PricingContent } from "@/components/marketing/PricingContent";
import { PricingPreview } from "@/components/marketing/PricingPreview";

export default function PricingPageFR() {
  if (process.env.NEW_BILLING_ENABLED === "true") return <PricingPreview locale="fr" variant="public" />;
  return <PricingContent locale="fr" />;
}
