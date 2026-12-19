import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"
import { BreakEvenHeadline } from "@/features/economics/components/BreakEvenHeadline"
import { costsAt, isOverCapacity } from "@/features/economics/lib/break-even"

/** What the organizer takes away from the card: whether the event works out, then the count. */
export function BreakEvenStatus({
  overview,
  price,
  count,
}: {
  overview: CostOverview
  price: number
  count: number | null
}) {
  const { t } = useTranslation("economics")
  const { participantCount, result, estimate } = overview

  if (count === null) {
    return (
      <div className="flex flex-col gap-1">
        <BreakEvenHeadline isCritical>{t("breakEven.never")}</BreakEvenHeadline>
        <p className="text-sm">{t("breakEven.price", { price: formatCzk(price) })}</p>
      </div>
    )
  }

  if (isOverCapacity(count, estimate.capacity)) {
    return (
      <div className="flex flex-col gap-1">
        <BreakEvenHeadline isCritical>{t("breakEven.overCapacity")}</BreakEvenHeadline>
        <p className="text-sm">
          {t("breakEven.neededOfCapacity", { total: count, capacity: estimate.capacity })}
        </p>
      </div>
    )
  }

  const reserve = participantCount - count
  // A reserve is only a reserve while the costs are covered at the current count.
  const isCovered =
    participantCount * price + result.otherIncome >= costsAt(overview, participantCount)

  // Before applications, or with no honest reserve to show, the count itself is the message.
  if (participantCount === 0 || (reserve >= 0 && !isCovered)) {
    return (
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-2xl font-semibold tracking-[-0.015em] tabular-nums">{count}</span>
        <span className="text-sm text-muted-foreground">{t("breakEven.neededLabel")}</span>
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-1">
      <BreakEvenHeadline isCritical={reserve < 0}>
        {reserve < 0
          ? t("breakEven.shortfall", { total: -reserve })
          : t("breakEven.reserve", { total: reserve })}
      </BreakEvenHeadline>
      <p className="text-sm">{t("breakEven.needed", { total: count })}</p>
    </div>
  )
}
