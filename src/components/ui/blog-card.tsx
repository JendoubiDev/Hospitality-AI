import * as React from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * Blog article card for listing pages.
 *
 * Displays featured image, category badge, title, excerpt, date, and author.
 * Links to the full article. Responsive — stacks vertically on mobile.
 *
 * @example
 * <BlogCard
 *   title="How to set up your first booking page"
 *   excerpt="Stop paying OTA commissions. Set up in 15 minutes."
 *   image="/blog/hero.jpg"
 *   category="Guides"
 *   date="2026-04-15"
 *   author={{ name: "Giuseppe", avatar: "/avatar.jpg" }}
 *   href="/blog/setup-guide"
 * />
 */

interface BlogCardProps {
  title: string
  excerpt: string
  image: string
  category: string
  date: string
  author: { name: string; avatar?: string }
  href: string
  featured?: boolean
  className?: string
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function BlogCard({
  title,
  excerpt,
  image,
  category,
  date,
  author,
  href,
  featured = false,
  className,
}: BlogCardProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group block rounded-2xl border border-border bg-card overflow-hidden transition-all hover:shadow-lg",
        featured && "md:grid md:grid-cols-2",
        className
      )}
    >
      {/* Image */}
      <div className={cn("overflow-hidden", featured ? "h-[240px] md:h-full" : "h-[200px]")}>
        <img
          src={image}
          alt={title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      {/* Content */}
      <div className="p-5 lg:p-6 flex flex-col gap-3">
        {/* Category badge */}
        <span className="text-xs font-semibold text-primary uppercase tracking-wider">
          {category}
        </span>

        {/* Title */}
        <h3 className={cn(
          "font-bold text-foreground leading-tight group-hover:text-primary transition-colors",
          featured ? "text-xl lg:text-2xl" : "text-lg"
        )}>
          {title}
        </h3>

        {/* Excerpt */}
        <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">
          {excerpt}
        </p>

        {/* Meta */}
        <div className="flex items-center gap-3 mt-auto pt-2">
          {author.avatar && (
            <img src={author.avatar} alt={author.name} className="w-7 h-7 rounded-full object-cover" />
          )}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{author.name}</span>
            <span>&middot;</span>
            <time dateTime={date}>{formatDate(date)}</time>
          </div>
        </div>
      </div>
    </Link>
  )
}

export { BlogCard }
export type { BlogCardProps }
