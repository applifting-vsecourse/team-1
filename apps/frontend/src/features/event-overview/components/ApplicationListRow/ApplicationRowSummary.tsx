import { useId, useState, type RefObject } from "react"
import { Link } from "@tanstack/react-router"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatDate, formatDateRange } from "@/lib/date"
import { cn } from "@/lib/utils"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import { ApplicationContact } from "@/features/event-overview/components/ApplicationListRow/ApplicationContact"
import {
  ApplicationTerms,
  VISIBLE_APPLICATION_TERMS,
} from "@/features/event-overview/components/ApplicationTerms"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

/** Who applied, for which terms and when; the arrow by the name opens the contact. */
export function ApplicationRowSummary({
  application,
  name,
  params,
  filters,
  detailsRef,
}: {
  application: ListedApplication
  name: string
  params: { eventId: string; applicationId: string }
  filters: ApplicationsSearch
  /** The opened contact: a click in it selects text or calls, it does not open the detail. */
  detailsRef: RefObject<HTMLDivElement | null>
}) {
  const { t, i18n } = useTranslation("eventOverview")
  const detailsId = useId()
  const [isExpanded, setIsExpanded] = useState(false)
  const hasManyTerms = application.terms.length > VISIBLE_APPLICATION_TERMS
  const termLabel = hasManyTerms
    ? ""
    : new Intl.ListFormat(i18n.language).format(
        application.terms.map(
          (term) =>
            term.name ?? formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true }),
        ),
      )
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1">
        <Link
          to={ROUTES.organizer.application}
          params={params}
          className="rounded-sm text-sm font-semibold wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {name}
        </Link>
        <Button
          variant="ghost"
          size="icon-lg"
          className="md:size-8"
          aria-label={t(
            isExpanded ? "applicationDecision.hideDetails" : "applicationDecision.showDetails",
            { name },
          )}
          aria-expanded={isExpanded}
          aria-controls={detailsId}
          onClick={() => setIsExpanded((isOpen) => !isOpen)}
        >
          <ChevronDown
            className={cn(isExpanded && "rotate-180")}
            aria-hidden="true"
          />
        </Button>
      </div>
      {application.individualAccommodation && (
        // Beside a checkbox the column can be narrower than this text.
        <Badge
          variant="secondary"
          className="max-w-full whitespace-normal"
        >
          {t("applications.individualAccommodation")}
        </Badge>
      )}
      {hasManyTerms && (
        <ApplicationTerms
          application={application}
          filters={filters}
        />
      )}
      <p className="text-sm break-words text-muted-foreground">
        {termLabel && `${termLabel} · `}
        {t("applicationDecision.received", { date: formatDate(application.submittedAt) })}
      </p>
      <div
        id={detailsId}
        ref={detailsRef}
        hidden={!isExpanded}
        className="mt-1 text-sm wrap-anywhere text-muted-foreground"
      >
        <ApplicationContact application={application} />
      </div>
    </div>
  )
}
