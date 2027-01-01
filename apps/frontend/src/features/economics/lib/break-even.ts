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
    // Holding both values in the sum briefly can round away a crown near MAX_SAFE_INTEGER.
    (total, { amount, paid, forecast }) => total - forecast + Math.max(amount * count, paid),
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
  // Without other income a lower price never catches up, not even with nothing lost at 0.
  if (gain < 0 && otherIncome <= 0) return null
  // `costsAt(count) − count × price` taken apart: with huge counts the difference of the two large
  // numbers would lose crowns, while here the parts that cancel out are never added up.
  const fixed = items.reduce(
    (total, item) => total - item.forecast,
    costs.total.forecast - otherIncome,
  )
  // Income minus costs at `count`, as the parts that remain after the ones that cancel out.
  const balance = (count: number) =>
    gain * count -
    items.reduce((total, item) => total + Math.max(item.paid - item.amount * count, 0), fixed)
  const pays = (count: number) => balance(count) >= 0
  // Nobody needed: the other income alone covers the costs, whatever the price (D-335).
  if (pays(0)) return 0
  // The balance is concave: costs only bend upwards. With a price below the unit prices it still
  // rises while what is already paid holds the costs flat, so the best count is at such a bend.
  let top = Number.MAX_SAFE_INTEGER
  if (gain < 0) {
    const bends = items
      .map((item) => item.paid / item.amount)
      .filter((count) => Number.isFinite(count) && count > 0)
      .flatMap((count) => [Math.floor(count), Math.ceil(count)])
    top = bends.reduce((best, count) => (balance(count) > balance(best) ? count : best), 0)
  }
  // The missing amount never grows up to `top`, so halving finds the first count that pays.
  if (!pays(top)) return null
  let [low, high] = [0, top]
  while (high - low > 1) {
    const middle = low + Math.floor((high - low) / 2)
    if (pays(middle)) high = middle
    else low = middle
  }
  return high
}
