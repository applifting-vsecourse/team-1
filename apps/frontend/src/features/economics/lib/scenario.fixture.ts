import type { CostOverview } from "@/features/economics/api/costs"

const item = (
  id: string,
  calculation: CostOverview["categories"][number]["items"][number]["calculation"],
  amount: number,
  quantity: number | null,
  plan: number,
  paid: number,
) => ({
  id,
  name: id,
  calculation,
  amount,
  quantity,
  participantCount: calculation === "PER_PARTICIPANT" ? 96 : null,
  plan,
  paid,
  forecast: Math.max(plan, paid),
  closed: false,
  saved: 0,
  expenses: [],
})

/** „Letní kemp“ from the control data of the story #832. */
export const summerCamp: CostOverview = {
  itemCount: 5,
  participantCount: 96,
  categories: [
    {
      id: "c1",
      name: "Costs",
      plan: 459_600,
      paid: 215_000,
      forecast: 459_600,
      items: [
        item("site", "FIXED", 180_000, null, 180_000, 90_000),
        item("bus", "FIXED", 30_000, null, 30_000, 10_000),
        item("food", "PER_PARTICIPANT", 2090, null, 200_640, 95_000),
        item("lecturers", "PER_COUNT", 6000, 8, 48_000, 20_000),
        item("ice cream", "PER_PARTICIPANT", 10, null, 960, 0),
      ],
    },
  ],
  categorySummaries: [],
  unassignedExpenses: { categoryId: null, paid: 0, expenses: [] },
  total: { plan: 459_600, paid: 215_000, forecast: 459_600 },
  estimate: { averagePrice: 5200, priceSource: "PARTICIPATIONS", capacity: 120 },
  incomes: [],
  result: {
    otherIncome: 0,
    collected: 410_000,
    expectedIncome: 499_200,
    expectedBalance: 39_600,
    costs: 459_600,
    paid: 215_000,
    remaining: 244_600,
    balance: -49_600,
    overpayments: 0,
  },
}
