import { describe, expect, it } from "vitest"

import type { CostOverview } from "@/features/economics/api/costs"

import { defaultScenario, evaluateScenario, priceSliderMax } from "./scenario"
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

  it("starts from the capacity without a confirmed participation (D-233)", () => {
    const before: CostOverview = { ...summerCamp, participantCount: 0 }
    expect(defaultScenario(before)).toEqual({ count: 120, price: 5200 })
    // The expectation counts the costs at the default count, so nothing differs from itself.
    expect(evaluateScenario(before, defaultScenario(before)).difference).toBe(0)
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
})
