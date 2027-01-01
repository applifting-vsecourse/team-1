import { describe, expect, it } from "vitest"

import { openers, TOOLBAR_MENU } from "./cost-dialog"

describe("openers", () => {
  it("returns to the toolbar after an expense recorded from it", () => {
    expect(openers({ kind: "record", item: null, isFromToolbar: true })).toEqual([
      "[data-expense-toolbar]",
    ])
  })

  it("falls back to the group of expenses without an item", () => {
    expect(openers({ kind: "record", item: null })).toEqual([
      "[data-expense-unassigned-menu]",
      "[data-expense-unassigned]",
      "[data-expense-toolbar]",
    ])
  })

  it("has no opener to look for after adding an item", () => {
    expect(openers({ kind: "add" })).toEqual([])
  })

  it("returns to the reserve after its dialogs, or to the toolbar when it is gone", () => {
    const reserve = { id: "r1", amount: 1000 }
    expect(openers({ kind: "deleteReserve", reserve })).toEqual([
      "[data-reserve-menu]",
      TOOLBAR_MENU,
    ])
    expect(openers({ kind: "record", item: null, isFromReserve: true })).toEqual([
      "[data-reserve-record]",
      "[data-reserve-menu]",
    ])
  })
})
