import { describe, expect, it } from "vitest"

import { formatDate } from "@/lib/date"

import { formatWall } from "@/features/participant/lib/stay"

describe("formatWall", () => {
  it("shows the day and the time as they were entered", () => {
    expect(formatWall("Arrival", "2027-07-13T10:30", "at")).toBe(
      `Arrival ${formatDate("2027-07-13")} at 10:30`,
    )
  })
})
