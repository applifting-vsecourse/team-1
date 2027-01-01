import { describe, expect, it } from "vitest"

import { breakEvenCount, costsAt } from "./break-even"

type Item = [
  calculation: "FIXED" | "PER_PARTICIPANT",
  amount: number,
  plan: number,
  paid?: number,
  closed?: boolean,
]

const costs = (...rows: Item[]) => {
  const items = rows.map(([calculation, amount, plan, paid = 0, isClosed = false]) => ({
    calculation,
    amount,
    paid,
    closed: isClosed,
    forecast: isClosed ? paid : Math.max(plan, paid),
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

// The reserve is one fixed amount inside the costs of the event (D-388), so only the point moves.
describe("break-even with a budget reserve", () => {
  const reserved = {
    ...summer,
    total: { forecast: summer.total.forecast + 20_000 },
  } as typeof summer

  it("keeps the reserve in the costs at any count", () => {
    expect(costsAt(reserved, 96)).toBe(479_600)
    expect(costsAt(reserved, 84)).toBe(454_400)
  })

  it("keeps the last safe crown when a reserve and a paid participant item fill the budget", () => {
    const paid = costs(["PER_PARTICIPANT", 1, 1, 1_000_000])
    const fixed = 900 * 100_000_000 * 100_000 + 71_992_537 * 100_000
    const total = { ...paid.total, forecast: fixed + paid.total.forecast + 40_991 }
    expect(total.forecast).toBe(Number.MAX_SAFE_INTEGER)
    expect(costsAt({ ...paid, total }, 1)).toBe(total.forecast)
  })

  it("moves the break-even point from 84 to 90 participants", () => {
    expect(breakEvenCount(summer, 5200)).toBe(84)
    expect(breakEvenCount(reserved, 5200)).toBe(90)
  })
})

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

  // The backend's spec of costs at another count expects the same numbers around this point.
  it("lowers the break-even point by the other income", () => {
    expect(costsAt(summer, 77)).toBe(419_700)
    expect(costsAt(summer, 76)).toBe(417_600)
    expect(breakEvenCount(summer, 5200, 20_000)).toBe(77)
    expect(breakEvenCount(summer, 5200, 0)).toBe(84)
  })

  it("is 0 when the other income covers the costs, whatever the price (D-335)", () => {
    expect(breakEvenCount(summer, 5200, 1_000_000)).toBe(0)
    expect(breakEvenCount(summer, 1500, 1_000_000)).toBe(0)
    expect(breakEvenCount(summer, 1500, 10_000)).toBeNull()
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

  it("keeps what a closed price × participants item paid, whatever the count (D-212)", () => {
    const closed = costs(["FIXED", 1000, 1000], ["PER_PARTICIPANT", 500, 5000, 600, true])

    expect(costsAt(closed, 0)).toBe(1600)
    expect(costsAt(closed, 100)).toBe(1600)
    // Its unit price above the price does not keep the event from paying for itself.
    expect(breakEvenCount(closed, 400)).toBe(4)
  })

  it("is 0 without costs", () => {
    expect(breakEvenCount(costs(), 5200)).toBe(0)
  })

  it("counts with what is already paid when the price only equals the unit price", () => {
    const prepaid = costs(["PER_PARTICIPANT", 100, 0, 1000])
    expect(breakEvenCount(prepaid, 100)).toBe(10)
    expect(breakEvenCount(prepaid, 99)).toBeNull()
  })

  it("finds the point while what is paid still holds the costs flat, below the unit price", () => {
    // 10 people: income 900 + 100 = costs 1000 (the paid amount); above that every one loses 10.
    const prepaid = costs(["PER_PARTICIPANT", 100, 0, 1000])
    expect(breakEvenCount(prepaid, 90, 100)).toBe(10)
    expect(breakEvenCount(prepaid, 90, 99)).toBeNull()
    expect(breakEvenCount(prepaid, 90)).toBeNull()
  })
})
