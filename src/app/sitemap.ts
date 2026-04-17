import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog/posts";

const BASE_URL = "https://bedly.io";
const LOCALES = ["it", "de", "fr"] as const;

const FEATURES = [
  "booking-widget",
  "smart-dashboard",
  "ai-concierge",
  "guest-crm",
  "channel-sync",
  "ai-assistant",
  "reviews",
  "migration",
  "team",
];

/** Marketing pages with their priority and change frequency */
const MARKETING_PAGES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[0]["changeFrequency"] }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/how-it-works", priority: 0.9, changeFrequency: "monthly" },
  { path: "/pricing", priority: 0.9, changeFrequency: "monthly" },
  { path: "/get-listed", priority: 0.8, changeFrequency: "monthly" },
  { path: "/partners", priority: 0.7, changeFrequency: "monthly" },
  { path: "/services", priority: 0.7, changeFrequency: "monthly" },
  { path: "/help", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/cookies", priority: 0.3, changeFrequency: "yearly" },
];

function alternates(path: string) {
  return {
    languages: {
      en: `${BASE_URL}${path}`,
      ...Object.fromEntries(LOCALES.map((l) => [l, `${BASE_URL}/${l}${path}`])),
    },
  };
}

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  // Blog posts
  const posts = getAllPosts();
  const blogEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${BASE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // Marketing pages (EN + locales) with hreflang alternates
  const marketingEntries: MetadataRoute.Sitemap = MARKETING_PAGES.flatMap((page) => {
    const enEntry: MetadataRoute.Sitemap[0] = {
      url: `${BASE_URL}${page.path || "/"}`,
      lastModified: now,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
      alternates: alternates(page.path || "/"),
    };

    const localeEntries: MetadataRoute.Sitemap = LOCALES.map((locale) => ({
      url: `${BASE_URL}/${locale}${page.path}`,
      lastModified: now,
      changeFrequency: page.changeFrequency,
      priority: Math.max(page.priority - 0.1, 0.3),
      alternates: alternates(page.path || "/"),
    }));

    return [enEntry, ...localeEntries];
  });

  // Feature pages (EN + locales) with hreflang alternates
  const featureEntries: MetadataRoute.Sitemap = FEATURES.flatMap((feature) => {
    const path = `/features/${feature}`;
    const enEntry: MetadataRoute.Sitemap[0] = {
      url: `${BASE_URL}${path}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
      alternates: alternates(path),
    };

    const localeEntries: MetadataRoute.Sitemap = LOCALES.map((locale) => ({
      url: `${BASE_URL}/${locale}${path}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
      alternates: alternates(path),
    }));

    return [enEntry, ...localeEntries];
  });

  // Blog index
  const blogIndex: MetadataRoute.Sitemap = [{
    url: `${BASE_URL}/blog`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }];

  return [
    ...marketingEntries,
    ...featureEntries,
    ...blogIndex,
    ...blogEntries,
  ];
}
