import { CostCategory } from "./cost-category"
import { CostItem, costOverview } from "./cost-item"
import { Expense } from "./expense"
import {
  checkDraw,
  checkReserve,
  MAX_RESERVE_AMOUNT_CZK,
  Reserve,
  reserveClosingChange,
  reserveDeletionError,
  reserveSaveError,
} from "./reserve"

const category = (id: string, position: number): CostCategory => ({
  id,
  defaultKey: null,
  name: id,
  position,
})

const item = (
  id: string,
  categoryId: string,
  amount: number,
  closedAt: Date | null = null,
): CostItem => ({
  id,
  categoryId,
  name: id,
  calculation: "FIXED",
  amount,
  quantity: null,
  closedAt,
})

const expense = (
  id: string,
  costItemId: string | null,
  amount: number,
  fromReserve = false,
): Expense => ({
  id,
  costItemId,
  amount,
  date: new Date("2026-11-20"),
  description: null,
  fromReserve,
  receipts: [],
})

const reserve = (amount: number, closedAt: Date | null = null): Reserve => ({
  id: "reserve",
  amount,
  closedAt,
})

const categories = [category("transport", 0), category("food", 1)]
const items = [item("bus", "transport", 30_000), item("meals", "food", 10_000)]

describe("budget reserve (D-388)", () => {
  it("is not there without a reserve", () => {
    const overview = costOverview(categories, items, 0, [], null)

    expect(overview.reserve).toBeNull()
    expect(overview.reserveSummary).toBeNull()
    expect(overview.total).toEqual({ plan: 40_000, paid: 0, forecast: 40_000 })
  })

  it("plans its amount into the costs of the event", () => {
    const overview = costOverview(categories, items, 0, [], reserve(20_000))

    expect(overview.reserve).toMatchObject({
      plan: 20_000,
      paid: 0,
      forecast: 20_000,
      remaining: 20_000,
      overdrawn: 0,
      closed: false,
    })
    expect(overview.total).toEqual({ plan: 60_000, paid: 0, forecast: 60_000 })
  })

  it("counts a draw once: in the reserve, not in its item nor in the costs again", () => {
    const draw = expense("draw", "bus", 4750, true)
    const overview = costOverview(categories, items, 0, [draw], reserve(20_000))

    expect(overview.reserve).toMatchObject({ paid: 4750, forecast: 20_000, remaining: 15_250 })
    const bus = overview.categories[0].items[0]
    expect(bus).toMatchObject({ paid: 0, forecast: 30_000, expenses: [] })
    expect(overview.total).toEqual({ plan: 60_000, paid: 4750, forecast: 60_000 })
  })

  it("keeps an expense of the same item that is not from the reserve in the item", () => {
    const own = expense("own", "bus", 4000)
    const overview = costOverview(categories, items, 0, [own], reserve(20_000))

    expect(overview.categories[0].items[0]).toMatchObject({ paid: 4000, expenses: [own] })
    expect(overview.reserve).toMatchObject({ paid: 0, expenses: [] })
  })

  it("counts a draw without an item in the reserve, not among the unassigned expenses", () => {
    const draw = expense("draw", null, 6000, true)
    const overview = costOverview(categories, items, 0, [draw], reserve(20_000))

    expect(overview.hasUnassignedExpenses).toBe(false)
    expect(overview.unassignedExpenses.paid).toBe(0)
    expect(overview.reserve).toMatchObject({ paid: 6000, expenses: [draw] })
  })

  it("is overdrawn by what the draws exceed: 24 750 of 20 000", () => {
    const draws = [expense("a", "bus", 4750, true), expense("b", null, 20_000, true)]
    const overview = costOverview(categories, items, 0, draws, reserve(20_000))

    expect(overview.reserve).toMatchObject({
      paid: 24_750,
      forecast: 24_750,
      remaining: 0,
      overdrawn: 4750,
    })
    expect(overview.total.forecast).toBe(40_000 + 24_750)
  })

  it("counts only the draws once it is closed, 0 CZK without any (D-212)", () => {
    const closed = reserve(20_000, new Date("2026-12-01"))

    const none = costOverview(categories, items, 0, [], closed)
    expect(none.reserve).toMatchObject({ forecast: 0, saved: 20_000, closed: true })
    expect(none.total.forecast).toBe(40_000)

    const drawn = costOverview(categories, items, 0, [expense("a", null, 5000, true)], closed)
    expect(drawn.reserve).toMatchObject({ forecast: 5000, saved: 15_000 })
    expect(drawn.total.forecast).toBe(45_000)
  })

  it("adds the draws for an item to its category and leaves the rest as the reserve row", () => {
    const draws = [expense("a", "bus", 4750, true), expense("b", null, 1000, true)]
    const overview = costOverview(categories, items, 0, draws, reserve(20_000))

    const forecasts = Object.fromEntries(
      overview.categorySummaries.map(({ category: { id }, forecast }) => [id, forecast]),
    )
    expect(forecasts).toEqual({ transport: 34_750, food: 10_000 })
    expect(overview.reserveSummary).toEqual({ forecast: 15_250, paid: 1000 })
    // Nothing is counted twice: the rows add up to the costs of the event.
    const rows =
      overview.categorySummaries.reduce((sum, { forecast }) => sum + forecast, 0) +
      (overview.reserveSummary?.forecast ?? 0)
    expect(rows).toBe(overview.total.forecast)
  })

  it("keeps the rows adding up when the draws exceed the reserve", () => {
    const draws = [expense("a", "bus", 4750, true), expense("b", null, 20_000, true)]
    const overview = costOverview(categories, items, 0, draws, reserve(20_000))

    expect(overview.reserveSummary).toEqual({ forecast: 20_000, paid: 20_000 })
    const rows =
      overview.categorySummaries.reduce((sum, { forecast }) => sum + forecast, 0) +
      (overview.reserveSummary?.forecast ?? 0)
    expect(rows).toBe(overview.total.forecast)
  })

  it("hides the reserve row when nothing of it is left to show", () => {
    const overview = costOverview(
      categories,
      items,
      0,
      [expense("a", "bus", 5000, true)],
      reserve(5000),
    )

    expect(overview.reserveSummary).toBeNull()
    expect(overview.categorySummaries[0]).toMatchObject({ forecast: 35_000 })
  })
})

describe("the amount of the reserve", () => {
  it.each([0, 1, 20_000, MAX_RESERVE_AMOUNT_CZK])("takes %i", (amount) => {
    expect(checkReserve({ amount })).toEqual({ amount })
  })

  it.each([-1, 1.5, "100", null, undefined, Number.NaN])("rejects %p", (amount) => {
    expect(checkReserve({ amount })).toEqual({ error: "COST_RESERVE_AMOUNT_INVALID" })
  })

  it("rejects more than the limit", () => {
    expect(checkReserve({ amount: MAX_RESERVE_AMOUNT_CZK + 1 })).toEqual({
      error: "COST_RESERVE_AMOUNT_TOO_HIGH",
    })
  })
})

describe("changing a reserve and its draws (D-396)", () => {
  it("only creates a missing reserve and edits the original open reserve", () => {
    const open = reserve(100)
    expect(reserveSaveError(null)).toBeNull()
    expect(reserveSaveError(open)).toBe("COST_RESERVE_CHANGED")
    expect(reserveSaveError(open, open.id)).toBeNull()
    expect(reserveSaveError(null, open.id)).toBe("FORBIDDEN")
    expect(reserveSaveError(open, "removed")).toBe("FORBIDDEN")
    expect(reserveSaveError(reserve(100, new Date()), open.id)).toBe("COST_RESERVE_CLOSED")
  })

  it("changes costs only by the unused amount and only on a transition", () => {
    const open = reserve(100)
    const closed = reserve(100, new Date())
    expect(reserveClosingChange(open, 80, true)).toBe(-20)
    expect(reserveClosingChange(closed, 80, false)).toBe(20)
    expect(reserveClosingChange(open, 80, false)).toBe(0)
    expect(reserveClosingChange(closed, 80, true)).toBe(0)
    expect(reserveClosingChange(open, 120, true)).toBe(0)
    expect(reserveClosingChange(closed, 120, false)).toBe(0)
  })

  it("allows deletion only before any draws or after all of them have been removed", () => {
    expect(reserveDeletionError(0)).toBeNull()
    expect(reserveDeletionError(1)).toBe("COST_RESERVE_HAS_EXPENSES")
  })

  it("requires an open reserve to write a draw", () => {
    const open = reserve(0)
    const closed = reserve(10_000, new Date("2026-12-01"))
    expect(checkDraw(null)).toEqual({ error: "COST_EXPENSE_RESERVE_MISSING" })
    expect(checkDraw(open)).toEqual({ reserve: open })
    expect(checkDraw(closed)).toEqual({ error: "COST_RESERVE_CLOSED" })
  })
})
