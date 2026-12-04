import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { toPragueWallTime } from "@/shared/domain/prague-wall-time"
import { isoDate } from "@/shared/utils/iso-date"

type Stay = { lateArrivalAt: Date | null; earlyDepartureAt: Date | null }

export type NightlyOccupancyInputs = {
  startsOn: Date
  endsOn: Date
  rooms: {
    capacity: number
    extraBeds: number
    stays: Stay[]
  }[]
}

export type NightlyOccupancy = {
  beds: number
  nights: { startsOn: string; endsOn: string; occupied: number }[]
}

/** The report remains available through the term's last calendar day in Prague. */
export function isNightlyOccupancyAvailable(endsOn: Date, now: Date): boolean {
  return endsOn >= todayInPrague(now)
}

const DAY_MS = 86_400_000

// Term dates encode calendar days at UTC midnight. Stay instants first need conversion to Prague
// wall time. Before 06:00 the boundary is the previous day (D-235).
function nightBoundary(instant: Date): number {
  const wallTime = toPragueWallTime(instant)
  const day = Date.parse(wallTime.slice(0, 10))
  return wallTime.slice(11) < "06:00" ? day - DAY_MS : day
}

export function nightlyOccupancy(
  startsOn: Date,
  endsOn: Date,
  beds: number,
  stays: Stay[],
): NightlyOccupancy {
  if (!stays.length) return { beds, nights: [] }

  const start = startsOn.getTime()
  const count = (endsOn.getTime() - start) / DAY_MS
  // Record changes at the ends of each stay, then sweep the term once.
  const changes = new Array<number>(count + 1).fill(0)
  for (const { lateArrivalAt, earlyDepartureAt } of stays) {
    const from = lateArrivalAt ? Math.max(0, (nightBoundary(lateArrivalAt) - start) / DAY_MS) : 0
    const until = earlyDepartureAt
      ? Math.min(count, (nightBoundary(earlyDepartureAt) - start) / DAY_MS)
      : count
    if (from < until) {
      changes[from]++
      changes[until]--
    }
  }

  let occupied = 0
  const nights = Array.from({ length: count }, (_, index) => {
    const day = start + index * DAY_MS
    occupied += changes[index]
    return {
      startsOn: isoDate(new Date(day)),
      endsOn: isoDate(new Date(day + DAY_MS)),
      occupied,
    }
  })
  return { beds, nights }
}
