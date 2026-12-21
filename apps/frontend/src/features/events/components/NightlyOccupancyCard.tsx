import { useId, useState } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { NightlyOccupancyPeriod } from "@/features/events/components/NightlyOccupancyPeriod"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"
import { groupOccupancyPeriods } from "@/features/events/lib/nightly-occupancy-periods"

type Room = NightlyOccupancy["rooms"][number]

export function NightlyOccupancyCard({
  name,
  gender,
  beds,
  nights,
}: Omit<Room, "id" | "gender"> & { gender?: Room["gender"] }) {
  const { t } = useTranslation("events")
  const { roomGenderLabel } = useAssignmentLabels()
  const [isExpanded, setExpanded] = useState(false)
  const headingId = useId()
  const nightsId = useId()

  const periods = groupOccupancyPeriods(nights)
  const isConstant = periods.length === 1 && periods[0]?.changes.length === 0
  const canExpand = !isConstant && periods.length < nights.length
  const shouldShowEachNight = canExpand && isExpanded
  const rows = shouldShowEachNight
    ? nights.map((night) => ({ ...night, lastNight: night.startsOn }))
    : periods
  const Chevron = shouldShowEachNight ? ChevronUp : ChevronDown

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-2 px-3 pt-3 pb-1"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3
            id={headingId}
            className="font-medium wrap-anywhere"
          >
            {name}
          </h3>
          {gender !== undefined && (
            <Badge className="bg-wash">
              {gender ? roomGenderLabel(gender) : t("roomOverview.mixed")}
            </Badge>
          )}
        </div>
        <span className="text-muted-foreground">{t("nightlyOccupancy.beds", { count: beds })}</span>
      </header>
      <ul
        id={nightsId}
        className="divide-y text-sm"
      >
        {rows.map((row) => (
          <NightlyOccupancyPeriod
            key={row.startsOn}
            {...row}
            beds={beds}
            isConstant={isConstant}
          />
        ))}
      </ul>
      {canExpand && (
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="-ms-2 ps-2 pe-4"
          aria-expanded={shouldShowEachNight}
          aria-controls={nightsId}
          onClick={() => setExpanded(!shouldShowEachNight)}
        >
          <Chevron
            aria-hidden
            className="text-muted-foreground"
          />
          {shouldShowEachNight
            ? t("nightlyOccupancy.showChanges")
            : t("nightlyOccupancy.showAllNights", { count: nights.length })}
        </Button>
      )}
    </section>
  )
}
