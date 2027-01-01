import type { MouseEventHandler } from "react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { LogoSymbol } from "@/components/atoms/LogoSymbol"
import { cn } from "@/lib/utils"

// Importers outside this folder still take the symbol from here.
export { LogoSymbol } from "@/components/atoms/LogoSymbol"

/** Symbol and the lowercase name. Sits in every header, centred on the sign-in pages. */
export function Logo({
  to = ROUTES.home,
  isSmall = false,
  onClick,
}: {
  to?: string
  /** `preventDefault` stops the navigation, e.g. to sign out first. */
  onClick?: MouseEventHandler<HTMLAnchorElement>
  /** The small lockup at every width (the footer); by default it grows from `md`. */
  isSmall?: boolean
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 text-lg leading-none font-semibold tracking-tight",
        !isSmall && "md:gap-2.5 md:text-3xl",
      )}
    >
      <LogoSymbol className={cn("size-6 text-logo-symbol", !isSmall && "md:size-10")} />
      <span>togena</span>
    </Link>
  )
}
