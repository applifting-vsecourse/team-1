import type { LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type AnchorLink = { id: string; label: string; icon: LucideIcon }

/**
 * „Na této stránce“: the sections of a long page as outline buttons with an icon, in one row (it scrolls
 * sideways on a phone and never wraps, like a view segment). Each is a 44 px target.
 */
export function AnchorNav({
  title,
  links,
  shouldStackOnMobile = false,
}: {
  title: string
  links: AnchorLink[]
  shouldStackOnMobile?: boolean
}) {
  return (
    <nav
      aria-label={title}
      className="flex flex-col gap-2"
    >
      <span className="text-sm font-semibold text-muted-foreground">{title}</span>
      <div
        className={cn(
          "flex gap-2 sm:flex-wrap",
          shouldStackOnMobile
            ? "flex-col sm:flex-row"
            : "-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0",
        )}
      >
        {links.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            asChild
            variant="outline"
            size="lg"
            className={shouldStackOnMobile ? "max-sm:justify-start" : undefined}
          >
            <a href={`#${id}`}>
              <Icon aria-hidden />
              {label}
            </a>
          </Button>
        ))}
      </div>
    </nav>
  )
}
