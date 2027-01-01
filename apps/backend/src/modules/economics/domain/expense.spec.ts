import { CostCategory } from "./cost-category"
import { CostItem, costOverview, forecastChange, paidAmount } from "./cost-item"
import {
  checkExpense,
  drawPreviewError,
  Expense,
  expenseDraftReplayError,
  expenseEditError,
  expenseUpdate,
  expenseVersionError,
  MAX_EXPENSE_DESCRIPTION_LENGTH,
} from "./expense"

const category: CostCategory = { id: "all", defaultKey: null, name: "All", position: 0 }

const item = (
  id: string,
  amount: number,
  calculation: CostItem["calculation"] = "FIXED",
  quantity: number | null = null,
): CostItem => ({ id, categoryId: "all", name: id, calculation, amount, quantity, closedAt: null })

const day = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`)

const expense = (costItemId: string, amount: number): Expense => ({
  id: `${costItemId}-${amount}`,
  updatedAt: day("2026-11-20"),
  costItemId,
  amount,
  date: day("2026-11-20"),
  description: null,
  receipts: [],
  fromReserve: false,
})

describe("expenseEditError", () => {
  const ordinary = expense("bus", 80)
  const draw = { ...ordinary, fromReserve: true }
  const originalVersion = draw.updatedAt.toISOString()
  const original = {
    originalVersion,
    originalFromReserve: true,
    originalReserveId: "A",
    originalAmount: 80,
  }

  it.each([true, false])(
    "guards the funding source and permits an identical retry (original draw=%s)",
    (fromReserve) => {
      const current = fromReserve ? draw : ordinary
      const change = {
        ...current,
        originalVersion,
        fromReserve: !fromReserve,
        originalFromReserve: fromReserve,
        originalReserveId: fromReserve ? "A" : undefined,
        originalAmount: 80,
      }
      expect(expenseEditError(current, change, "A")).toBeNull()
      expect(expenseEditError({ ...change, updatedAt: day("2026-11-21") }, change, "A")).toBeNull()
      expect(expenseEditError(change, { ...change, description: "Different" }, "A")).toBe(
        "COST_EXPENSE_SOURCE_CHANGED",
      )
      expect(expenseEditError(current, { ...change, originalFromReserve: !fromReserve }, "A")).toBe(
        "COST_EXPENSE_SOURCE_CHANGED",
      )
    },
  )

  it("keeps ordinary edits compatible without letting them remove a new draw", () => {
    expect(expenseEditError(ordinary, { ...ordinary, amount: 25 })).toBeNull()
    expect(expenseEditError(ordinary, { ...ordinary, originalVersion: "stale", amount: 25 })).toBe(
      "COST_EXPENSE_CHANGED",
    )
    expect(expenseEditError(draw, ordinary, "A")).toBe("COST_EXPENSE_SOURCE_CHANGED")
  })

  it.each([false, true])(
    "checks the version for pending receipt writes even with identical fields (draw=%s)",
    (fromReserve) => {
      const current = fromReserve ? draw : ordinary
      const stale = {
        ...current,
        ...original,
        originalFromReserve: fromReserve,
        originalVersion: "old",
      }
      const file = { fileName: "fuel.png", contentType: "image/png", data: new Uint8Array() }
      const pending = { additions: [], removeIds: [], legacy: undefined }
      const addition = { ...pending, additions: [file] }
      expect(expenseEditError(current, stale, "A", pending)).toBeNull()
      expect(expenseEditError(current, stale, "A", addition)).toBe("COST_EXPENSE_CHANGED")
      expect(expenseEditError(current, { ...stale, originalVersion }, "A", addition)).toBeNull()
      expect(expenseEditError(current, stale, "A", { ...pending, legacy: file })).toBe(
        "COST_EXPENSE_CHANGED",
      )
      const removeIds = ["old"]
      expect(
        expenseEditError(current, { ...stale, removeReceiptIds: removeIds }, "A", {
          ...pending,
          removeIds,
        }),
      ).toBe("COST_EXPENSE_CHANGED")
    },
  )

  it.each([true, false])(
    "preserves corrected details when switching the source (draw=%s)",
    (fromReserve) => {
      const updated = {
        ...ordinary,
        fromReserve,
        date: day("2026-12-01"),
        description: "Bus",
        updatedAt: day("2026-12-02"),
      }
      const switchSource = {
        ...original,
        originalFromReserve: fromReserve,
        ...ordinary,
        fromReserve: !fromReserve,
      }
      expect(expenseEditError(updated, switchSource, "A")).toBe("COST_EXPENSE_CHANGED")
      expect(expenseEditError(updated, { ...switchSource, originalVersion: undefined }, "A")).toBe(
        "VALIDATION_FAILED",
      )
      expect(
        expenseEditError(
          updated,
          {
            ...switchSource,
            date: updated.date,
            description: updated.description,
            originalVersion: updated.updatedAt.toISOString(),
          },
          "A",
        ),
      ).toBeNull()
    },
  )

  it("checks the original reserve even when unchecking or reselecting the same expense", () => {
    for (const edit of [ordinary, draw]) {
      expect(expenseEditError(draw, { ...edit, ...original }, "B")).toBe(
        "COST_EXPENSE_SOURCE_CHANGED",
      )
      expect(
        expenseEditError(draw, { ...edit, ...original, originalReserveId: undefined }, "A"),
      ).toBe("VALIDATION_FAILED")
    }
  })

  it("protects a corrected amount while allowing an exact retry after a lost response", () => {
    const changed = { ...draw, amount: 150 }
    expect(expenseEditError(changed, { ...draw, ...original, description: "Fuel" }, "A")).toBe(
      "COST_EXPENSE_AMOUNT_CHANGED",
    )
    expect(expenseEditError(changed, { ...changed, ...original }, "A")).toBeNull()
    expect(
      expenseEditError(draw, { ...changed, ...original, originalAmount: undefined }, "A"),
    ).toBe("VALIDATION_FAILED")
    expect(
      expenseEditError(
        ordinary,
        { ...draw, originalVersion, originalFromReserve: false, originalAmount: 30 },
        "A",
      ),
    ).toBe("COST_EXPENSE_AMOUNT_CHANGED")
  })
})

describe("expense versions", () => {
  const current = expense("bus", 80)
  const version = current.updatedAt.toISOString()
  const pending = { additions: [], removeIds: [], legacy: undefined }

  it("only accepts confirmation for the displayed version", () => {
    expect(expenseVersionError(current, undefined)).toBe("VALIDATION_FAILED")
    expect(expenseVersionError(current, version)).toBeNull()
    expect(expenseVersionError(current, "stale")).toBe("COST_EXPENSE_CHANGED")
  })

  it("advances even within the same millisecond, including for a receipt change", () => {
    const edited = expenseUpdate(current, { ...current, amount: 150 }, pending, current.updatedAt)!
    const removed = expenseUpdate(
      edited,
      edited,
      { ...pending, removeIds: ["receipt"] },
      current.updatedAt,
    )!
    expect(edited.updatedAt.getTime()).toBe(current.updatedAt.getTime() + 1)
    expect(removed.updatedAt.getTime()).toBe(edited.updatedAt.getTime() + 1)
    expect(expenseVersionError(removed, version)).toBe("COST_EXPENSE_CHANGED")
  })

  it("does not bump the version for a replay with no pending writes", () => {
    expect(expenseUpdate(current, { ...current }, pending, day("2026-12-01"))).toBeNull()
  })
})

describe("drawPreviewError", () => {
  const reserve = { id: "reserve", amount: 100 }
  const preview = { reserveId: reserve.id, reserveBalance: 20 }

  it("requires the reserve and a signed whole-crown balance", () => {
    expect(drawPreviewError({ reserveBalance: 20 }, reserve, 80)).toBe("VALIDATION_FAILED")
    expect(drawPreviewError({ reserveId: reserve.id }, reserve, 80)).toBe("VALIDATION_FAILED")
    expect(drawPreviewError({ ...preview, reserveBalance: 20.5 }, reserve, 80)).toBe(
      "VALIDATION_FAILED",
    )
    expect(drawPreviewError({ ...preview, reserveBalance: 0 }, reserve, 100)).toBeNull()
    expect(drawPreviewError({ ...preview, reserveBalance: -20 }, reserve, 120)).toBeNull()
  })

  it("rejects a replaced reserve or a changed balance", () => {
    expect(drawPreviewError(preview, { ...reserve, id: "new" }, 80)).toBe("COST_RESERVE_CHANGED")
    expect(drawPreviewError(preview, reserve, 90)).toBe("COST_RESERVE_CHANGED")
  })

  it("adds an edited expense back only when it was already a draw", () => {
    expect(drawPreviewError(preview, reserve, 130, { fromReserve: true, amount: 50 })).toBeNull()
    expect(drawPreviewError(preview, reserve, 80, { fromReserve: false, amount: 50 })).toBeNull()
  })
})

describe("expenseDraftReplayError", () => {
  const existing = {
    ...expense("item", 120),
    receipts: [
      { id: "first", fileName: "a", contentType: "image/jpeg" },
      { id: "second", fileName: "b", contentType: "image/jpeg" },
    ],
  }
  const changes = {
    additions: existing.receipts.map((file) => ({ ...file, data: new Uint8Array() })),
    legacy: undefined,
    removeIds: [],
  }
  it("rejects a used draft whose expense is gone", () => {
    expect(expenseDraftReplayError(null, "item", existing, changes)).toBe("COST_EXPENSE_DELETED")
  })
  it("recognizes an exact replay including the receipt order", () => {
    expect(
      expenseDraftReplayError(
        existing,
        "item",
        { ...existing, date: new Date(existing.date) },
        changes,
      ),
    ).toBeNull()
    expect(
      expenseDraftReplayError(existing, "item", existing, {
        ...changes,
        additions: [...changes.additions].reverse(),
      }),
    ).toBe("COST_EXPENSE_ALREADY_RECORDED")
    expect(expenseDraftReplayError(existing, "item", existing, { ...changes, additions: [] })).toBe(
      "COST_EXPENSE_ALREADY_RECORDED",
    )
  })
  it("rejects a changed item, amount, funding source, description or day", () => {
    expect(expenseDraftReplayError(existing, null, existing, changes)).toBe(
      "COST_EXPENSE_ALREADY_RECORDED",
    )
    for (const edit of [
      { amount: 200 },
      { fromReserve: true },
      { description: "other" },
      { date: day("2026-11-21") },
    ]) {
      expect(expenseDraftReplayError(existing, "item", { ...existing, ...edit }, changes)).toBe(
        "COST_EXPENSE_ALREADY_RECORDED",
      )
    }
  })
})

const countedItem = (planned: number, ...amounts: number[]) =>
  costOverview(
    [category],
    [item("item", planned)],
    0,
    amounts.map((amount) => expense("item", amount)),
  ).categories[0].items[0]

describe("„Zaplaceno“ and „Do výsledku“ of an item with expenses (D-211)", () => {
  it("keeps the plan while the expenses are lower: 5 000 planned, 4 590 paid → 5 000", () => {
    expect(countedItem(5_000, 4_590)).toMatchObject({ plan: 5_000, paid: 4_590, forecast: 5_000 })
  })

  it("counts the expenses once they are higher: 180 000 planned, 186 000 paid → 186 000", () => {
    expect(countedItem(180_000, 96_000, 90_000)).toMatchObject({
      paid: 186_000,
      forecast: 186_000,
    })
  })

  it("adds up the control data of the story item by item", () => {
    const overview = costOverview(
      [category],
      [
        item("venue", 180_000),
        item("bus", 30_000),
        item("food", 2_090, "PER_PARTICIPANT"),
        item("lecturers", 6_000, "PER_COUNT", 8),
        item("icecream", 10, "PER_PARTICIPANT"),
      ],
      96,
      [
        expense("venue", 90_000),
        expense("bus", 10_000),
        expense("food", 95_000),
        expense("lecturers", 20_000),
      ],
    )

    expect(overview.total).toEqual({ plan: 459_600, paid: 215_000, forecast: 459_600 })
  })

  it("does not let an overspent item be hidden by another one that is under its plan", () => {
    const overview = costOverview([category], [item("a", 100), item("b", 100)], 0, [
      expense("a", 150),
      expense("b", 10),
    ])

    expect(overview.categories[0].forecast).toBe(250)
    expect(overview.total).toEqual({ plan: 200, paid: 160, forecast: 250 })
  })

  it("sums no expenses to nothing", () => {
    expect(paidAmount([])).toBe(0)
  })

  it.each([
    [180_000, 0, 96_000, 0],
    [180_000, 96_000, 90_000, 6_000],
    [180_000, 186_000, 1_000, 1_000],
    [0, 0, 500, 500],
  ])(
    "says how a new expense changes the costs (plan %i, paid %i, new %i → %i)",
    (plan, paidBefore, amount, change) => {
      expect(forecastChange(plan, paidBefore, amount)).toBe(change)
    },
  )
})

describe("checkExpense", () => {
  const today = day("2026-12-01")

  it("takes an amount alone: today's date and no description", () => {
    expect(checkExpense({ amount: 1 }, today)).toEqual({
      expense: { amount: 1, date: today, description: null, fromReserve: false },
    })
  })

  it("reads the date and trims the description", () => {
    expect(checkExpense({ amount: 90_000, date: "2028-02-29", description: "  Záloha " })).toEqual({
      expense: {
        amount: 90_000,
        date: day("2028-02-29"),
        description: "Záloha",
        fromReserve: false,
      },
    })
    expect(checkExpense({ amount: 1, description: "   " }, today)).toMatchObject({
      expense: { description: null },
    })
  })

  it.each([undefined, null, 0, -5, 10.5, "100", Number.NaN])("refuses the amount %s", (amount) => {
    expect(checkExpense({ amount }, today)).toEqual({ error: "COST_EXPENSE_AMOUNT_INVALID" })
  })

  it.each(["", "2026-02-29", "2026-13-01", "0000-01-01", "1. 12. 2026", "2026-12-01T10:00:00Z"])(
    "refuses the date %j",
    (date) => {
      expect(checkExpense({ amount: 1, date }, today)).toEqual({
        error: "COST_EXPENSE_DATE_INVALID",
      })
    },
  )

  it("requires the date when there is no default one, as for a change", () => {
    expect(checkExpense({ amount: 1 })).toEqual({ error: "COST_EXPENSE_DATE_INVALID" })
  })

  it("allows an amount of exactly 100 000 000 and refuses a crown more (D-265)", () => {
    expect(checkExpense({ amount: 100_000_000 }, today)).toHaveProperty("expense")
    expect(checkExpense({ amount: 100_000_001 }, today)).toEqual({
      error: "COST_EXPENSE_AMOUNT_TOO_HIGH",
    })
  })

  it("takes a draw from the reserve only when it is true (D-388)", () => {
    expect(checkExpense({ amount: 1, fromReserve: true }, today)).toMatchObject({
      expense: { fromReserve: true },
    })
    expect(checkExpense({ amount: 1 }, today)).toMatchObject({ expense: { fromReserve: false } })
  })

  it("refuses a description that is too long", () => {
    const description = "a".repeat(MAX_EXPENSE_DESCRIPTION_LENGTH + 1)
    expect(checkExpense({ amount: 1, description }, today)).toEqual({ error: "VALIDATION_FAILED" })
  })
})
