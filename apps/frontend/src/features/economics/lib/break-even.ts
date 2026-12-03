import type { CostOverview } from "@/features/economics/api/costs"

type Costs = Pick<CostOverview, "categories" | "total">

const perParticipant = ({ categories }: Costs) =>
  categories
    .flatMap((category) => category.items)
    .filter((item) => item.calculation === "PER_PARTICIPANT")

/**
 * „Náklady akce“ with `count` participants: only „price × participants“ items change, each still
 * counted by the higher of its plan and what is paid (D-211).
 * A closed item (D-212, US-821) must keep its `forecast` here once items can be closed.
 */
export const costsAt = (costs: Costs, count: number): number =>
  perParticipant(costs).reduce(
    (total, { amount, paid, forecast }) => total + Math.max(amount * count, paid) - forecast,
    costs.total.forecast,
  )

// Far above any count an event can reach.
const COUNT_LIMIT = 2 ** 40

/** The smallest count with count × price ≥ costs at that count; null when there is none. */
export function breakEvenCount(costs: Costs, price: number): number | null {
  const pays = (count: number) => count * price >= costsAt(costs, count)
  // Costs grow by at most the unit prices per participant. A lower price never catches up, even
  // when nothing would be lost with no participant at all; with any other, an event that pays at
  // some count pays at every higher one, so halving finds the first.
  const unitPrices = perParticipant(costs).reduce((total, item) => total + item.amount, 0)
  if (price < unitPrices) return null
  if (pays(0)) return 0
  if (!pays(COUNT_LIMIT)) return null
  let [low, high] = [0, COUNT_LIMIT]
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2)
    if (pays(middle)) high = middle
    else low = middle
  }
  return high
}
