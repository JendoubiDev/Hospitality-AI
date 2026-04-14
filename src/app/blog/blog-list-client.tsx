"use client";

import { useState } from "react";
import { BlogCard } from "@/components/ui/blog-card";
import { cn } from "@/lib/utils";

interface Post {
  slug: string;
  title: string;
  excerpt: string;
  image: string;
  category: string;
  date: string;
  author: { name: string; avatar?: string };
}

export function BlogListClient({ posts, categories }: { posts: Post[]; categories: string[] }) {
  const [activeCategory, setActiveCategory] = useState("all");

  const filtered = activeCategory === "all"
    ? posts
    : posts.filter((p) => p.category.toLowerCase() === activeCategory.toLowerCase());

  return (
    <>
      {/* Category filter */}
      {categories.length > 1 && (
        <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            className={cn(
              "px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap",
              activeCategory === "all"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground bg-muted/50"
            )}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={cn(
                "px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap",
                activeCategory === cat
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground bg-muted/50"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Post grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((post) => (
          <BlogCard
            key={post.slug}
            title={post.title}
            excerpt={post.excerpt}
            image={post.image}
            category={post.category}
            date={post.date}
            author={post.author}
            href={`/blog/${post.slug}`}
          />
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="text-center text-muted-foreground py-12">No articles in this category yet.</p>
      )}
    </>
  );
}
