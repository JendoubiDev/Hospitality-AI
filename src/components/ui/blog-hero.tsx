import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Blog article hero section.
 *
 * Full-width layout with category badge, title, excerpt, author/date metadata,
 * and hero image. Used at the top of individual blog posts.
 *
 * @example
 * <BlogHero
 *   title="How to set up your first booking page"
 *   excerpt="A step-by-step guide to getting your B&B online."
 *   image="/blog/hero.jpg"
 *   category="Guides"
 *   date="2026-04-15"
 *   readTime="5 min read"
 *   author={{ name: "Giuseppe", avatar: "/avatar.jpg" }}
 * />
 */

interface BlogHeroProps {
  title: string
  excerpt?: string
  image: string
  category: string
  date: string
  readTime?: string
  author: { name: string; avatar?: string }
  className?: string
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function BlogHero({
  title,
  excerpt,
  image,
  category,
  date,
  readTime,
  author,
  className,
}: BlogHeroProps) {
  return (
    <header className={cn("mx-auto max-w-4xl px-6 pt-20 pb-8 lg:pt-28", className)}>
      {/* Category */}
      <span className="inline-block text-sm font-semibold text-primary uppercase tracking-wider mb-4">
        {category}
      </span>

      {/* Title */}
      <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-foreground tracking-tight leading-[1.1]">
        {title}
      </h1>

      {/* Excerpt */}
      {excerpt && (
        <p className="mt-4 text-lg text-muted-foreground leading-relaxed max-w-2xl">
          {excerpt}
        </p>
      )}

      {/* Author + date */}
      <div className="flex items-center gap-3 mt-6">
        {author.avatar && (
          <img src={author.avatar} alt={author.name} className="w-10 h-10 rounded-full object-cover" />
        )}
        <div className="text-sm">
          <span className="font-semibold text-foreground">{author.name}</span>
          <div className="text-muted-foreground">
            <time dateTime={date}>{formatDate(date)}</time>
            {readTime && <span> &middot; {readTime}</span>}
          </div>
        </div>
      </div>

      {/* Hero image */}
      <div className="mt-8 rounded-2xl overflow-hidden">
        <img
          src={image}
          alt={title}
          className="w-full h-[280px] md:h-[400px] lg:h-[480px] object-cover"
        />
      </div>
    </header>
  )
}

export { BlogHero }
export type { BlogHeroProps }
