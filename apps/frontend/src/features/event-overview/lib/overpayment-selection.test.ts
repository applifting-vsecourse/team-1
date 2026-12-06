import { describe, expect, it } from "vitest"

import type { Overpayment } from "@/features/event-overview/api/overpayments"

import { ALL_OVERPAYMENT_TERMS, selectOverpayments } from "./overpayment-selection"

const first: Overpayment = {
  applicationId: "a1",
  applicationNumber: 23,
  firstName: "Adam",
  lastName: "Dvořák",
  termId: "t1",
  termName: "Summer week",
  startsOn: "2027-07-01",
  endsOn: "2027-07-07",
  status: "CANCELLED",
  variableSymbol: "23001",
  summaryVariableSymbol: "23000",
  amountCzk: 700,
}
const second: Overpayment = {
  ...first,
  termId: "t2",
  termName: "Second week",
  variableSymbol: "23002",
  amountCzk: 1000,
}

describe("selectOverpayments", () => {
  it("intersects name or payment reference with term and keeps the event totals", () => {
    const selection = selectOverpayments([first, second], [], "dvorak 23000", "t2")
    expect(selection.matches).toEqual([second])
    expect(selection.isFiltered).toBe(true)
    expect(selection.total).toBe(1700)
    expect(selection.applicationCount).toBe(1)
    expect(selection.options.map(({ id }) => id)).toEqual(["t1", "t2"])
  })

  it("keeps configured terms even when they have no outstanding overpayments", () => {
    const term = { id: "t3", name: null, startsOn: "2027-07-15", endsOn: "2027-07-21" }
    const selection = selectOverpayments([first], [term], " ", ALL_OVERPAYMENT_TERMS)
    expect(selection.options[0]).toEqual(term)
    expect(selection.matches).toEqual([first])
    expect(selection.isFiltered).toBe(false)
  })
})
