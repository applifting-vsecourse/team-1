import { describe, expect, it } from "vitest"

import { openers } from "./cost-dialog"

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
})
