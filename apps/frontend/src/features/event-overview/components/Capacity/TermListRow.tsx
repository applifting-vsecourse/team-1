import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { TermLabel } from "@/components/molecules/TermLabel"
import { GENDERS } from "@/lib/participant-schema"
import { cn } from "@/lib/utils"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import { FilledBeds } from "@/features/event-overview/components/Capacity/FilledBeds"
import { TermListCell } from "@/features/event-overview/components/Capacity/TermListCell"

/** A term of the list: its beds taken (by gender when its rooms are gendered) and its waitlist. */
export function TermListRow({
  eventId,
  term,
  isGendered,
  columns,
}: {
  eventId: string
  term: TermOccupancy
  /** The list has the women / men columns: any of its terms is gendered. */
  isGendered: boolean
  columns: string
}) {
  const { t } = useTranslation("eventOverview")
  return (
    // The term's link stretches over the row (its ::after): above the bar and arrow, under the triangle.
    <div
      className={cn(
        "relative -mx-3 grid grid-cols-1 gap-x-4 gap-y-2 rounded-md px-3 py-3 hover:bg-muted/50 lg:mx-0 lg:grid-cols-none lg:items-center lg:py-2.5",
        columns,
      )}
    >
      <Link
        to={ROUTES.organizer.eventCapacity}
        params={{ eventId }}
        search={{ termId: term.id }}
        className="pr-8 outline-none after:absolute after:inset-0 after:z-[1] after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring lg:pr-0"
      >
        <TermLabel term={term} />
      </Link>
      {term.byGender ? (
        GENDERS.map((gender) => (
          <TermListCell
            key={gender}
            label={t(gender === "FEMALE" ? "capacity.women" : "capacity.men")}
          >
            <FilledBeds
              label={t(gender === "FEMALE" ? "capacity.women" : "capacity.men")}
              confirmed={term.byGender![gender].confirmed}
              team={term.byGender![gender].team ?? 0}
              capacity={term.byGender![gender].capacity}
            />
          </TermListCell>
        ))
      ) : isGendered ? (
        <TermListCell
          label={t("capacity.occupiedColumn")}
          className="lg:col-span-2"
        >
          <FilledBeds
            label={t("capacity.occupiedColumn")}
            confirmed={term.confirmed}
            team={term.team ?? 0}
            capacity={term.capacity}
          />
        </TermListCell>
      ) : (
        <>
          <TermListCell label={t("capacity.occupiedColumn")}>
            <FilledBeds
              label={t("capacity.occupiedColumn")}
              confirmed={term.confirmed}
              team={term.team ?? 0}
              capacity={term.capacity}
            />
          </TermListCell>
          <TermListCell
            label={t("capacity.freeColumn")}
            className="lg:justify-end"
          >
            <span className="text-sm font-medium tabular-nums">{Math.max(0, term.free)}</span>
          </TermListCell>
        </>
      )}
      <TermListCell
        label={t("capacity.waitlistedColumn")}
        className="lg:justify-end"
      >
        <span
          className={cn(
            "text-sm font-medium tabular-nums",
            term.waitlisted === 0 && "text-muted-foreground",
          )}
        >
          {term.waitlisted}
        </span>
      </TermListCell>
      <ChevronRight
        aria-hidden
        className="absolute top-4 right-0 size-5 text-muted-foreground lg:static lg:justify-self-end"
      />
    </div>
  )
}
