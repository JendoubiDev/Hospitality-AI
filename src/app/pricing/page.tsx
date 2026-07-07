import { PricingContent } from "@/components/marketing/PricingContent";
import { PricingPreview } from "@/components/marketing/PricingPreview";

export default function PricingPage() {
  if (process.env.NEW_BILLING_ENABLED === "true") return <PricingPreview locale="en" variant="public" />;
  return <PricingContent locale="en" />;
}
