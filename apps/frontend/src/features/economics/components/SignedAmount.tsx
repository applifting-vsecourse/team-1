import { ArrowDown } from "lucide-react"

import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import { amountClass } from "@/features/economics/components/Metric"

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
