import { useId, useState } from "react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatDateRange } from "@/lib/date"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import { APPLICATION_STATUS_LABEL } from "@/features/event-overview/lib/application-status-labels"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

// Each status has its own colour; the waitlist and the cancelled ones use tokens the badge has no variant for.
const STATUS_BADGE = {
  TO_EVALUATE: { variant: "neutral", className: undefined },
  CONFIRMED: { variant: "success", className: undefined },
  WAITLISTED: { variant: "waitlist", className: undefined },
  ARCHIVED: { variant: "secondary", className: undefined },
  CANCELLED: { variant: "inactive", className: undefined },
} as const

/** More terms than this collapse to a summary, so a row does not grow with the number of terms. */
const VISIBLE_TERMS = 3

export function ApplicationTerms({
  application,
  filters,
}: {
  application: ListedApplication
  filters: ApplicationsSearch
}) {
  const { t } = useTranslation("eventOverview")
  const [isExpanded, setIsExpanded] = useState(false)
  const listId = useId()
  // The term and status the list is filtered by come first, so the reason the row matches is always in view.
  const rank = (term: ListedApplication["terms"][number]) =>
    (filters.term && term.id === filters.term ? 0 : 2) +
    (filters.status && term.status === filters.status ? 0 : 1)
  const sorted =
    application.terms.length > VISIBLE_TERMS
      ? [...application.terms].sort((a, b) => rank(a) - rank(b))
      : application.terms
  const isCollapsible = sorted.length > VISIBLE_TERMS
  const shown = isCollapsible && !isExpanded ? sorted.slice(0, VISIBLE_TERMS) : sorted
  const hidden = sorted.slice(VISIBLE_TERMS)
  const summary = (
    Object.keys(APPLICATION_STATUS_LABEL) as (keyof typeof APPLICATION_STATUS_LABEL)[]
  )
    .map((status) => ({ status, count: hidden.filter((term) => term.status === status).length }))
    .filter((entry) => entry.count > 0)
    .map((entry) => t(`applications.termCount.${entry.status}`, { count: entry.count }))
    .join(", ")
  return (
    <div className="flex flex-col gap-2">
      <div
        id={listId}
        className="flex flex-col gap-2"
      >
        {shown.map((term) => (
          <div
            key={term.id}
            className="flex flex-wrap items-center gap-2"
          >
            <span>{formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}</span>
            <Badge
              variant={STATUS_BADGE[term.status].variant}
              className={STATUS_BADGE[term.status].className}
            >
              {term.status === "WAITLISTED" && term.waitlistPosition !== null
                ? t("applications.waitlistedPosition", { position: term.waitlistPosition })
                : t(`applications.${APPLICATION_STATUS_LABEL[term.status]}`)}
            </Badge>
          </div>
        ))}
      </div>
      {isCollapsible ? (
        <div className="flex flex-col items-start gap-1">
          {isExpanded ? null : (
            <p className="text-sm whitespace-normal text-muted-foreground">
              {t("applications.termsHidden", { count: hidden.length, summary })}
            </p>
          )}
          <Button
            type="button"
            variant="link"
            className="h-auto min-h-control p-0 whitespace-normal"
            aria-expanded={isExpanded}
            aria-controls={listId}
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {t(isExpanded ? "applications.hideTerms" : "applications.showAllTerms", {
              count: sorted.length,
            })}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
