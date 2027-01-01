import type { ComponentProps } from "react"

import { BackArrow } from "@/components/atoms/BackArrow"
import { BACK_LINK_CLASS } from "@/components/atoms/backLinkClass"
import { cn } from "@/lib/utils"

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
      <BackArrow />
      {children}
    </button>
  )
}
