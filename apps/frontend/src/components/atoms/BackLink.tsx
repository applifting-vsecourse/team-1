import { Link, type LinkProps } from "@tanstack/react-router"

import { BackArrow } from "@/components/atoms/BackArrow"
import { BACK_LINK_CLASS } from "@/components/atoms/backLinkClass"
import { cn } from "@/lib/utils"

// Importers outside this folder still take the button from here.
export { BackButton } from "@/components/atoms/BackButton"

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
      <BackArrow />
      {children}
    </Link>
  )
}
