import { Link, useNavigate } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/date"
import { cn } from "@/lib/utils"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import { ApplicationIdentity } from "@/features/event-overview/components/ApplicationIdentity"
import { ApplicationPaymentStatus } from "@/features/event-overview/components/ApplicationPaymentStatus"
import { ApplicationSelectRow } from "@/features/event-overview/components/ApplicationSelectRow"
import { ApplicationTerms } from "@/features/event-overview/components/ApplicationTerms"
import { opensDetail } from "@/features/event-overview/lib/application-row-click"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

// Figma (Design system v2): #800 / Přihlášky (ruční vyhodnocování) / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-16614
// Figma (Design system v2): #800 / Přihlášky (automatické vyhodnocování) / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28079-81718
export function ApplicationCards({
  rows,
  eventId,
  filters,
  hasPayments = true,
  isSelectable,
  selectedIds,
  onSelectedChange,
}: {
  rows: readonly ListedApplication[]
  eventId: string
  filters: ApplicationsSearch
  /** The event has the Platby module; without it the cards show no payment status or debt. */
  hasPayments?: boolean
  isSelectable: boolean
  selectedIds: ReadonlySet<string>
  onSelectedChange: (ids: ReadonlySet<string>) => void
}) {
  const { t } = useTranslation("eventOverview")
  const navigate = useNavigate()
  return (
    <ul className="flex flex-col overflow-hidden rounded-xl border border-border-strong bg-card md:hidden">
      {rows.map((row) => {
        const name = `${row.firstName} ${row.lastName}`
        return (
          <li
            key={row.id}
            className={cn("border-b last:border-b-0", selectedIds.has(row.id) && "bg-accent")}
          >
            {/* The mouse target is widened to the whole card; the arrow link stays the keyboard path. */}
            <div
              role="presentation"
              className="flex cursor-pointer flex-col gap-2 px-4 py-3"
              onClick={(event) => {
                if (!opensDetail(event)) return
                void navigate({
                  to: ROUTES.organizer.application,
                  params: { eventId, applicationId: row.id },
                })
              }}
            >
              <div className="flex items-start gap-3">
                {isSelectable && (
                  <div className="flex min-h-control items-center">
                    <ApplicationSelectRow
                      row={row}
                      selectedIds={selectedIds}
                      onChange={onSelectedChange}
                    />
                  </div>
                )}
                <ApplicationIdentity
                  application={row}
                  isCard
                />
                <Button
                  asChild
                  variant="ghost"
                  size="icon-lg"
                  className="shrink-0"
                >
                  <Link
                    to={ROUTES.organizer.application}
                    params={{ eventId, applicationId: row.id }}
                    aria-label={`${t("applications.applicationDetail")} · ${name}`}
                  >
                    <ChevronRight aria-hidden="true" />
                  </Link>
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                {t("applications.receivedOn", { date: formatDate(row.submittedAt) })}
              </p>
              <ApplicationTerms
                application={row}
                filters={filters}
              />
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {/* The frame shows the payment only beside a confirmed term; for the others it would only read "unpaid". */}
                {hasPayments && row.terms.some((term) => term.status === "CONFIRMED") && (
                  <ApplicationPaymentStatus application={row} />
                )}
                {hasPayments && row.amountOwedCzk > 0 && (
                  <span className="font-medium">
                    {t("applications.owed")}: <MoneyAmount amountCzk={row.amountOwedCzk} />
                  </span>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
