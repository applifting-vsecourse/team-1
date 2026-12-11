import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatWeekdayDate } from "@/lib/date"

import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { NightlyBedDots } from "@/features/events/components/NightlyBedDots"
import { NightlyStayMarker } from "@/features/events/components/NightlyStayMarker"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"

// Figma (Design system v2): #974 · pokoje × noci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28225-51987
export function NightlyOccupancyTable({ rooms, nights, beds }: NightlyOccupancy) {
  const { t } = useTranslation("events")
  const { roomGenderLabel } = useAssignmentLabels()
  return (
    <div className="hidden overflow-hidden rounded-lg border border-border-strong bg-card md:block print:hidden">
      <Table aria-label={t("nightlyOccupancy.title")}>
        <TableHeader>
          <TableRow className="hover:bg-card">
            <TableHead
              scope="col"
              className="sticky left-0 z-10 min-w-44 border-r-2 bg-card px-4"
            >
              {t("nightlyOccupancy.room")}
            </TableHead>
            {nights.map((night) => (
              <TableHead
                key={night.startsOn}
                scope="col"
                className="min-w-28 px-3"
              >
                <time dateTime={night.startsOn}>{formatWeekdayDate(night.startsOn)}</time>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rooms.map((room) => (
            <TableRow
              key={room.id}
              className="hover:bg-card"
            >
              <TableHead
                scope="row"
                className="sticky left-0 z-10 border-r-2 bg-card px-4 py-4 font-medium"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="max-w-52 wrap-anywhere whitespace-normal">{room.name}</span>
                  {room.gender && <Badge>{roomGenderLabel(room.gender)}</Badge>}
                </div>
              </TableHead>
              {room.nights.map((night) => (
                <TableCell
                  key={night.startsOn}
                  className="h-17 border-r px-3 py-2 align-top last:border-r-0"
                >
                  <div className="flex min-w-0 flex-col items-start gap-1">
                    <span className="font-medium tabular-nums">
                      {night.occupied} / {room.beds}
                    </span>
                    <NightlyBedDots
                      occupied={night.occupied}
                      beds={room.beds}
                    />
                    {night.changes.map((change) => (
                      <NightlyStayMarker
                        key={change.id}
                        kind={change.kind}
                        change={change}
                      />
                    ))}
                  </div>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className="bg-card">
          <TableRow className="hover:bg-card">
            <TableHead
              scope="row"
              className="sticky left-0 z-10 border-r-2 bg-card px-4 font-medium"
            >
              {t("nightlyOccupancy.occupied")}
            </TableHead>
            {nights.map((night) => (
              <TableCell
                key={night.startsOn}
                className="border-r px-3 py-4 tabular-nums last:border-r-0"
              >
                {night.occupied} / {beds}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  )
}
