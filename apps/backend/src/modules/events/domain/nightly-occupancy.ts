import { computeRoomBeds } from "@/modules/applications/domain/capacity"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { Gender } from "@/shared/domain/gender"
import { toPragueWallTime } from "@/shared/domain/prague-wall-time"
import { isoDate } from "@/shared/utils/iso-date"

type Stay = {
  id: string
  firstName: string
  lastName: string
  lateArrivalAt: Date | null
  earlyDepartureAt: Date | null
}

type Room = {
  id: string
  name: string
  gender: Gender | null
  capacity: number
  extraBeds: number
  teamOccupants: number
  stays: Stay[]
}

export type NightlyOccupancyInputs = {
  startsOn: Date
  endsOn: Date
  rooms: Room[]
}

type StayChange = Pick<Stay, "id" | "firstName" | "lastName"> & {
  kind: "arrival" | "departure"
}
type RoomNight = { startsOn: string; occupied: number; changes: StayChange[] }
type RoomOccupancy = Pick<Room, "id" | "name" | "gender"> & { beds: number; nights: RoomNight[] }

export type NightlyOccupancy = {
  beds: number
  nights: { startsOn: string; endsOn: string; occupied: number }[]
  rooms: RoomOccupancy[]
}

/** The report remains available through the term's last calendar day in Prague. */
export function isNightlyOccupancyAvailable(endsOn: Date, now: Date): boolean {
  return endsOn >= todayInPrague(now)
}

const DAY_MS = 86_400_000

// Term dates encode calendar days at UTC midnight. Stay instants first need conversion to Prague
// wall time. An arrival before 06:00 still belongs to the previous night (D-235).
function arrivalDay(instant: Date): number {
  const wallTime = toPragueWallTime(instant)
  const day = Date.parse(wallTime.slice(0, 10))
  return wallTime.slice(11) < "06:00" ? day - DAY_MS : day
}

// The night before the departure day always counts, whatever the hour (D-298).
function departureDay(instant: Date): number {
  return Date.parse(toPragueWallTime(instant).slice(0, 10))
}

function occupancyByRoom(
  { id, name, gender, stays, teamOccupants, ...capacity }: Room,
  start: number,
  count: number,
): RoomOccupancy {
  const bedChanges = new Array<number>(count + 1).fill(0)
  const nights: RoomNight[] = Array.from({ length: count }, (_, index) => ({
    startsOn: isoDate(new Date(start + index * DAY_MS)),
    occupied: 0,
    changes: [],
  }))
  for (const { id, firstName, lastName, lateArrivalAt, earlyDepartureAt } of stays) {
    const from = lateArrivalAt ? Math.max(0, (arrivalDay(lateArrivalAt) - start) / DAY_MS) : 0
    const until = earlyDepartureAt
      ? Math.min(count, (departureDay(earlyDepartureAt) - start) / DAY_MS)
      : count
    if (from >= until) continue
    bedChanges[from]++
    bedChanges[until]--
    if (from > 0) nights[from].changes.push({ id, firstName, lastName, kind: "arrival" })
    if (until < count) nights[until].changes.push({ id, firstName, lastName, kind: "departure" })
  }

  let occupied = teamOccupants
  nights.forEach((night, index) => {
    occupied += bedChanges[index]
    night.occupied = occupied
    night.changes.sort((a, b) => Number(a.kind === "departure") - Number(b.kind === "departure"))
  })
  return { id, name, gender, beds: computeRoomBeds(capacity), nights }
}

export function nightlyOccupancy({
  startsOn,
  endsOn,
  rooms,
}: NightlyOccupancyInputs): NightlyOccupancy {
  const beds = rooms.reduce((sum, room) => sum + computeRoomBeds(room), 0)
  const start = startsOn.getTime()
  const count = (endsOn.getTime() - start) / DAY_MS
  if (count === 0 || !rooms.some((room) => room.stays.length > 0 || room.teamOccupants > 0)) {
    return { beds, nights: [], rooms: [] }
  }
  const occupancy = rooms.map((room) => occupancyByRoom(room, start, count))
  const nights = Array.from({ length: count }, (_, index) => {
    const day = start + index * DAY_MS
    return {
      startsOn: isoDate(new Date(day)),
      endsOn: isoDate(new Date(day + DAY_MS)),
      occupied: occupancy.reduce((sum, room) => sum + room.nights[index].occupied, 0),
    }
  })
  return { beds, nights, rooms: occupancy }
}
