import { PricingContent } from "@/components/marketing/PricingContent";
import { PricingPreview } from "@/components/marketing/PricingPreview";

export default function PricingPageDE() {
  if (process.env.NEW_BILLING_ENABLED === "true") return <PricingPreview locale="de" variant="public" />;
  return <PricingContent locale="de" />;
}
