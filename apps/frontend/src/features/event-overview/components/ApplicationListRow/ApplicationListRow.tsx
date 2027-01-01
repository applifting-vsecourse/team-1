import { useRef, type ReactNode } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { opensDetail } from "@/lib/row-click"
import { cn } from "@/lib/utils"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { TermStatus } from "@/features/event-overview/api/termStatus"
import { ApplicationListRowActions } from "@/features/event-overview/components/ApplicationListRow/ApplicationListRowActions"
import { ApplicationRowSummary } from "@/features/event-overview/components/ApplicationListRow/ApplicationRowSummary"
import { canDecide } from "@/features/event-overview/lib/application-decision"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

// Figma: Přihlášky (ruční) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-16217 (360 px: 28045-16614)
// Figma: Přihlášky (automatické) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28079-81393 (360 px: 28079-81718)
// Figma: Přihlášky · Otevřená nabídka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28138-39788 (360 px: 28138-39884)
export function ApplicationListRow({
  application,
  eventId,
  filters,
  isAutomatic,
  hasPayments,
  selection,
  isSelected,
  hasCurrentApplications,
  onDecide,
}: {
  application: ListedApplication
  eventId: string
  filters: ApplicationsSearch
  isAutomatic: boolean
  hasPayments: boolean
  selection: ReactNode
  isSelected: boolean
  hasCurrentApplications: boolean
  onDecide: (status: TermStatus) => void
}) {
  const { t } = useTranslation("eventOverview")
  const navigate = useNavigate()
  const details = useRef<HTMLDivElement>(null)
  const name = `${application.firstName} ${application.lastName}`
  const params = { eventId, applicationId: application.id }
  const statuses = [...new Set(application.terms.map((term) => term.status))]
  const canDecideFromRow = !isAutomatic && hasCurrentApplications
  const canEvaluate =
    canDecideFromRow && application.terms.some((term) => canDecide(term, "WAITLISTED"))
  const canConfirm =
    canDecideFromRow && application.terms.some((term) => canDecide(term, "CONFIRMED"))
  return (
    <li className={cn("relative", isSelected && "bg-accent")}>
      {/* Widen the pointer target while keeping the name link and row actions separate. */}
      <div
        role="presentation"
        className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-2 px-4 py-3 md:grid-cols-[minmax(12rem,1fr)_minmax(0,auto)_auto] md:items-center"
        onClick={(event) => {
          if (!details.current?.contains(event.target as Node) && opensDetail(event)) {
            void navigate({ to: ROUTES.organizer.application, params })
          }
        }}
      >
        <div className="flex min-w-0 items-start gap-2">
          {selection}
          <ApplicationRowSummary
            application={application}
            name={name}
            params={params}
            filters={filters}
            detailsRef={details}
          />
        </div>
        <ApplicationListRowActions
          application={application}
          name={name}
          statuses={statuses}
          hasPayments={hasPayments}
          canEvaluate={canEvaluate}
          canConfirm={canConfirm}
          onDecide={onDecide}
        />
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          className="col-start-2 row-start-1 md:col-start-3"
        >
          <Link
            to={ROUTES.organizer.application}
            params={params}
            aria-label={`${t("applications.applicationDetail")} · ${name}`}
          >
            <ChevronRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </li>
  )
}
