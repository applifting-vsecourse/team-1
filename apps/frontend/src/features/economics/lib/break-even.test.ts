import { describe, expect, it } from "vitest"

import { breakEvenCount, costsAt } from "./break-even"

type Item = [calculation: "FIXED" | "PER_PARTICIPANT", amount: number, plan: number, paid?: number]

const costs = (...rows: Item[]) => {
  const items = rows.map(([calculation, amount, plan, paid = 0]) => ({
    calculation,
    amount,
    paid,
    forecast: Math.max(plan, paid),
  }))
  return {
    categories: [{ items }],
    total: { forecast: items.reduce((total, item) => total + item.forecast, 0) },
  } as unknown as Parameters<typeof costsAt>[0]
}

const summer = costs(
  ["FIXED", 180_000, 180_000, 90_000],
  ["FIXED", 30_000, 30_000, 10_000],
  ["PER_PARTICIPANT", 2090, 200_640, 95_000],
  ["FIXED", 48_000, 48_000, 20_000],
  ["PER_PARTICIPANT", 10, 960],
)

describe("break-even", () => {
  it("recounts only the price × participants items", () => {
    expect(costsAt(summer, 96)).toBe(459_600)
    expect(costsAt(summer, 84)).toBe(434_400)
    // Below what is already paid for the food, the paid amount stays (D-211).
    expect(costsAt(summer, 10)).toBe(180_000 + 30_000 + 95_000 + 48_000 + 100)
  })

  it("finds the control examples of the story", () => {
    expect(breakEvenCount(summer, 5200)).toBe(84)
    const winter = costs(
      ["FIXED", 150_000, 150_000],
      ["FIXED", 24_000, 24_000],
      ["PER_PARTICIPANT", 1800, 0],
      ["FIXED", 30_000, 30_000],
    )
    expect(breakEvenCount(winter, 4900)).toBe(66)
  })

  it("says null when the price never pays the event", () => {
    expect(breakEvenCount(summer, 1500)).toBeNull()
    expect(breakEvenCount(costs(["FIXED", 100, 100]), 0)).toBeNull()
    // No fixed costs: nothing is lost with nobody, but every participant adds to the loss.
    expect(breakEvenCount(costs(["PER_PARTICIPANT", 200, 0]), 100)).toBeNull()
  })

  it("keeps a single fixed crown when the price only equals the unit price", () => {
    const even = costs(["FIXED", 1, 1], ["PER_PARTICIPANT", 10_000, 0])
    expect(breakEvenCount(even, 10_000)).toBeNull()
    expect(breakEvenCount(even, 10_001)).toBe(1)
  })

  it("is 0 without costs", () => {
    expect(breakEvenCount(costs(), 5200)).toBe(0)
  })

  it("counts with what is already paid when the price only equals the unit price", () => {
    const prepaid = costs(["PER_PARTICIPANT", 100, 0, 1000])
    expect(breakEvenCount(prepaid, 100)).toBe(10)
    expect(breakEvenCount(prepaid, 99)).toBeNull()
  })
})
