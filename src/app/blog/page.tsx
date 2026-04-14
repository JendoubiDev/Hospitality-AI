import type { Metadata } from "next";
import { getAllPosts, getCategories } from "@/lib/blog/posts";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { BlogCard } from "@/components/ui/blog-card";
import { Separator } from "@/components/ui/separator";
import { BlogListClient } from "./blog-list-client";

export const metadata: Metadata = {
  title: "Blog — Bedly",
  description: "Tips, guides, and insights for B&B owners. Learn how to grow your direct bookings, manage your property, and delight your guests.",
  alternates: {
    canonical: "https://bedly.io/blog",
  },
  openGraph: {
    title: "Blog — Bedly",
    description: "Tips, guides, and insights for B&B owners. Learn how to grow your direct bookings, manage your property, and delight your guests.",
    url: "https://bedly.io/blog",
    type: "website",
  },
};

export default function BlogPage() {
  const posts = getAllPosts();
  const categories = getCategories();
  const featured = posts[0];
  const rest = posts.slice(1);

  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />

      {/* Header */}
      <section className="mx-auto max-w-6xl px-6 pt-20 pb-12 lg:pt-28">
        <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground tracking-tight">
          Blog
        </h1>
        <p className="mt-4 text-lg text-muted-foreground max-w-lg">
          Tips, guides, and insights for B&B owners. Learn how to grow direct bookings and delight your guests.
        </p>
      </section>

      {posts.length === 0 ? (
        <section className="mx-auto max-w-6xl px-6 py-20 text-center">
          <p className="text-muted-foreground">No articles yet. Check back soon!</p>
        </section>
      ) : (
        <section className="mx-auto max-w-6xl px-6 pb-20">
          {/* Featured post */}
          {featured && (
            <div className="mb-12">
              <BlogCard
                title={featured.title}
                excerpt={featured.excerpt}
                image={featured.image}
                category={featured.category}
                date={featured.date}
                author={featured.author}
                href={`/blog/${featured.slug}`}
                featured
              />
            </div>
          )}

          <Separator className="mb-10" />

          {/* Category filter + grid */}
          <BlogListClient posts={rest} categories={categories} />
        </section>
      )}

      <MarketingFooter />
    </div>
  );
}
