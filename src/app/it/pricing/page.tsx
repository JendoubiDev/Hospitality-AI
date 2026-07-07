import { PricingContent } from "@/components/marketing/PricingContent";
import { PricingPreview } from "@/components/marketing/PricingPreview";

export default function PricingPageIT() {
  if (process.env.NEW_BILLING_ENABLED === "true") return <PricingPreview locale="it" variant="public" />;
  return <PricingContent locale="it" />;
}
