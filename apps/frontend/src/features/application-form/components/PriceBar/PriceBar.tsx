import { useId, useRef, useState } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Button } from "@/components/ui/button"

import { usePublishedHeight } from "@/features/application-form/components/PriceBar/hooks/usePublishedHeight"
import { PriceRows } from "@/features/application-form/components/PriceRows"
import type { PriceSummaryProps } from "@/features/application-form/components/PriceSummary"

/**
 * Below `lg` the price is a bar fixed to the bottom of the screen: the total opens the rows
 * upwards, the step's action sits next to it (Stripe Checkout, Airbnb).
 */
// Figma (Design system v2): Lišta ceny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27443-16659
// (expanded 27443-16726, review 27444-16691, submitting 27444-16724)
export function PriceBar({ rows, totalCzk, alert, action }: Omit<PriceSummaryProps, "isReview">) {
  const { t } = useTranslation("applicationForm")
  const [isOpen, setIsOpen] = useState(false)
  const rowsId = useId()
  const bar = useRef<HTMLElement>(null)
  usePublishedHeight(bar)
  const Chevron = isOpen ? ChevronDown : ChevronUp

  return (
    // Read in the order total → action → error → rows; `flex-col-reverse` shows the rows on top.
    // Below the header the bar never grows past the screen: the rows scroll instead.
    <section
      ref={bar}
      aria-label={t("price.heading")}
      data-price-bar
      className="fixed inset-x-0 bottom-0 z-40 flex max-h-[calc(100dvh-4rem)] flex-col-reverse gap-3 border-t border-border-strong bg-card px-4 pt-3 pb-4"
    >
      <div className="flex shrink-0 items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          aria-expanded={isOpen}
          aria-controls={isOpen ? rowsId : undefined}
          className="-ml-2 h-auto flex-col items-start gap-0 px-2 py-0"
          onClick={() => setIsOpen((isShown) => !isShown)}
        >
          <span className="flex items-center gap-1 font-normal text-muted-foreground">
            {t("price.total")}
            <Chevron
              aria-hidden
              className="size-4"
            />
          </span>
          <span aria-live="polite">
            <MoneyAmount
              className="text-xl font-bold"
              amountCzk={totalCzk}
            />
          </span>
        </Button>
        <div className="min-w-0 flex-1">{action}</div>
      </div>
      {alert ? <div className="shrink-0">{alert}</div> : null}
      {isOpen ? (
        <div className="min-h-0 overflow-y-auto border-b border-border pt-1 pb-3">
          <PriceRows
            id={rowsId}
            rows={rows}
            isCompact
          />
        </div>
      ) : null}
    </section>
  )
}
