import type { UseQueryResult } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CapacityProgress } from "@/components/atoms/CapacityProgress"
import { ErrorState } from "@/components/molecules/ErrorState"
import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { termLine } from "@/lib/term-label"

import type { EventOccupancy } from "@/features/event-overview/api/occupancy"

// Figma (Design system v2): Přehled akce · Obsazenost po termínech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-117131
export function TermsOccupancy({
  eventId,
  query,
  canOpenApplications,
}: {
  eventId: string
  query: UseQueryResult<EventOccupancy>
  canOpenApplications: boolean
}) {
  const { t } = useTranslation("eventOverview")
  const { data, error, refetch } = query

  if (error) {
    return (
      <ErrorState
        title={t("capacity.loadFailed")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  // An event without rooms has nothing to occupy; the setup block below says what is missing.
  if (!data || data.terms.every((term) => term.roomCount === 0)) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl font-semibold">{t("overview.occupancy")}</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {data.terms.map((term) => (
          <Card
            key={term.id}
            className="gap-3 rounded-lg p-3 shadow-none md:p-4"
          >
            <h3 className="text-lg font-semibold tracking-tight">{termLine(term)}</h3>
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{t("overview.occupied")}</span>
                <span className="flex items-center gap-1 font-semibold tabular-nums">
                  {term.confirmed + (term.team ?? 0)} / {term.capacity}
                  <OverCapacityTooltip excess={term.confirmed + (term.team ?? 0) - term.capacity} />
                </span>
              </div>
              <CapacityProgress
                confirmed={term.confirmed}
                team={term.team ?? 0}
                capacity={term.capacity}
                label={t("overview.occupied")}
              />
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-sm text-muted-foreground">{t("overview.freeBeds")}</dt>
                <dd className="font-semibold tabular-nums">{Math.max(0, term.free)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">{t("capacity.waitlistedColumn")}</dt>
                <dd className="font-semibold tabular-nums">{term.waitlisted}</dd>
              </div>
            </dl>
            {canOpenApplications ? (
              <div className="grid gap-1 sm:grid-cols-2">
                <Button
                  asChild
                  variant="outline"
                >
                  <Link
                    to={ROUTES.organizer.eventApplications}
                    params={{ eventId }}
                    search={{ term: term.id }}
                  >
                    {t("overview.viewApplications")}
                  </Link>
                </Button>
                {term.waitlisted > 0 ? (
                  <Button
                    asChild
                    variant="outline"
                  >
                    <Link
                      to={ROUTES.organizer.eventApplications}
                      params={{ eventId }}
                      search={{ term: term.id, status: "WAITLISTED" }}
                    >
                      {t("overview.viewWaitlist")}
                    </Link>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    disabled
                  >
                    {t("overview.viewWaitlist")}
                  </Button>
                )}
              </div>
            ) : null}
          </Card>
        ))}
      </div>
    </section>
  )
}
