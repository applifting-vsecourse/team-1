import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CapacityProgress } from "@/components/atoms/CapacityProgress"
import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import type { OccupancyFigures } from "@/features/event-overview/api/occupancy"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

/** A figure of the term; the whole card opens the confirmed applications behind it. */
export function MetricCard({
  eventId,
  search,
  label,
  figures,
  helper,
}: {
  eventId: string
  search: ApplicationsSearch
  label: string
  figures: OccupancyFigures
  helper?: string
}) {
  const { t } = useTranslation("eventOverview")
  const team = figures.team ?? 0
  const occupied = figures.confirmed + team

  return (
    <Card className="gap-2 px-6">
      <h4 className="text-xs font-medium text-muted-foreground">{label}</h4>
      <div className="@container flex items-center gap-2">
        {/* Three cards from `md`: a narrow one takes smaller figures, so they fit with the triangle. */}
        <p
          className={cn(
            "font-bold tracking-tight whitespace-nowrap tabular-nums",
            Math.max(occupied, figures.capacity) < 1000
              ? "text-2xl @[13rem]:text-4xl"
              : "text-xl @[12rem]:text-2xl @[17rem]:text-4xl",
            // One height for both sizes, so the card stays as tall when the figures pass 999.
            "leading-8 @[13rem]:leading-10",
          )}
        >
          {occupied} / {figures.capacity}
        </p>
        <OverCapacityTooltip excess={occupied - figures.capacity} />
      </div>
      <CapacityProgress
        confirmed={figures.confirmed}
        team={team}
        capacity={figures.capacity}
        label={label}
      />
      {helper ? <p className="text-sm text-muted-foreground">{helper}</p> : null}
      {team > 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-full bg-primary"
          />
          {t("capacity.teamParticipants", { count: figures.confirmed })}
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-full bg-status-attention"
          />
          {t("capacity.teamMembers", { count: team })}
        </p>
      ) : null}
      <div className="mt-auto flex flex-wrap gap-2">
        <Button
          asChild
          variant="outline"
        >
          <Link
            to={ROUTES.organizer.eventApplications}
            params={{ eventId }}
            search={search}
            aria-label={label + " · " + t("capacity.openApplications")}
          >
            {t("capacity.openApplications")}
          </Link>
        </Button>
        <Button
          asChild
          variant="ghost"
        >
          <Link
            to={ROUTES.organizer.eventApplications}
            params={{ eventId }}
            search={{ ...search, status: "WAITLISTED" }}
            aria-label={label + " · " + t("capacity.waitlistedColumn")}
          >
            {t("capacity.waitlistedColumn")} ({figures.waitlisted})
          </Link>
        </Button>
      </div>
    </Card>
  )
}
