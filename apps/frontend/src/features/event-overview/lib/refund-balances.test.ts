import { describe, expect, it } from "vitest"

import { contextBalances } from "./refund-balances"

const opened = { overpaymentCzk: 0, retainedCzk: 2000 }
const moved = { overpaymentCzk: 500, retainedCzk: 1500 }
const base = { opened, split: null, limit: null, isOutdated: false, hasProblem: false }

describe("contextBalances", () => {
  it.each([
    ["the opened balances before anything is previewed", {}, opened],
    ["nothing once they are outdated", { isOutdated: true }, null],
    ["the balances of the limit, also with an unchanged sum", { limit: moved }, moved],
    ["the limit even when the opened ones are outdated", { limit: moved, isOutdated: true }, moved],
    ["the kept amount of a split without an overpayment", { split: opened }, opened],
    ["nothing next to a split line that has both", { split: moved }, null],
    ["nothing after a failure", { limit: moved, hasProblem: true }, null],
    ["nothing next to a limit that is the kept amount alone", { limit: opened }, null],
    ["the split read after a refused write", { split: opened, hasProblem: true }, opened],
  ])("shows %s", (_, state, expected) => {
    expect(contextBalances({ ...base, ...state })).toEqual(expected)
  })
})
