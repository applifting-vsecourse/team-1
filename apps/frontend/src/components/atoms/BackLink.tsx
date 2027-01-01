import { Link, type LinkProps } from "@tanstack/react-router"

import { BackArrow } from "@/components/atoms/BackArrow"
import { BACK_LINK_CLASS } from "@/components/atoms/backLinkClass"
import { cn } from "@/lib/utils"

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
