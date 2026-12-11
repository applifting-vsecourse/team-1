import type { CostOverview } from "@/features/economics/api/costs"
import {
  breakEvenCount,
  costsAt,
  isOverCapacity,
  perParticipant,
} from "@/features/economics/lib/break-even"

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

/** count × price + other income − costs at that count. */
export const scenarioResult = (overview: CostOverview, { count, price }: Scenario): number =>
  count * price + overview.result.otherIncome - costsAt(overview, count)

export function evaluateScenario(overview: CostOverview, scenario: Scenario) {
  const expected = defaultScenario(overview)
  const result = scenarioResult(overview, scenario)
  const breakEven = breakEvenCount(overview, scenario.price, overview.result.otherIncome)
  return {
    result,
    breakEven,
    /** The capacity the break-even point does not fit in, else null. */
    exceededCapacity:
      breakEven !== null && isOverCapacity(breakEven, overview.estimate.capacity)
        ? overview.estimate.capacity
        : null,
    /** Reserve when 0 or more, otherwise how many are missing; null when it never pays. */
    margin: breakEven === null ? null : scenario.count - breakEven,
    /** A reserve is only a reserve while the costs are covered at this very count. */
    isCovered: result >= 0,
    expected,
    difference: result - scenarioResult(overview, expected),
  }
}

/** The end of the price slider: 10 000 Kč, further only for an event that is dearer. */
export const priceSliderMax = (defaultPrice: number): number =>
  defaultPrice <= 10_000 ? 10_000 : Math.ceil((defaultPrice * 2) / 1000) * 1000

/** The lowest of 1, 2, 2.5, 3, 4 or 5 × 10ⁿ steps that still fits twice under the top. */
const gridStep = (top: number): number => {
  const magnitude = 10 ** Math.floor(Math.log10(top / 2))
  return [5, 4, 3, 2.5, 2, 1].map((k) => k * magnitude).find((step) => step * 2 <= top) ?? magnitude
}

function breakEvenIntersection(
  costs: readonly (readonly [count: number, amount: number])[],
  price: number,
  breakEven: number | null,
  otherIncome: number,
) {
  if (breakEven === null || breakEven === 0) return breakEven

  // The crossing can occur between integers or on either side of a bend in costs.
  const rightIndex = costs.findIndex(
    ([count, amount], index) => index > 0 && count * price + otherIncome >= amount,
  )
  // At extreme counts, the plotted amounts can lose precision before the integer estimate does.
  if (rightIndex < 0) return breakEven

  const [leftCount, leftCost] = costs[rightIndex - 1]!
  const [rightCount, rightCost] = costs[rightIndex]!
  const shortfall = leftCost - leftCount * price - otherIncome
  const surplus = rightCount * price + otherIncome - rightCost
  if (shortfall <= 0) return leftCount
  return leftCount + ((rightCount - leftCount) * shortfall) / (shortfall + surplus)
}

/** What „Kdy se akce zaplatí“ draws: both lines from no participant to the end of the axis. */
export function breakEvenChart(overview: CostOverview, scenario: Scenario, countMax: number) {
  const { otherIncome } = overview.result
  const breakEven = breakEvenCount(overview, scenario.price, otherIncome)
  // The chosen count and the break-even point are always on the chart.
  const xMax = Math.max(countMax, scenario.count, breakEven ?? 0)
  // Costs bend where a „price × participants“ item outgrows what is already paid.
  const bends = perParticipant(overview)
    .map((item) => item.paid / item.amount)
    .filter((count) => count > 0 && count < xMax)
  const costs = [0, ...bends.sort((a, b) => a - b), xMax].map(
    (count) => [count, costsAt(overview, count)] as const,
  )
  // Scaled to at least the expected price, so a lower price visibly flattens the revenue line.
  const topPrice = Math.max(scenario.price, defaultScenario(overview).price)
  const yMax = Math.max(xMax * topPrice + otherIncome, ...costs.map(([, value]) => value), 1)
  const step = gridStep(yMax)
  const intersection = breakEvenIntersection(costs, scenario.price, breakEven, otherIncome)
  return { breakEven, intersection, xMax, yMax, costs, otherIncome, yTicks: [0, step, 2 * step] }
}
