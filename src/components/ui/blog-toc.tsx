import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Blog table of contents sidebar.
 *
 * Sticky sidebar with anchor links to article sections.
 * Highlights the currently visible section.
 *
 * @example
 * <BlogToc
 *   items={[
 *     { id: "getting-started", title: "Getting started" },
 *     { id: "setup", title: "Setup your property" },
 *   ]}
 *   activeId="setup"
 * />
 */

interface TocItem {
  id: string
  title: string
  level?: number
}

interface BlogTocProps {
  items: TocItem[]
  activeId?: string
  className?: string
}

function BlogToc({ items, activeId, className }: BlogTocProps) {
  if (items.length === 0) return null

  return (
    <nav
      className={cn("hidden lg:block", className)}
      aria-label="Table of contents"
    >
      <div className="sticky top-28">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">
          On this page
        </p>
        <ul className="space-y-2 border-l border-border pl-4">
          {items.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className={cn(
                  "block text-sm transition-colors py-0.5",
                  item.level && item.level > 2 && "pl-3",
                  activeId === item.id
                    ? "text-primary font-medium border-l-2 border-primary -ml-[17px] pl-[15px]"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}

export { BlogToc }
export type { BlogTocProps, TocItem }
