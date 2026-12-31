import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { LabelTooltip } from "@/components/ui/label-tooltip"
import { cn } from "@/lib/utils"

// Figma (Design system v2): Togena / Actions / Button · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15188-91
// Brand look A (specimen · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27535-3692):
// a button with an ink edge lifts on hover onto a hard ink shadow and settles back when pressed;
// secondary and outline settle on the warm highlight surface on hover and press; quiet only gets a wash.
// Disabled is flat grey, a pending one (`aria-busy`) keeps its colours. Heights follow DESIGN.md (default 40, lg 44),
// not Figma's 48: compact density is a separate design step.
const raised =
  "border border-border-strong lift not-aria-busy:disabled:bg-disabled not-aria-busy:disabled:text-disabled-foreground"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-control text-sm font-medium whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: `${raised} bg-primary text-primary-foreground not-disabled:not-aria-disabled:active:bg-primary-pressed`,
        destructive: `${raised} bg-action-destructive text-action-destructive-foreground not-disabled:not-aria-disabled:active:bg-action-destructive-pressed`,
        success: `${raised} bg-status-success text-white dark:text-background`,
        outline: `${raised} bg-card text-foreground not-disabled:not-aria-disabled:hover:bg-brand-warm-subtle not-disabled:not-aria-disabled:active:bg-brand-warm-subtle`,
        secondary: `${raised} bg-secondary text-secondary-foreground not-disabled:not-aria-disabled:hover:bg-brand-warm-subtle not-disabled:not-aria-disabled:active:bg-brand-warm-subtle`,
        // Quiet: no edge and no lift, the subtle surface on hover.
        ghost:
          "transition-colors not-disabled:not-aria-disabled:hover:bg-secondary not-disabled:not-aria-disabled:active:bg-accent disabled:text-disabled-foreground dark:not-disabled:not-aria-disabled:hover:bg-action-subtle",
        link: "text-primary underline-offset-4 not-disabled:not-aria-disabled:hover:underline disabled:text-disabled-foreground",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-sm px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-11 px-5 has-[>svg]:px-4",
        xl: "h-12 gap-2 pr-5 pl-6 text-base font-semibold",
        icon: "size-10",
        "icon-xs": "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        // The row action (DESIGN.md, „Buttons“): a full touch target on a phone.
        "icon-sm":
          "size-8 max-md:size-control [&_svg:not([class*='size-'])]:size-4 max-md:[&_svg:not([class*='size-'])]:size-5",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  tooltip,
  tooltipClassName,
  title,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    "data-slot"?: string
    /** Icon sizes use the accessible name by default. Override for responsive labels or custom help. */
    tooltip?: string | boolean
    tooltipClassName?: string
  }) {
  const Comp = asChild ? Slot.Root : "button"

  const hasTooltip = tooltip ?? size?.startsWith("icon")
  const label = typeof tooltip === "string" ? tooltip : hasTooltip && props["aria-label"]
  const hasOwnTooltip = Boolean(label) && props["data-slot"] !== "tooltip-trigger"
  const control = (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(
        buttonVariants({ variant, size }),
        hasOwnTooltip && "disabled:pointer-events-auto",
        className,
      )}
      title={title === label ? undefined : title}
      {...props}
    />
  )

  if (!hasOwnTooltip || !label) return control

  return (
    <LabelTooltip
      label={label}
      className={tooltipClassName}
    >
      {control}
    </LabelTooltip>
  )
}

export { Button, buttonVariants }
