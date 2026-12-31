import { useTranslation } from "react-i18next"

import { MoneyAmount, TermPrice } from "@/components/atoms/MoneyAmount"
import { formatDateRange } from "@/lib/date"
import { cn } from "@/lib/utils"

import type { PriceRow } from "@/features/application-form/lib/selection-price"

/** One ticked term of one participant (or the participant without a term) and its price. */
export function PriceRows({
  rows,
  id,
  isCompact = false,
}: {
  rows: PriceRow[]
  id?: string
  /** The rows inside the mobile bar sit closer (Figma 27443:16726). */
  isCompact?: boolean
}) {
  const { t } = useTranslation("applicationForm")
  return (
    <ul
      id={id}
      className={cn("flex flex-col", isCompact ? "gap-2" : "gap-4")}
    >
      {rows.map((row) => (
        <li
          key={row.key}
          className="flex items-center justify-between gap-2 text-sm"
        >
          <span className="flex min-w-0 flex-col gap-1">
            <span className="font-medium">
              {row.term
                ? formatDateRange(row.term.startsOn, row.term.endsOn, { shouldShowYear: true })
                : t("price.noTerms")}
            </span>
            <span className="text-muted-foreground">{row.participant}</span>
          </span>
          {row.term ? (
            <TermPrice
              className="font-medium"
              amountCzk={row.priceCzk}
            />
          ) : (
            <MoneyAmount
              className="font-medium"
              amountCzk={row.priceCzk}
            />
          )}
        </li>
      ))}
    </ul>
  )
}
