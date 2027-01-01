import { describe, expect, it } from "vitest"

import type { NightlyStayChange } from "@/features/events/api/rooms"
import { groupOccupancyPeriods } from "@/features/events/components/NightlyView/lib/nightly-occupancy-periods"

const night = (day: number, occupied: number, changes: NightlyStayChange[] = []) => ({
  startsOn: `2027-07-${day}`,
  occupied,
  changes,
})

describe("groupOccupancyPeriods", () => {
  it("uses the last night in each range, including at the end of the term", () => {
    expect(groupOccupancyPeriods([night(10, 0), night(11, 0), night(12, 1), night(13, 1)])).toEqual(
      [
        { ...night(10, 0), lastNight: "2027-07-11" },
        { ...night(12, 1), lastNight: "2027-07-13" },
      ],
    )
  })

  it("starts a new period on a change even when arrival and departure cancel out", () => {
    const changes: NightlyStayChange[] = [
      { id: "a1", firstName: "Eva", lastName: "Horáková", kind: "arrival" },
      { id: "a2", firstName: "Petr", lastName: "Malý", kind: "departure" },
    ]
    expect(groupOccupancyPeriods([night(10, 2), night(11, 2, changes), night(12, 2)])).toEqual([
      { ...night(10, 2), lastNight: "2027-07-10" },
      { ...night(11, 2, changes), lastNight: "2027-07-12" },
    ])
  })
})
