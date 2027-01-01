import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { DateTile } from "@/components/atoms/DateTile"
import { Badge } from "@/components/ui/badge"

import type { OrganizerEvent } from "@/features/events/api/events"
import { EventStatusBadge } from "@/features/events/components/EventStatusBadge"
import { termsSummary } from "@/features/events/lib/terms-summary"

import { EventOccupancy } from "./EventOccupancy"

/**
 * One event: the date tile, the name, „organization · term count and dates · place“ (the organization only
 * when the events belong to several and the list isn't filtered to one), whether applications are open and
 * how full it is. A phone
 * stacks the status and the occupancy under the name and drops the chevron.
 */
export function EventRow({
  event,
  hasOrganization,
}: {
  event: OrganizerEvent
  hasOrganization: boolean
}) {
  const { t } = useTranslation("events")
  const meta = [
    hasOrganization ? event.organizationName : null,
    termsSummary(event, t),
    event.location,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <Link
      to={ROUTES.organizer.event}
      params={{ eventId: event.id }}
      className="flex items-start gap-3 px-4 py-3 transition-colors duration-(--duration-fast) ease-(--ease-standard) hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:items-center lg:gap-4"
    >
      {event.startsOn ? (
        <DateTile date={event.startsOn} />
      ) : (
        // „Datovka“ without a term: a dashed empty tile.
        <span
          aria-hidden="true"
          className="flex h-12.5 w-12 shrink-0 items-center justify-center rounded-md border border-dashed border-border bg-wash font-semibold text-muted-foreground"
        >
          —
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1 lg:flex-row lg:items-center lg:gap-4">
        <div className="flex min-w-0 flex-col gap-1 lg:flex-1 lg:gap-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="font-semibold wrap-anywhere">{event.name}</h2>
            {event.isFree ? <Badge variant="neutral">{t("fee.free")}</Badge> : null}
          </div>
          <p className="text-sm text-muted-foreground">{meta}</p>
        </div>
        <div className="pt-1 lg:w-50 lg:shrink-0 lg:pt-0">
          <EventStatusBadge
            event={event}
            openLabel={t("list.statusOpen")}
          />
        </div>
        <EventOccupancy event={event} />
      </div>
      <ChevronRight
        aria-hidden
        className="hidden size-5 shrink-0 lg:block"
      />
    </Link>
  )
}
