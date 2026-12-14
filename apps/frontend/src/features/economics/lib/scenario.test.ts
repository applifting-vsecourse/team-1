import { describe, expect, it } from "vitest"

import type { CostOverview } from "@/features/economics/api/costs"

import { breakEvenChart, defaultScenario, evaluateScenario, priceSliderMax } from "./scenario"
import { summerCamp } from "./scenario.fixture"

describe("scenario", () => {
  it("finds the control examples of the story (Letní kemp)", () => {
    expect(defaultScenario(summerCamp)).toEqual({ count: 96, price: 5200 })
    expect(evaluateScenario(summerCamp, { count: 96, price: 5200 })).toMatchObject({
      result: 39_600,
      breakEven: 84,
      margin: 12,
      difference: 0,
    })
    expect(evaluateScenario(summerCamp, { count: 76, price: 5200 })).toMatchObject({
      result: -22_400,
      margin: -8,
      difference: -62_000,
    })
    expect(evaluateScenario(summerCamp, { count: 96, price: 1500 })).toMatchObject({
      result: -315_600,
      breakEven: null,
      margin: null,
      difference: -355_200,
    })
  })

  it("gives no reserve where the costs are not covered at that count (D-335)", () => {
    const subsidised: CostOverview = {
      ...summerCamp,
      categories: [
        {
          ...summerCamp.categories[0]!,
          items: [
            {
              ...summerCamp.categories[0]!.items[0]!,
              calculation: "PER_PARTICIPANT",
              amount: 100,
              paid: 0,
              closed: false,
              forecast: 0,
            },
          ],
        },
      ],
      total: { ...summerCamp.total, forecast: 0 },
      result: { ...summerCamp.result, otherIncome: 1000 },
    }
    expect(evaluateScenario(subsidised, { count: 20, price: 0 })).toMatchObject({
      result: -1000,
      breakEven: 0,
      isCovered: false,
    })
    expect(evaluateScenario(subsidised, { count: 10, price: 0 })).toMatchObject({
      result: 0,
      isCovered: true,
    })
  })

  it("starts from the capacity without a confirmed participation (D-233)", () => {
    const before: CostOverview = { ...summerCamp, participantCount: 0 }
    expect(defaultScenario(before)).toEqual({ count: 120, price: 5200 })
    // The expectation counts the costs at the default count, so nothing differs from itself.
    expect(evaluateScenario(before, defaultScenario(before)).difference).toBe(0)
  })

  it("keeps what was paid for a closed item whatever the count (D-212)", () => {
    const closed: CostOverview = {
      ...summerCamp,
      categories: summerCamp.categories.map((category) => ({
        ...category,
        items: category.items.map((item) =>
          item.id === "food" ? { ...item, closed: true, forecast: item.paid } : item,
        ),
      })),
      total: { ...summerCamp.total, forecast: 459_600 - 200_640 + 95_000 },
    }
    // 76 × 5 200 − (180 000 + 30 000 + 95 000 + 48 000 + 760)
    expect(evaluateScenario(closed, { count: 76, price: 5200 }).result).toBe(41_440)
  })

  it("starts at price 0 without any term", () => {
    const estimate = { ...summerCamp.estimate, averagePrice: null, capacity: 0 }
    expect(defaultScenario({ ...summerCamp, participantCount: 0, estimate })).toEqual({
      count: 0,
      price: 0,
    })
  })

  it("stretches the price slider only for a dearer event", () => {
    expect(priceSliderMax(5200)).toBe(10_000)
    expect(priceSliderMax(12_400)).toBe(25_000)
  })

  it("draws costs with their bends and an axis that holds both markers", () => {
    const chart = breakEvenChart(summerCamp, { count: 76, price: 5200 }, 120)
    expect(chart).toMatchObject({
      breakEven: 84,
      xMax: 120,
      yMax: 624_000,
      yTicks: [0, 300_000, 600_000],
    })
    expect(chart.intersection).toBeCloseTo(258_000 / (5_200 - 2_100))
    // The food is already paid up to 95 000 Kč, so its cost grows only past 45.45 participants.
    expect(chart.costs.map(([count]) => count)).toEqual([0, 95_000 / 2090, 120])
    expect(chart.costs[0]).toEqual([0, 353_000])
    expect(breakEvenChart(summerCamp, { count: 150, price: 5200 }, 120).xMax).toBe(150)
    // A price barely over the unit costs pays far past the capacity.
    const late = breakEvenChart(summerCamp, { count: 76, price: 2200 }, 120)
    expect(late.xMax).toBe(late.breakEven)
    expect(breakEvenChart(summerCamp, { count: 76, price: 0 }, 120).breakEven).toBeNull()
  })

  it("draws a closed item as a constant, without a bend", () => {
    const closed: CostOverview = {
      ...summerCamp,
      categories: summerCamp.categories.map((category) => ({
        ...category,
        items: category.items.map((item) =>
          item.id === "food" ? { ...item, closed: true, forecast: item.paid } : item,
        ),
      })),
      total: { ...summerCamp.total, forecast: 353_960 },
    }
    // Only the 10 CZK ice cream still grows with the count.
    expect(breakEvenChart(closed, { count: 76, price: 5200 }, 120).costs).toEqual([
      [0, 353_000],
      [120, 354_200],
    ])
  })

  it("counts the other income into the scenario, like the result page does", () => {
    const funded: CostOverview = {
      ...summerCamp,
      result: { ...summerCamp.result, otherIncome: 20_000 },
    }
    // The same control numbers as the break-even test: 76 pays no more, 77 pays.
    expect(evaluateScenario(funded, { count: 77, price: 5200 })).toMatchObject({
      result: 77 * 5200 + 20_000 - 419_700,
      breakEven: 77,
    })
    expect(evaluateScenario(funded, { count: 76, price: 5200 }).result).toBeLessThan(0)
    // The expectation has the income too, so the difference does not move.
    expect(evaluateScenario(funded, { count: 96, price: 5200 }).difference).toBe(0)

    const chart = breakEvenChart(funded, { count: 76, price: 5200 }, 120)
    expect(chart).toMatchObject({ breakEven: 77, otherIncome: 20_000 })
    expect(chart.intersection).toBeCloseTo((258_000 - 20_000) / (5_200 - 2_100))
  })

  it("shows a break-even point of 0 when the other income covers the costs", () => {
    const covered: CostOverview = {
      ...summerCamp,
      result: { ...summerCamp.result, otherIncome: 1_000_000 },
    }
    const outcome = evaluateScenario(covered, { count: 96, price: 5200 })
    expect(outcome).toMatchObject({ breakEven: 0, margin: 96 })
    expect(breakEvenChart(covered, { count: 96, price: 5200 }, 120).intersection).toBe(0)
  })
})
