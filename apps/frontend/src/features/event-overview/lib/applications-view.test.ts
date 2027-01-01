import { describe, expect, it } from "vitest"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import { applicationsView } from "@/features/event-overview/lib/applications-view"

const term = (id: string): TermOccupancy => ({
  id,
  name: null,
  startsOn: "2027-07-01",
  endsOn: "2027-07-07",
  roomMode: "SHARED",
  roomCount: 1,
  capacity: 10,
  confirmed: 0,
  free: 10,
  waitlisted: 0,
  byGender: null,
})
const one = [term("t1")]
const two = [term("t1"), term("t2")]

describe("applicationsView", () => {
  it("decides in bulk only in the queue, on the filtered term or the only one", () => {
    expect(applicationsView({ status: "TO_EVALUATE", term: "t2" }, two, false).bulkTerm?.id).toBe(
      "t2",
    )
    expect(applicationsView({ status: "TO_EVALUATE" }, one, false).bulkTerm?.id).toBe("t1")
    expect(applicationsView({ status: "TO_EVALUATE" }, two, false).bulkTerm).toBeUndefined()
    expect(applicationsView({ term: "t1" }, two, false).bulkTerm).toBeUndefined()
  })

  it("fills freed beds only in the waitlist", () => {
    const view = applicationsView({ status: "WAITLISTED" }, one, false)
    expect(view.substituteTerm?.id).toBe("t1")
    expect(view.bulkTerm).toBeUndefined()
  })

  it("explains the capacity of a filtered term in an automatic event", () => {
    expect(applicationsView({ term: "t1" }, two, true).automaticTerm?.id).toBe("t1")
    expect(applicationsView({ term: "t1" }, two, false).automaticTerm).toBeUndefined()
    expect(
      applicationsView({ term: "t1", status: "CONFIRMED" }, two, true).automaticTerm,
    ).toBeUndefined()
  })

  it("keeps the status of a view when the filters are cleared", () => {
    const queue = applicationsView({ status: "TO_EVALUATE" }, two, false)
    expect(queue).toMatchObject({ hasFilters: true, hasRemovableFilters: false })
    expect(queue.clearedFilters).toEqual({ status: "TO_EVALUATE" })
    const confirmed = applicationsView({ status: "CONFIRMED" }, two, false)
    expect(confirmed.hasRemovableFilters).toBe(true)
    expect(confirmed.clearedFilters).toEqual({})
  })

  it("knows when only individual accommodation is filtered", () => {
    expect(applicationsView({ accommodation: "INDIVIDUAL" }, two, false).isOnlyIndividual).toBe(
      true,
    )
    expect(
      applicationsView({ accommodation: "INDIVIDUAL", q: "eva" }, two, false).isOnlyIndividual,
    ).toBe(false)
  })
})
