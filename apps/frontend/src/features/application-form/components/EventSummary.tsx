import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { TermPrice } from "@/components/atoms/MoneyAmount"
import { COMPACT_LIMITS, compactList } from "@/lib/compact-list"
import { formatDateRange, formatMonthRange } from "@/lib/date"
import { termName } from "@/lib/term-label"

import type { PublicEvent } from "@/features/application-form/api/publicEvent"

// Figma (Design system): "Akce a ceny termínů" in
// V07 https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15507-914
// M02 https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15507-1033
// #732 first three terms and "and N more": https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27413-15688 (mobile 27413-16520)

/** The event with the dates and prices of its terms — what the applicant chooses from. */
// Figma (Design system v2): Přihláška · souhrn akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-28118 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-28268
export function EventSummary({ event }: { event: PublicEvent }) {
  const { t } = useTranslation("applicationForm")
  const first = event.terms[0]
  const last = event.terms[event.terms.length - 1]
  const { visible, hiddenCount } = compactList(event.terms, COMPACT_LIMITS.formSummary)
  const where = [
    event.location,
    first && last ? formatMonthRange(first.startsOn, last.endsOn) : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <section
      aria-label={t("form.heading", { event: event.name })}
      className="flex flex-col gap-4 rounded-lg border border-border-strong bg-card p-4 md:p-6 nested:border-border"
    >
      <div className="flex flex-col gap-1 wrap-anywhere">
        <h2 className="text-xl font-semibold tracking-tight md:text-2xl">{event.name}</h2>
        {where ? <p className="text-sm text-muted-foreground">{where}</p> : null}
      </div>
      <div>
        <div
          aria-hidden
          className="flex justify-between gap-3 pb-2 text-sm text-muted-foreground"
        >
          <span>{t("summary.term")}</span>
          <span>{t("summary.price")}</span>
        </div>
        <ul className="flex flex-col">
          {visible.map((term) => (
            <li
              key={term.id}
              className="flex items-center gap-3 border-t border-border py-3"
            >
              <DateTile date={term.startsOn} />
              <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
                <span className="font-medium tabular-nums">
                  {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
                </span>
                {termName(term) ? (
                  <>
                    <span className="sr-only"> · </span>
                    <span className="text-sm text-muted-foreground">{termName(term)}</span>
                  </>
                ) : null}
              </span>
              <span className="sr-only"> · </span>
              <TermPrice
                className="shrink-0 font-semibold tabular-nums"
                amountCzk={term.priceCzk}
              />
            </li>
          ))}
        </ul>
      </div>
      {hiddenCount > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("form.moreTerms", { count: hiddenCount })}
        </p>
      ) : null}
    </section>
  )
}
