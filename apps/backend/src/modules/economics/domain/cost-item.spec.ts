import { CostCategory } from "./cost-category"
import {
  checkCostItem,
  closingChange,
  CostItem,
  costOverview,
  forecastAmount,
  forecastChange,
  hasExactTotals,
  MAX_COST_AMOUNT_CZK,
  MAX_COST_NAME_LENGTH,
  plannedAmount,
} from "./cost-item"

const category = (id: string, position: number): CostCategory => ({
  id,
  defaultKey: null,
  name: id,
  position,
})

const item = (id: string, categoryId: string, amount: number): CostItem => ({
  id,
  categoryId,
  name: id,
  calculation: "FIXED",
  amount,
  quantity: null,
  closedAt: null,
})

const perParticipant = (id: string, categoryId: string, amount: number): CostItem => ({
  ...item(id, categoryId, amount),
  calculation: "PER_PARTICIPANT",
})

const perCount = (id: string, categoryId: string, amount: number, quantity: number): CostItem => ({
  ...item(id, categoryId, amount),
  calculation: "PER_COUNT",
  quantity,
})

describe("planned amount and „Do výsledku“ (D-211)", () => {
  it("plans the amount of a fixed item", () => {
    expect(plannedAmount(item("rent", "venue", 45_000), 96)).toBe(45_000)
  })

  it("plans the unit price for every participation, nothing without any (D-215)", () => {
    const food = perParticipant("food", "food", 2_090)

    expect(plannedAmount(food, 96)).toBe(200_640)
    expect(plannedAmount(food, 0)).toBe(0)
  })

  it("plans the unit price × the own quantity whatever the participations (D-217)", () => {
    const lecturers = perCount("lecturers", "people", 6_000, 8)

    expect(plannedAmount(lecturers, 0)).toBe(48_000)
    expect(plannedAmount(lecturers, 96)).toBe(48_000)
    expect(plannedAmount(perCount("none", "people", 6_000, 0), 96)).toBe(0)
  })

  it("counts the higher of the plan and the expenses", () => {
    expect(forecastAmount(45_000)).toBe(45_000)
    expect(forecastAmount(45_000, 20_000)).toBe(45_000)
    expect(forecastAmount(45_000, 51_000)).toBe(51_000)
    expect(forecastAmount(0, 300)).toBe(300)
  })
})

describe("a closed item (D-212)", () => {
  const closedAt = new Date("2026-12-01T10:00:00.000Z")
  const overviewOf = (planned: number, ...paid: number[]) =>
    costOverview(
      [category("a", 0)],
      [{ ...item("x", "a", planned), closedAt }],
      0,
      paid.map((amount) => ({
        id: `e${amount}`,
        costItemId: "x",
        amount,
        date: closedAt,
        updatedAt: closedAt,
        receipts: [],
        fromReserve: false,
        description: null,
      })),
    )

  it("counts only what was paid and shows the saving: plan 5 000, paid 4 590", () => {
    const [counted] = overviewOf(5000, 4590).categories[0].items
    expect(counted).toMatchObject({ plan: 5000, paid: 4590, forecast: 4590, saved: 410 })
  })

  it("counts 0 CZK when nothing was paid", () => {
    const { categories, total } = overviewOf(5000)
    expect(categories[0].items[0]).toMatchObject({ forecast: 0, saved: 410 + 4590 })
    expect(total).toEqual({ plan: 5000, paid: 0, forecast: 0 })
  })

  it("saves nothing when the payments reach or pass the plan", () => {
    expect(overviewOf(5000, 5000).categories[0].items[0]).toMatchObject({
      forecast: 5000,
      saved: 0,
    })
    expect(overviewOf(5000, 6000).categories[0].items[0]).toMatchObject({
      forecast: 6000,
      saved: 0,
    })
  })

  it("an open item keeps the higher of the plan and the payments and saves nothing", () => {
    const [counted] = costOverview([category("a", 0)], [item("x", "a", 5000)], 0, [
      {
        id: "e",
        costItemId: "x",
        amount: 4590,
        date: closedAt,
        updatedAt: closedAt,
        receipts: [],
        fromReserve: false,
        description: null,
      },
    ]).categories[0].items
    expect(counted).toMatchObject({ forecast: 5000, saved: 0 })
  })

  it("is counted item by item in the totals next to an open one", () => {
    const { total } = costOverview(
      [category("a", 0)],
      [{ ...item("x", "a", 5000), closedAt }, item("y", "a", 1000)],
      0,
      [
        {
          id: "e",
          costItemId: "x",
          amount: 4590,
          date: closedAt,
          updatedAt: closedAt,
          receipts: [],
          fromReserve: false,
          description: null,
        },
      ],
    )
    expect(total).toEqual({ plan: 6000, paid: 4590, forecast: 5590 })
  })

  it("a new expense of a closed item changes the costs by its whole amount", () => {
    expect(forecastChange(5000, 4590, 100, true)).toBe(100)
  })

  it("changes the forecast of an item or reserve only by the unused amount on a transition", () => {
    expect(closingChange(100, 80, false, true)).toBe(-20)
    expect(closingChange(100, 80, true, false)).toBe(20)
    expect(closingChange(100, 80, false, false)).toBe(0)
    expect(closingChange(100, 80, true, true)).toBe(0)
    expect(closingChange(100, 120, false, true)).toBe(0)
    expect(closingChange(100, 120, true, false)).toBe(0)
  })
})

describe("cost overview", () => {
  const categories = [category("venue", 0), category("transport", 1), category("food", 2)]

  it("groups items in the order of the categories and hides empty ones", () => {
    const overview = costOverview(
      categories,
      [
        item("bus", "transport", 12_000),
        item("rent", "venue", 45_000),
        item("train", "transport", 0),
      ],
      0,
    )

    expect(overview.categories.map((group) => group.category.id)).toEqual(["venue", "transport"])
    expect(overview.categories[1].items.map((row) => row.id)).toEqual(["bus", "train"])
    expect(overview.categories[1]).toMatchObject({ plan: 12_000, paid: 0, forecast: 12_000 })
    expect(overview.itemCount).toBe(3)
    expect(overview.total).toEqual({ plan: 57_000, paid: 0, forecast: 57_000 })
  })

  it("recounts the groups and totals after an item changes its amount and category", () => {
    const rent = item("rent", "venue", 45_000)
    const changed = costOverview(categories, [rent, item("bus", "food", 15_000)], 0)

    expect(changed.categories.map((group) => [group.category.id, group.forecast])).toEqual([
      ["venue", 45_000],
      ["food", 15_000],
    ])
    expect(changed.total).toEqual({ plan: 60_000, paid: 0, forecast: 60_000 })
  })

  it("adds up the calculated plans item by item (D-211)", () => {
    const overview = costOverview(
      categories,
      [
        item("rent", "venue", 45_000),
        perParticipant("meals", "food", 100),
        perCount("snacks", "food", 50, 4),
      ],
      3,
    )

    expect(overview.participantCount).toBe(3)
    expect(overview.categories[1].items.map((row) => [row.plan, row.forecast])).toEqual([
      [300, 300],
      [200, 200],
    ])
    expect(overview.categories[1].forecast).toBe(500)
    expect(overview.total).toEqual({ plan: 45_500, paid: 0, forecast: 45_500 })
  })

  it.each([
    { otherItems: [], otherPlan: 0 },
    { otherItems: [item("materials", "other", 500)], otherPlan: 500 },
  ])(
    "includes unassigned expenses in Other and the event total with a plan of $otherPlan in Other",
    ({ otherItems, otherPlan }) => {
      const other = { ...category("other", 3), name: "Custom name", defaultKey: "OTHER" } as const
      const expense = {
        amount: 1250,
        date: new Date("2026-11-22"),
        updatedAt: new Date("2026-11-22"),
        receipts: [],
        fromReserve: false,
        description: null,
      }
      const unassigned = { ...expense, id: "supplies", costItemId: null }
      const attached = { ...expense, id: "deposit", costItemId: "rent" }
      const overview = costOverview(
        [...categories, other],
        [item("rent", "venue", 5000), ...otherItems],
        0,
        [unassigned, attached],
      )

      expect(overview.unassignedExpenses).toEqual({
        categoryId: other.id,
        paid: 1250,
        expenses: [unassigned],
      })
      expect(overview.categories.find(({ category }) => category.id === other.id)).toMatchObject({
        category: other,
        plan: otherPlan,
        paid: 1250,
        forecast: otherPlan + 1250,
        items: otherItems,
      })
      expect(overview.total).toEqual({
        plan: 5000 + otherPlan,
        paid: 2500,
        forecast: 6250 + otherPlan,
      })
    },
  )

  it("sums up categories with costs, unassigned expenses in Other (D-229)", () => {
    const other = { ...category("other", 3), defaultKey: "OTHER" } as const
    const expense = {
      date: new Date("2026-11-22"),
      updatedAt: new Date("2026-11-22"),
      receipts: [],
      fromReserve: false,
      description: null,
    }
    const overview = costOverview(
      [...categories, other],
      [
        item("rent", "venue", 5000),
        item("camp", "venue", 1000),
        item("bus", "transport", 300),
        item("free", "food", 0),
      ],
      0,
      [
        { ...expense, id: "deposit", costItemId: "rent", amount: 2000 },
        { ...expense, id: "over", costItemId: "bus", amount: 400 },
        { ...expense, id: "supplies", costItemId: null, amount: 1250 },
      ],
    )

    expect(
      overview.categorySummaries.map((row) => [row.category.id, row.forecast, row.paid]),
    ).toEqual([
      ["venue", 6000, 2000],
      ["transport", 400, 400],
      ["other", 1250, 1250],
    ])
  })

  it.each([
    { items: [], plan: 0 },
    { items: [item("rent", "venue", 5000)], plan: 5000 },
  ])(
    "includes unassigned expenses in paid and forecast with a plan of $plan",
    ({ items, plan }) => {
      const overview = costOverview(categories, items, 0, [
        {
          id: "supplies",
          costItemId: null,
          amount: 1250,
          date: new Date("2026-11-22"),
          updatedAt: new Date("2026-11-22"),
          receipts: [],
          fromReserve: false,
          description: null,
        },
      ])

      expect(overview.itemCount).toBe(items.length)
      expect(overview.hasUnassignedExpenses).toBe(true)
      expect(overview.total).toEqual({ plan, paid: 1250, forecast: plan + 1250 })
    },
  )

  it("is empty without items", () => {
    expect(costOverview(categories, [], 0)).toEqual({
      participantCount: 0,
      itemCount: 0,
      hasUnassignedExpenses: false,
      reserve: null,
      reserveSummary: null,
      categories: [],
      categorySummaries: [],
      unassignedExpenses: { categoryId: null, paid: 0, expenses: [] },
      total: { plan: 0, paid: 0, forecast: 0 },
    })
  })
})

describe("the input of a cost item", () => {
  const valid = {
    name: "  Autobus ",
    categoryId: "transport",
    calculation: "FIXED" as const,
    amount: 0,
  }

  it("trims the name and takes an amount of zero or the largest one", () => {
    expect(checkCostItem(valid)).toEqual({
      item: { ...valid, name: "Autobus", quantity: null },
    })
    expect(checkCostItem({ ...valid, amount: 100_000_000 })).toHaveProperty("item")
    expect(checkCostItem({ ...valid, name: ` ${"a".repeat(200)} ` })).toHaveProperty("item")
  })

  it.each([
    [{ name: "   " }, "COST_ITEM_NAME_REQUIRED"],
    [{ name: undefined }, "COST_ITEM_NAME_REQUIRED"],
    [{ categoryId: "" }, "COST_ITEM_CATEGORY_REQUIRED"],
    [{ categoryId: undefined }, "COST_ITEM_CATEGORY_REQUIRED"],
    [{ amount: -1 }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: 1.5 }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: "100" }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: undefined }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: MAX_COST_AMOUNT_CZK + 1 }, "COST_ITEM_AMOUNT_TOO_HIGH"],
    [{ name: "a".repeat(MAX_COST_NAME_LENGTH + 1) }, "VALIDATION_FAILED"],
    [{ calculation: undefined }, "VALIDATION_FAILED"],
    [{ calculation: "PER_PARTICIPANT" as const, amount: -1 }, "COST_ITEM_AMOUNT_INVALID"],
    [{ calculation: "PER_COUNT" as const }, "COST_ITEM_QUANTITY_INVALID"],
    [{ calculation: "PER_COUNT" as const, quantity: null }, "COST_ITEM_QUANTITY_INVALID"],
    [{ calculation: "PER_COUNT" as const, quantity: -1 }, "COST_ITEM_QUANTITY_INVALID"],
    [{ calculation: "PER_COUNT" as const, quantity: 1.5 }, "COST_ITEM_QUANTITY_INVALID"],
    [{ calculation: "PER_COUNT" as const, quantity: "8" }, "COST_ITEM_QUANTITY_INVALID"],
    [{ calculation: "PER_COUNT" as const, quantity: 100_001 }, "COST_ITEM_QUANTITY_TOO_HIGH"],
    [
      { calculation: "PER_COUNT" as const, amount: 0, quantity: 2_147_483_648 },
      "COST_ITEM_QUANTITY_TOO_HIGH",
    ],
  ])("rejects %j", (change, error) => {
    expect(checkCostItem({ ...valid, ...change })).toEqual({ error })
  })

  it("takes a whole quantity of zero or more for price × quantity", () => {
    for (const quantity of [0, 8, 100_000]) {
      expect(checkCostItem({ ...valid, calculation: "PER_COUNT", quantity })).toMatchObject({
        item: { calculation: "PER_COUNT", quantity },
      })
    }
  })

  it.each(["FIXED", "PER_PARTICIPANT"] as const)("drops a quantity sent with %s", (calculation) => {
    expect(checkCostItem({ ...valid, calculation, quantity: 8 })).toMatchObject({
      item: { calculation, quantity: null },
    })
  })
})

describe("exact totals of an event", () => {
  it.each([
    [900, perCount("count", "people", MAX_COST_AMOUNT_CZK, 100_000)],
    // Counted with the technical maximum of a million participations.
    [90, perParticipant("each", "food", MAX_COST_AMOUNT_CZK)],
  ])("allows %i of the largest items and not one more", (count, largest) => {
    const items = Array.from({ length: count }, () => largest)

    expect(hasExactTotals(items, null, [])).toBe(true)
    expect(hasExactTotals([...items, largest], null, [])).toBe(false)
  })

  const nearLimit = [
    ...Array.from({ length: 900 }, (_, i) =>
      perCount(String(i), "people", MAX_COST_AMOUNT_CZK, 100_000),
    ),
    perCount("last", "people", 71_992_547, 100_000),
  ]

  it("counts the reserve up to the last safe crown of the plan, even when closed", () => {
    expect(hasExactTotals(nearLimit, { amount: 40_991 }, [])).toBe(true)
    expect(hasExactTotals(nearLimit, { amount: 40_992, closedAt: new Date() }, [])).toBe(false)
  })

  it("counts a linked draw only against the reserve and includes ordinary item overpayments", () => {
    const items = [...nearLimit, item("bus", "transport", 30_000)]
    const draw = { costItemId: "bus", fromReserve: true, amount: 10_991 }
    const paid = { costItemId: "bus", fromReserve: false, amount: 30_000 }
    const reserve = { amount: 10_989 }
    expect(hasExactTotals(items, reserve, [draw, paid])).toBe(true)
    expect(hasExactTotals(items, reserve, [draw, { ...paid, amount: 30_001 }])).toBe(false)
    expect(hasExactTotals(items, reserve, [{ ...draw, amount: 10_992 }])).toBe(false)
  })

  it("counts only paid amounts of closed rows in the forecast", () => {
    const closedAt = new Date()
    const items = [...nearLimit, { ...item("bus", "transport", 30_000), closedAt }]
    const reserve = { amount: 10_991, closedAt }
    const paid = [
      { costItemId: "bus", fromReserve: false, amount: 10_000 },
      { costItemId: null, fromReserve: true, amount: 991 },
      { costItemId: null, fromReserve: false, amount: 30_000 },
    ]
    expect(hasExactTotals(items, reserve, paid)).toBe(true)
    expect(hasExactTotals(items, reserve, [...paid, { ...paid[0], amount: 1 }])).toBe(false)
  })
})

// The frontend recounts the costs at another count itself (features/economics/lib/break-even.ts);
// its test expects these same numbers.
describe("costs at another count of participants", () => {
  const items = [
    item("venue", "a", 180_000),
    item("transport", "a", 30_000),
    perParticipant("food", "a", 2090),
    item("staff", "a", 48_000),
    perParticipant("badges", "a", 10),
  ]
  const paid = { venue: 90_000, transport: 10_000, food: 95_000, staff: 20_000 }
  const expenses = Object.entries(paid).map(([costItemId, amount]) => ({
    id: costItemId,
    costItemId,
    amount,
    date: new Date("2027-01-01"),
    updatedAt: new Date("2027-01-01"),
    receipts: [],
    fromReserve: false,
    description: null,
  }))

  it.each([
    [96, 459_600],
    [84, 434_400],
    [10, 353_100],
    // Around the break-even point with other income of 20 000 at 5 200 a participant.
    [77, 419_700],
    [76, 417_600],
  ])("are the same for %i participants as in the frontend", (count, costs) => {
    expect(costOverview([category("a", 0)], items, count, expenses).total.forecast).toBe(costs)
  })
})
