import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Card } from "@/components/ui/card"

import { PriceRows } from "@/features/application-form/components/PriceRows"
import type { PriceRow } from "@/features/application-form/lib/selection-price"

export type PriceSummaryProps = {
  rows: PriceRow[]
  totalCzk: number
  /** The review step shows only the total next to the submit button. */
  isReview: boolean
  /** A failed submission, above the action. */
  alert?: ReactNode
  /** The one primary action of the step. */
  action: ReactNode
}

/**
 * The price next to the form from `lg`: every ticked term per participant, the total and the
 * step's action. Updates with every tick. A white card with the ink edge and the 4 px orange
 * „Pruh úkolu“ on top (system B: this is what the applicant owes); never a peach surface.
 */
// Figma (Design system v2): Souhrn přihlášky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=18923-3386
// (no term 18923-3187, review 18923-4573, submitting 18923-4733)
// Figma (Design system v2): Togena / Brand / Pruh úkolu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27719-4279
export function PriceSummary({ rows, totalCzk, isReview, alert, action }: PriceSummaryProps) {
  const { t } = useTranslation("applicationForm")

  return (
    <Card
      role="region"
      aria-label={t("price.heading")}
      // The strip covers the top edge as in Figma: the 1 px top border turns orange and a 3 px strip
      // inside it (clipped to the rounded card) makes the 4 px; the content moves down by 4 px (kit rule).
      className="relative gap-4 overflow-hidden border-t-brand-warm p-4 pt-5"
    >
      <span
        aria-hidden="true"
        data-slot="task-strip"
        className="absolute inset-x-0 top-0 h-0.75 bg-brand-warm"
      />
      {isReview ? null : (
        <>
          <h2 className="text-2xl font-bold">{t("price.heading")}</h2>
          <PriceRows rows={rows} />
        </>
      )}
      <p
        aria-live="polite"
        className="flex items-center justify-between gap-2"
      >
        <span className="text-sm font-bold">{t("price.total")}</span>
        <MoneyAmount
          className="text-2xl font-bold"
          amountCzk={totalCzk}
        />
      </p>
      {alert}
      {action}
    </Card>
  )
}
