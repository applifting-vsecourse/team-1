import type { NightlyOccupancy } from "@/features/events/api/rooms"

type Night = NightlyOccupancy["rooms"][number]["nights"][number]
export type OccupancyPeriod = Night & { lastNight: string }

export function groupOccupancyPeriods(nights: readonly Night[]): OccupancyPeriod[] {
  const periods: OccupancyPeriod[] = []
  for (const night of nights) {
    const currentPeriod = periods.at(-1)
    // An arrival and a departure on the same night can leave the count unchanged.
    if (currentPeriod?.occupied === night.occupied && !night.changes.length) {
      currentPeriod.lastNight = night.startsOn
    } else {
      periods.push({ ...night, lastNight: night.startsOn })
    }
  }
  return periods
}
