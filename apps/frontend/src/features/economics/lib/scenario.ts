import type { CostOverview } from "@/features/economics/api/costs"
import { breakEvenCount, costsAt } from "@/features/economics/lib/break-even"

/** What the organizer tries out in „Co kdyby“; nothing of it is stored. */
export type Scenario = { count: number; price: number }

/**
 * Confirmed and archived participations (D-215), without them the capacity of all terms (D-233);
 * the average price (D-216), 0 without any term.
 */
export const defaultScenario = ({ participantCount, estimate }: CostOverview): Scenario => ({
  count: participantCount || estimate.capacity,
  price: estimate.averagePrice ?? 0,
})

/** count × price − costs at that count. */
export const scenarioResult = (overview: CostOverview, { count, price }: Scenario): number =>
  count * price - costsAt(overview, count)

export function evaluateScenario(overview: CostOverview, scenario: Scenario) {
  const expected = defaultScenario(overview)
  const result = scenarioResult(overview, scenario)
  const breakEven = breakEvenCount(overview, scenario.price)
  return {
    result,
    breakEven,
    /** Reserve when 0 or more, otherwise how many are missing; null when it never pays. */
    margin: breakEven === null ? null : scenario.count - breakEven,
    expected,
    difference: result - scenarioResult(overview, expected),
  }
}

/** The end of the price slider: 10 000 Kč, further only for an event that is dearer. */
export const priceSliderMax = (defaultPrice: number): number =>
  defaultPrice <= 10_000 ? 10_000 : Math.ceil((defaultPrice * 2) / 1000) * 1000
