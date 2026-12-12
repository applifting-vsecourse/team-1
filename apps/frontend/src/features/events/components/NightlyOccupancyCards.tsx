import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { formatWeekdayDate } from "@/lib/date"

import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { NightlyStayMarker } from "@/features/events/components/NightlyStayMarker"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"

// Figma (Design system v2): pokoje × noci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28225-52592
export function NightlyOccupancyCards({ rooms, nights, beds }: NightlyOccupancy) {
  const { t } = useTranslation("events")
  const { roomGenderLabel } = useAssignmentLabels()
  const rows = [
    ...rooms,
    {
      id: null,
      name: t("nightlyOccupancy.occupied"),
      gender: null,
      beds,
      nights: nights.map(({ startsOn, occupied }) => ({ startsOn, occupied, changes: [] })),
    },
  ]
  return (
    <div className="divide-y rounded-lg border border-border-strong bg-card md:hidden print:hidden">
      <div
        aria-hidden
        className="flex justify-between px-3 py-2 text-xs font-semibold"
      >
        <span>{t("nightlyOccupancy.night")}</span>
        <span>{t("nightlyOccupancy.counts")}</span>
      </div>
      {rows.map((room) => (
        <section
          key={room.id ?? "total"}
          className="space-y-2 px-2 py-3"
        >
          <header className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-medium wrap-anywhere">{room.name}</h3>
              {room.gender && <Badge className="text-xs">{roomGenderLabel(room.gender)}</Badge>}
            </div>
            <span className="text-muted-foreground">
              {t("nightlyOccupancy.beds", { count: room.beds })}
            </span>
          </header>
          <ul className="grid grid-cols-2 gap-x-1 gap-y-3 sm:grid-cols-4">
            {room.nights.map((night) => (
              <li
                key={night.startsOn}
                className="flex min-w-0 flex-col items-center gap-1 text-center text-xs"
              >
                <time dateTime={night.startsOn}>{formatWeekdayDate(night.startsOn)}</time>
                <span className="font-semibold tabular-nums">
                  {night.occupied} / {room.beds}
                </span>
                {night.changes.map((change) => (
                  <NightlyStayMarker
                    key={change.id}
                    kind={change.kind}
                    change={change}
                  />
                ))}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
