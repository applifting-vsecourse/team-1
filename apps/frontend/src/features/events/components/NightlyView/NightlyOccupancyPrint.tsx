import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { NightlyOccupancyTable } from "@/features/events/components/NightlyView/NightlyOccupancyTable"

// Keep a full week together on each landscape sheet, with the room column repeated.
const NIGHTS_PER_TABLE = 7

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
            // The API emits one entry per room for every night in header order, including empty nights.
            rooms={rooms.map((room) => ({ ...room, nights: room.nights.slice(start, end) }))}
            isPrintOnly
          />
        )
      })}
    </div>
  )
}
