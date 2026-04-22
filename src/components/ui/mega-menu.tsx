import * as React from "react"
import { cn } from "../../lib/utils"

/**
 * Mega-menu dropdown for navigation with icon, title, and description per item.
 * Renders as a 2-column grid. Designed for marketing navbars.
 *
 * @example
 * <MegaMenu
 *   items={[
 *     { icon: <Sparkles size={20} />, title: "AI Assistant", desc: "Manage by asking", href: "/features/ai-assistant" },
 *   ]}
 * />
 */

interface MegaMenuItem {
  icon: React.ReactNode
  title: string
  desc: string
  href: string
}

interface MegaMenuProps {
  items: MegaMenuItem[]
  columns?: 2 | 3 | 4
  className?: string
  onItemClick?: () => void
  /** Render function for links — defaults to <a> tags. Pass Next.js Link for client routing. */
  renderLink?: (props: { href: string; className: string; onClick?: () => void; children: React.ReactNode }) => React.ReactNode
}

export function MegaMenu({
  items,
  columns = 2,
  className,
  onItemClick,
  renderLink,
}: MegaMenuProps) {
  const LinkComponent = renderLink || (({ href, className: cls, onClick, children }) => (
    <a href={href} className={cls} onClick={onClick}>{children}</a>
  ))

  return (
    <div
      className={cn(
        "bg-card border border-border rounded-2xl shadow-xl p-6",
        columns === 2 && "w-[680px]",
        columns === 3 && "w-[820px]",
        columns === 4 && "w-[960px]",
        className
      )}
    >
      <div
        className={cn(
          "grid gap-1",
          columns === 2 && "grid-cols-2",
          columns === 3 && "grid-cols-3",
          columns === 4 && "grid-cols-4"
        )}
      >
        {items.map((item) => (
          <React.Fragment key={item.href}>
            {LinkComponent({
              href: item.href,
              className: "flex items-start gap-3 rounded-xl p-3 hover:bg-muted/50 transition-colors group",
              onClick: onItemClick,
              children: (
                <>
                  <div className="h-10 w-10 rounded-lg bg-muted/50 group-hover:bg-primary/10 flex items-center justify-center shrink-0 text-muted-foreground group-hover:text-primary transition-colors">
                    {item.icon}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-foreground">{item.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{item.desc}</div>
                  </div>
                </>
              ),
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  )
}

export type { MegaMenuProps, MegaMenuItem }
