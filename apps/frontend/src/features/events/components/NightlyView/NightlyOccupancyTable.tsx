import { useTranslation } from "react-i18next"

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
import { cn } from "@/lib/utils"

import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { NightlyRoomIcon } from "@/features/events/components/NightlyRoomIcon"
import { NightlyBedDots } from "@/features/events/components/NightlyView/NightlyBedDots"
import { NightlyStayMarker } from "@/features/events/components/NightlyView/NightlyStayMarker"

// Figma (Design system v2): pokoje × noci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28405-51561
export function NightlyOccupancyTable({
  rooms,
  nights,
  beds,
  isPrintOnly = false,
}: NightlyOccupancy & { isPrintOnly?: boolean }) {
  const { t } = useTranslation("events")
  return (
    <div
      className={cn(
        "hidden rounded-lg border border-border-strong bg-card",
        isPrintOnly
          ? "print:block print:break-before-page print:[print-color-adjust:exact] print:first:break-before-auto print:[&>[data-slot=table-container]]:overflow-visible"
          : "overflow-hidden md:block print:hidden",
      )}
    >
      <Table
        aria-label={t("nightlyOccupancy.title")}
        className="print:table-fixed print:text-xs"
      >
        <TableHeader>
          <TableRow className="hover:bg-card">
            <TableHead
              scope="col"
              className="sticky left-0 z-10 min-w-44 border-r-2 bg-card px-4 print:static print:w-28 print:min-w-0 print:px-2 print:text-xs"
            >
              {t("nightlyOccupancy.room")}
            </TableHead>
            {nights.map((night) => (
              <TableHead
                key={night.startsOn}
                scope="col"
                className="min-w-28 px-3 print:min-w-0 print:px-2 print:text-xs print:whitespace-normal"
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
              className="hover:bg-card print:break-inside-avoid"
            >
              <TableHead
                scope="row"
                className="sticky left-0 z-10 border-r-2 bg-card px-4 py-2 font-medium print:static print:px-2 print:py-2 print:text-xs print:whitespace-normal"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="max-w-52 wrap-anywhere whitespace-normal">{room.name}</span>
                  {room.gender && (
                    <NightlyRoomIcon
                      gender={room.gender}
                      isPrintOnly={isPrintOnly}
                    />
                  )}
                </div>
              </TableHead>
              {room.nights.map((night) => (
                <TableCell
                  key={night.startsOn}
                  className="h-13 border-r px-3 py-2 align-top last:border-r-0 print:h-auto print:px-2"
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
        <TableFooter className="bg-card print:table-row-group">
          <TableRow className="hover:bg-card">
            <TableHead
              scope="row"
              className="sticky left-0 z-10 border-r-2 bg-card px-4 font-medium print:static print:px-2 print:text-xs print:whitespace-normal"
            >
              {t("nightlyOccupancy.occupied")}
            </TableHead>
            {nights.map((night) => (
              <TableCell
                key={night.startsOn}
                className="border-r px-3 py-4 tabular-nums last:border-r-0 print:px-2 print:py-2"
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
