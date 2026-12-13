import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

// Figma (Design system v2): Togena / Badge · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15189-163
// Brand look A (specimen, Stavový štítek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27536-3780):
// status, not an action, so no ink edge (DESIGN.md: ink edge = you can act on it): a pill on the tone's surface
// with ink text, the icon in the tone's colour. Only the subtle tones (#f5f9fa, the same as the surfaces) keep a
// grey hairline so the pill stays visible. The 1 px transparent edge keeps every badge the same size. Never lifts.
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent font-medium whitespace-nowrap text-foreground transition-[color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      size: {
        default: "px-2 py-1 text-sm",
        sm: "min-h-5 px-1.5 py-0.5 text-xs",
      },
      variant: {
        default: "bg-accent [a&]:hover:bg-accent/80",
        accent: "border-0 bg-badge-accent",
        secondary: "border-border bg-secondary [a&]:hover:bg-secondary/90",
        neutral: "border-border bg-muted [&>svg]:text-muted-foreground",
        positive: "bg-status-success-bg [&>svg]:text-status-success",
        danger: "bg-status-error-bg [&>svg]:text-field-error",
        // A confirmed / done state is Tone=Positive.
        success: "bg-status-success-bg [&>svg]:text-status-success",
        warning: "bg-status-warning-bg [&>svg]:text-status-warning",
        // Critical states that need action now (unpaid, overdue): a full red fill, not a tint.
        critical:
          "bg-status-critical text-status-critical-foreground [&>svg]:text-status-critical-foreground",
        // Partly done and still owed (partly paid): a full amber fill with ink text.
        attention:
          "bg-status-attention text-status-attention-foreground [&>svg]:text-status-attention-foreground",
        info: "bg-status-info-bg [&>svg]:text-status-info",
        waitlist: "bg-status-waitlist-bg [&>svg]:text-status-waitlist",
        // A cancelled / closed state: the disabled surface, ink text.
        inactive: "bg-disabled [&>svg]:text-disabled-foreground",
      },
    },
    defaultVariants: {
      size: "default",
      variant: "default",
    },
  },
)

function Badge({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      data-size={size}
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
