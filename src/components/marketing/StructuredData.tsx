/**
 * Reusable JSON-LD structured data components for marketing pages.
 * Improves SEO and AI search engine discoverability.
 */

interface BreadcrumbItem {
  name: string;
  href: string;
}

/** BreadcrumbList schema — renders JSON-LD for breadcrumb navigation */
export function BreadcrumbSchema({ items }: { items: BreadcrumbItem[] }) {
  const breadcrumbs = items.map((item, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: item.name,
    item: `https://bedly.io${item.href}`,
  }));

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: breadcrumbs,
        }),
      }}
    />
  );
}

/** SoftwareApplication schema for feature pages */
export function FeatureSchema({
  name,
  description,
  featureList,
}: {
  name: string;
  description: string;
  featureList: string;
}) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: `Bedly — ${name}`,
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          url: "https://bedly.io",
          description,
          featureList,
          offers: [
            { "@type": "Offer", price: "0", priceCurrency: "EUR", name: "Free" },
            { "@type": "Offer", price: "59", priceCurrency: "EUR", name: "Pro", billingIncrement: "P1M" },
            { "@type": "Offer", price: "99", priceCurrency: "EUR", name: "Business", billingIncrement: "P1M" },
          ],
        }),
      }}
    />
  );
}

/** Service schema for service pages (website building, listing service) */
export function ServiceSchema({
  name,
  description,
  provider,
  price,
  priceCurrency = "EUR",
}: {
  name: string;
  description: string;
  provider?: string;
  price?: string;
  priceCurrency?: string;
}) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Service",
          name,
          description,
          provider: {
            "@type": "Organization",
            name: provider || "Bedly",
            url: "https://bedly.io",
          },
          ...(price && {
            offers: {
              "@type": "Offer",
              price,
              priceCurrency,
            },
          }),
        }),
      }}
    />
  );
}
