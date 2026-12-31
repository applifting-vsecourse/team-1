import { useTranslation } from "react-i18next"

import { Progress } from "@/components/ui/progress"

import type { OrganizerEvent } from "@/features/events/api/events"

/** Occupancy, with a fixed-width bar when rooms have been configured. */
export function EventOccupancy({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const confirmed = event.terms.reduce((sum, term) => sum + term.confirmedCount, 0)
  const capacity = event.terms.reduce((sum, term) => sum + term.capacity, 0)

  return (
    <div
      data-slot="occupancy"
      className="flex w-full flex-col gap-1.5 lg:w-50 lg:shrink-0"
    >
      {capacity === 0 ? (
        <span className="text-sm">{t("list.noCapacity")}</span>
      ) : (
        <>
          <p className="text-sm font-medium tabular-nums">
            {t("list.occupancyConfirmed", { confirmed, capacity })}
          </p>
          <Progress
            value={(confirmed / capacity) * 100}
            aria-label={t("list.occupancyConfirmed", { confirmed, capacity })}
            className="h-1 w-full"
          />
        </>
      )}
    </div>
  )
}
