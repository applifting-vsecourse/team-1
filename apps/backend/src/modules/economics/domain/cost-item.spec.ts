import { CostCategory } from "./cost-category"
import {
  checkCostItem,
  CostItem,
  costOverview,
  forecastAmount,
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
})

describe("planned amount and „Do výsledku“ (D-211)", () => {
  it("plans the amount of a fixed item", () => {
    expect(plannedAmount(item("rent", "venue", 45_000))).toBe(45_000)
  })

  it("counts the higher of the plan and the expenses", () => {
    expect(forecastAmount(45_000)).toBe(45_000)
    expect(forecastAmount(45_000, 20_000)).toBe(45_000)
    expect(forecastAmount(45_000, 51_000)).toBe(51_000)
    expect(forecastAmount(0, 300)).toBe(300)
  })
})

describe("cost overview", () => {
  const categories = [category("venue", 0), category("transport", 1), category("food", 2)]

  it("groups items in the order of the categories and hides empty ones", () => {
    const overview = costOverview(categories, [
      item("bus", "transport", 12_000),
      item("rent", "venue", 45_000),
      item("train", "transport", 0),
    ])

    expect(overview.categories.map((group) => group.category.id)).toEqual(["venue", "transport"])
    expect(overview.categories[1].items.map((row) => row.id)).toEqual(["bus", "train"])
    expect(overview.categories[1].forecast).toBe(12_000)
    expect(overview.itemCount).toBe(3)
    expect(overview.total).toEqual({ plan: 57_000, forecast: 57_000 })
  })

  it("recounts the groups and totals after an item changes its amount and category", () => {
    const rent = item("rent", "venue", 45_000)
    const changed = costOverview(categories, [rent, item("bus", "food", 15_000)])

    expect(changed.categories.map((group) => [group.category.id, group.forecast])).toEqual([
      ["venue", 45_000],
      ["food", 15_000],
    ])
    expect(changed.total).toEqual({ plan: 60_000, forecast: 60_000 })
  })

  it("is empty without items", () => {
    expect(costOverview(categories, [])).toEqual({
      itemCount: 0,
      categories: [],
      total: { plan: 0, forecast: 0 },
    })
  })
})

describe("the input of a fixed cost item", () => {
  const valid = { name: "  Autobus ", categoryId: "transport", amount: 0 }

  it("trims the name and takes an amount of zero or the largest one", () => {
    expect(checkCostItem(valid)).toEqual({ item: { ...valid, name: "Autobus" } })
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
  ])("rejects %j", (change, error) => {
    expect(checkCostItem({ ...valid, ...change })).toEqual({ error })
  })
})
