import type { CostOverview } from "@/features/economics/api/costs"

// Mirrors `plannedAmount` and `forecastAmount` of the backend's economics domain (cost-item.ts):
// change them together. Both test suites check the same control numbers.
type Costs = Pick<CostOverview, "categories" | "total">

// A closed item counts what was paid whatever the count (D-212), so it is not recalculated.
export const perParticipant = ({ categories }: Costs) =>
  categories
    .flatMap((category) => category.items)
    .filter((item) => item.calculation === "PER_PARTICIPANT" && !item.closed)

/**
 * „Náklady akce“ with `count` participants: only „price × participants“ items change, each still
 * counted by the higher of its plan and what is paid (D-211).
 */
export const costsAt = (costs: Costs, count: number): number =>
  perParticipant(costs).reduce(
    (total, { amount, paid, forecast }) => total + Math.max(amount * count, paid) - forecast,
    costs.total.forecast,
  )

/** No rooms set up = no capacity to compare with. */
export const isOverCapacity = (count: number, capacity: number): boolean =>
  capacity > 0 && count > capacity

/**
 * The smallest count with count × price + other income ≥ costs at that count; null when there is
 * none.
 */
export function breakEvenCount(costs: Costs, price: number, otherIncome = 0): number | null {
  const items = perParticipant(costs)
  // Costs grow by at most the unit prices per participant.
  const gain = price - items.reduce((total, item) => total + item.amount, 0)
  // A lower price never catches up, even when nothing would be lost with no participant at all.
  // Other income that covers the costs outright is the one case that still answers 0 (D-335).
  if (gain < 0 && otherIncome <= 0) return null
  // `costsAt(count) − count × price` taken apart: with huge counts the difference of the two large
  // numbers would lose crowns, while here the parts that cancel out are never added up.
  const fixed = items.reduce(
    (total, item) => total - item.forecast,
    costs.total.forecast - otherIncome,
  )
  const pays = (count: number) =>
    gain * count >=
    items.reduce((total, item) => total + Math.max(item.paid - item.amount * count, 0), fixed)
  // Nobody needed: the other income alone covers the costs, whatever the price (D-335).
  if (pays(0)) return 0
  // Covered only by the other income, and every participant would add to the loss.
  if (gain < 0) return null
  // The missing amount never grows with the count, so halving finds the first that pays.
  if (!pays(Number.MAX_SAFE_INTEGER)) return null
  let [low, high] = [0, Number.MAX_SAFE_INTEGER]
  while (high - low > 1) {
    const middle = low + Math.floor((high - low) / 2)
    if (pays(middle)) high = middle
    else low = middle
  }
  return high
}
