import { useQueryClient } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { formatDateRange } from "@/lib/date"
import { GENDERS } from "@/lib/participant-schema"
import { roomCapacityIncreaseKey, type RoomCapacityIncrease } from "@/lib/room-capacity-increase"
import { termName, termTitle } from "@/lib/term-label"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import { CapacityIncreaseAlert } from "@/features/event-overview/components/Capacity/CapacityIncreaseAlert"
import { ManageRoomsButton } from "@/features/event-overview/components/Capacity/ManageRoomsButton"
import { MetricCard } from "@/features/event-overview/components/Capacity/MetricCard"

// Figma (Design system v2): Kapacita · detail termínu · nad kapacitou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28383-82659 (360 px: 28383-82876)
// Figma: Kapacita · organizační tým · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28321-151833 (mobile 28321-152640)
// Figma (Design system v2): Kapacita · detail termínu / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-290322
// Kapacita · detail termínu / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-290616
export function TermDetail({ eventId, term }: { eventId: string; term: TermOccupancy }) {
  const { t } = useTranslation(["eventOverview", "events"])
  const byGender = term.byGender
  const storedIncrease = useQueryClient().getQueryData<RoomCapacityIncrease>(
    roomCapacityIncreaseKey(eventId, term.id),
  )
  const increase =
    storedIncrease &&
    byGender &&
    GENDERS.every((gender) => byGender[gender].capacity === storedIncrease.capacity[gender])
      ? storedIncrease
      : undefined
  const changedFigures = increase && byGender?.[increase.gender]
  const isWomenOnly = byGender !== null && byGender.FEMALE.free > 0 && byGender.MALE.free <= 0
  const isMenOnly = byGender !== null && byGender.MALE.free > 0 && byGender.FEMALE.free <= 0

  return (
    <>
      <div className="flex flex-col gap-2">
        <BackLink
          to={ROUTES.organizer.eventCapacity}
          params={{ eventId }}
          search={{ termId: undefined }}
        >
          {t("capacity.backToTerms")}
        </BackLink>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="text-xl font-semibold wrap-anywhere">{termTitle(term)}</h3>
            {termName(term) ? (
              <p className="text-sm">
                {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
              </p>
            ) : null}
          </div>
          <ManageRoomsButton
            eventId={eventId}
            termId={term.id}
            className="sm:min-w-37.5"
          />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3 md:gap-6">
        <MetricCard
          eventId={eventId}
          search={{ term: term.id, status: "CONFIRMED" }}
          label={t("capacity.totalCapacity")}
          figures={term}
          helper={
            byGender ? undefined : t("capacity.freePlaces", { count: Math.max(0, term.free) })
          }
        />
        {byGender
          ? GENDERS.map((gender) => (
              <MetricCard
                key={gender}
                eventId={eventId}
                search={{ term: term.id, status: "CONFIRMED", gender }}
                label={t("capacity.genderCapacity", {
                  gender: t(gender === "FEMALE" ? "capacity.women" : "capacity.men"),
                  count: byGender[gender].capacity,
                })}
                figures={byGender[gender]}
              />
            ))
          : null}
      </div>
      {increase && changedFigures ? (
        <CapacityIncreaseAlert
          increase={increase}
          figures={changedFigures}
        />
      ) : null}
      {byGender && (isWomenOnly || isMenOnly) ? (
        <Alert
          role="status"
          className="border-status-info bg-status-info-bg text-status-info"
        >
          <TriangleAlert aria-hidden="true" />
          <AlertTitle className="line-clamp-none">
            {t(isWomenOnly ? "capacity.womenOnlyTitle" : "capacity.menOnlyTitle")}
          </AlertTitle>
        </Alert>
      ) : null}
    </>
  )
}
