import { useId, useState, type CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import { formatDateRange } from "@/lib/date"
import { todayIsoInAppZone } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"
import { termName } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import { termsQueryOptions } from "@/features/events/api/terms"

const MOBILE_TERM_LIMIT = 5

// Figma (Design system v2): #1151 / Veřejné údaje · 8 termínů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28354-37761
export function PublicPageTerms({ eventId }: { eventId: string }) {
  const { t } = useTranslation(["events", "common"])
  const terms = useQuery(termsQueryOptions(eventId))
  const [isExpanded, setExpanded] = useState(false)
  const listId = useId()
  const today = todayIsoInAppZone()
  // The public page lists neither cancelled nor started terms (D-271).
  const offeredTerms = (terms.data ?? []).filter(
    (term) => term.cancelledAt === null && term.startsOn > today,
  )
  const hasManyTerms = offeredTerms.length > MOBILE_TERM_LIMIT
  const columnLength = Math.ceil(offeredTerms.length / 2)

  return (
    <div className="flex min-w-0 flex-col items-start gap-2 sm:col-span-2">
      {terms.isPending ? (
        <p
          role="status"
          className="text-sm text-muted-foreground"
        >
          {t("state.loading", { ns: "common" })}
        </p>
      ) : terms.isError ? (
        <ErrorState
          title={t("publicPage.termsLoadFailed")}
          error={terms.error}
          onRetry={() => void terms.refetch()}
        />
      ) : offeredTerms.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("publicPage.noOfferedTerms")}</p>
      ) : (
        <ul
          id={listId}
          className={cn(
            "grid w-full gap-x-6 rounded-md bg-wash px-3 py-1 text-sm",
            hasManyTerms && "lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-(--term-rows)",
          )}
          style={{ "--term-rows": `repeat(${columnLength}, auto)` } as CSSProperties}
        >
          {offeredTerms.map((term, index) => {
            const name = termName(term)
            return (
              <li
                key={term.id}
                className={cn(
                  "flex min-h-10 items-center justify-between gap-2 border-b border-border py-1 last:border-b-0",
                  hasManyTerms && index === columnLength - 1 && "lg:border-b-0",
                  !isExpanded && index === MOBILE_TERM_LIMIT - 1 && "max-lg:border-b-0",
                  !isExpanded && index >= MOBILE_TERM_LIMIT && "max-lg:hidden",
                )}
              >
                <span className="flex min-w-0 flex-col gap-x-3 leading-4 sm:flex-row sm:flex-wrap sm:items-baseline sm:leading-5">
                  <span className="font-medium tabular-nums">
                    {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
                  </span>
                  {name ? (
                    <span className="wrap-anywhere text-muted-foreground">{name}</span>
                  ) : null}
                </span>
                <span className="shrink-0 text-right font-medium tabular-nums">
                  {formatCzk(term.priceCzk)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {hasManyTerms && !terms.isError ? (
        <Button
          type="button"
          variant="ghost"
          className="lg:hidden"
          aria-controls={listId}
          aria-expanded={isExpanded}
          onClick={() => setExpanded(!isExpanded)}
        >
          {t(isExpanded ? "publicPage.showFewerTerms" : "publicPage.showAllTerms")}
        </Button>
      ) : null}
    </div>
  )
}
