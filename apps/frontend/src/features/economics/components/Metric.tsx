import type { ReactNode } from "react"
import { ArrowDown, type LucideIcon } from "lucide-react"

import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

export const amountClass = "text-2xl/8 font-bold tabular-nums [overflow-wrap:anywhere]"

/** One cell of a metrics card: icon tile, label and what is below it. */
export function Metric({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 items-start gap-5 px-4 pt-5 pb-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
        <Icon
          aria-hidden
          className="size-5"
        />
      </span>
      <div className="flex min-w-0 flex-col gap-1 pt-3">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="flex min-w-0 flex-col gap-1">{children}</dd>
      </div>
    </div>
  )
}

/** A gain or a loss: signed, coloured, a loss with an arrow. */
export function SignedAmount({
  value,
  arrowClassName,
}: {
  value: number
  arrowClassName?: string
}) {
  return (
    <span
      className={cn(
        amountClass,
        "flex items-center gap-1",
        value < 0 && "text-status-critical",
        value > 0 && "text-status-success",
      )}
    >
      {value < 0 ? (
        <ArrowDown
          aria-hidden
          className={cn("size-5 shrink-0", arrowClassName)}
        />
      ) : null}
      <span>
        {value > 0 && "+"}
        {formatCzk(value).replace(/^-/, "−")}
      </span>
    </span>
  )
}
