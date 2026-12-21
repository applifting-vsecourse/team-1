import { useId, useRef, useState, type ReactNode } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import { ChevronDown, ChevronRight, Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatDate, formatDateRange } from "@/lib/date"
import { todayIsoInAppZone } from "@/lib/date-input"
import { opensDetail } from "@/lib/row-click"
import { cn } from "@/lib/utils"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import type { TermStatus } from "@/features/event-overview/api/termStatus"
import { ApplicationDecisionDialog } from "@/features/event-overview/components/ApplicationDecisionDialog"
import { ApplicationPaymentStatus } from "@/features/event-overview/components/ApplicationPaymentStatus"
import {
  ApplicationTerms,
  VISIBLE_APPLICATION_TERMS,
} from "@/features/event-overview/components/ApplicationTerms"
import {
  APPLICATION_STATUS_BADGE,
  APPLICATION_STATUS_LABEL,
} from "@/features/event-overview/lib/application-status-labels"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

// Figma: Přihlášky (ruční) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-16217 (360 px: 28045-16614)
// Figma: Přihlášky (automatické) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28079-81393 (360 px: 28079-81718)
// Figma: Přihlášky · Otevřená nabídka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28138-39788 (360 px: 28138-39884)
export function ApplicationListRow({
  application,
  eventId,
  filters,
  occupancy,
  isAutomatic,
  hasPayments,
  selection,
  isSelected,
  hasCurrentApplications,
}: {
  application: ListedApplication
  eventId: string
  filters: ApplicationsSearch
  occupancy: TermOccupancy[]
  isAutomatic: boolean
  hasPayments: boolean
  selection: ReactNode
  isSelected: boolean
  hasCurrentApplications: boolean
}) {
  const { t, i18n } = useTranslation("eventOverview")
  const navigate = useNavigate()
  const detailsId = useId()
  const details = useRef<HTMLDivElement>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [decision, setDecision] = useState<TermStatus | null>(null)
  const name = `${application.firstName} ${application.lastName}`
  const params = { eventId, applicationId: application.id }
  const today = todayIsoInAppZone()
  const statuses = [...new Set(application.terms.map((term) => term.status))]
  const hasManyTerms = application.terms.length > VISIBLE_APPLICATION_TERMS
  const termLabel = hasManyTerms
    ? ""
    : new Intl.ListFormat(i18n.language).format(
        application.terms.map(
          (term) =>
            term.name ?? formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true }),
        ),
      )
  const canDecide = !isAutomatic && hasCurrentApplications
  const canEvaluate = canDecide && statuses.includes("TO_EVALUATE")
  const canConfirm =
    canEvaluate ||
    (canDecide &&
      application.terms.some((term) => {
        if (term.status !== "WAITLISTED" || term.startsOn <= today) return false
        const capacity = occupancy.find((entry) => entry.id === term.id)
        return (
          capacity !== undefined && (capacity.byGender?.[application.gender] ?? capacity).free > 0
        )
      }))
  return (
    <li className={cn("relative", isSelected && "bg-accent")}>
      {/* Widen the pointer target while keeping the name link and row actions separate. */}
      <div
        role="presentation"
        className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center"
        onClick={(event) => {
          if (!details.current?.contains(event.target as Node) && opensDetail(event)) {
            void navigate({ to: ROUTES.organizer.application, params })
          }
        }}
      >
        <div className="flex min-w-0 items-start gap-2">
          {selection}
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
                  isExpanded
                    ? "applicationDecision.hideDetails"
                    : "applicationDecision.showDetails",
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
              <Badge variant="secondary">{t("applications.individualAccommodation")}</Badge>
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
              ref={details}
              hidden={!isExpanded}
              className="mt-1 text-sm wrap-anywhere text-muted-foreground"
            >
              <p>
                {formatDate(application.birthDate)} ·{" "}
                {t(application.gender === "FEMALE" ? "applications.female" : "applications.male")}
              </p>
              <p>{application.email}</p>
              {application.phone && (
                <a
                  className="text-link underline"
                  href={`tel:${application.phone.replace(/\s/g, "")}`}
                >
                  {application.phone}
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="col-span-2 col-start-1 row-start-2 flex flex-wrap items-center gap-2 md:col-span-1 md:col-start-2 md:row-start-1">
          <div className="flex flex-wrap gap-2">
            {statuses.map((status) => (
              <Badge
                key={status}
                variant={APPLICATION_STATUS_BADGE[status].variant}
              >
                {t(`applications.${APPLICATION_STATUS_LABEL[status]}`)}
              </Badge>
            ))}
            {hasPayments && statuses.includes("CONFIRMED") && (
              <ApplicationPaymentStatus application={application} />
            )}
          </div>
          {(canConfirm || canEvaluate) && (
            <div
              className={cn("flex flex-wrap items-center gap-2", canEvaluate && "max-md:w-full")}
            >
              {canConfirm && (
                <Button
                  variant="outline"
                  onClick={() => setDecision("CONFIRMED")}
                >
                  {t("applicationDecision.confirm")}
                </Button>
              )}
              {canEvaluate && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="bg-muted"
                      aria-label={t("applicationDecision.actions", { name })}
                    >
                      <Ellipsis aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                      {name}
                    </DropdownMenuLabel>
                    <DropdownMenuItem onSelect={() => setDecision("WAITLISTED")}>
                      {t("applicationDecision.waitlist")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setDecision("CANCELLED")}>
                      {t("applicationDecision.reject")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )}
        </div>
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
      {decision && (
        <ApplicationDecisionDialog
          application={application}
          eventId={eventId}
          status={decision}
          hasPayments={hasPayments}
          onClose={() => setDecision(null)}
        />
      )}
    </li>
  )
}
