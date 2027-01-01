import type { MoneyAmountProps } from "@/components/atoms/MoneyAmount"
import { formatTermPrice } from "@/lib/money"
import { cn } from "@/lib/utils"

/** The price of a term on one line: `Zdarma` for 0, otherwise like `MoneyAmount`. */
export function TermPrice({ amountCzk, className }: MoneyAmountProps) {
  return (
    <span className={cn("whitespace-nowrap tabular-nums", className)}>
      {formatTermPrice(amountCzk)}
    </span>
  )
}
