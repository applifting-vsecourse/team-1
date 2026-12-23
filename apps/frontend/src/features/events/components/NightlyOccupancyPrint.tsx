import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { NightlyOccupancyTable } from "@/features/events/components/NightlyOccupancyTable"

// Fit the room column and up to six night columns on an A4 portrait page with print margins.
const NIGHTS_PER_TABLE = 6

export function NightlyOccupancyPrint({ beds, nights, rooms }: NightlyOccupancy) {
  return (
    <div className="hidden print:block">
      {Array.from({ length: Math.ceil(nights.length / NIGHTS_PER_TABLE) }, (_, index) => {
        const start = index * NIGHTS_PER_TABLE
        const end = start + NIGHTS_PER_TABLE
        return (
          <NightlyOccupancyTable
            key={start}
            beds={beds}
            nights={nights.slice(start, end)}
            rooms={rooms.map((room) => ({ ...room, nights: room.nights.slice(start, end) }))}
            isPrintOnly
          />
        )
      })}
    </div>
  )
}
