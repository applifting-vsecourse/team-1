import type { ComponentProps } from "react"
import { Link, type LinkProps } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * The way back to the parent page: a quiet text link „← Zpět na …“ above the heading, the same as
 * „← Všechny akce“ in the event header (GOV.UK back link, Material „up“). One per screen — a sub-page
 * with its own back link hides the event header's (`data-slot="back-link"`, see the event layout).
 * Not for a dialog footer: there „Zpět“ / „Ponechat“ is an outline button next to the primary one.
 */
// Figma (Design system v2): Odkaz zpět · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27907-215430
export const BACK_LINK_CLASS =
  "-my-3 inline-flex min-h-control items-center gap-1.5 self-start rounded-control text-sm text-muted-foreground transition-colors duration-(--duration-fast) ease-(--ease-standard) hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50"

function Arrow() {
  return (
    <ArrowLeft
      aria-hidden
      className="size-4 shrink-0"
    />
  )
}

export function BackLink({
  children,
  className,
  ...props
}: Omit<LinkProps, "children"> & { children: string; className?: string }) {
  return (
    <Link
      data-slot="back-link"
      className={cn(BACK_LINK_CLASS, className)}
      {...props}
    >
      <Arrow />
      {children}
    </Link>
  )
}

/** The same link look for a step back inside a page or a panel (not a dialog footer). */
export function BackButton({
  children,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children"> & { children: string }) {
  return (
    <button
      type="button"
      data-slot="back-link"
      className={cn(BACK_LINK_CLASS, className)}
      {...props}
    >
      <Arrow />
      {children}
    </button>
  )
}
