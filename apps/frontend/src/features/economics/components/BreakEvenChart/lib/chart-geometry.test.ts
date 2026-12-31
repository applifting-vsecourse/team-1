import { describe, expect, it } from "vitest"

import {
  polylinePoints,
  xPosition,
  yPosition,
} from "@/features/economics/components/BreakEvenChart/lib/chart-geometry"

describe("chart geometry", () => {
  it("places values in the plot, with the amount axis growing upwards", () => {
    expect(xPosition(5, 20)).toBe("25%")
    expect(yPosition(250, 1000)).toBe("75%")
    expect(
      polylinePoints(
        [
          [0, 0],
          [10, 500],
        ],
        10,
        1000,
      ),
    ).toBe("0,1000 1000,500")
  })
})
