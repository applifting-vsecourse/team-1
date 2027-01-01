import { describe, expect, it } from "vitest"

import type { MyApplication, MyApplicationTerm } from "@/features/participant/api/applications"
import {
  groupByEvent,
  isCancelled,
  isPast,
} from "@/features/participant/components/ApplicationGroups/lib/application-groups"

const term = (
  startsOn: string,
  endsOn: string,
  status: MyApplicationTerm["status"] = "CONFIRMED",
): MyApplicationTerm => ({
  termId: startsOn,
  name: startsOn,
  startsOn,
  endsOn,
  status,
  priceCzk: 100,
  transportOffered: false,
  transportDecided: false,
  termEditable: true,
})

const application = (
  id: string,
  eventId: string | undefined,
  terms: MyApplicationTerm[],
): MyApplication => ({
  id,
  eventId,
  eventName: "Camp",
  firstName: "Jana",
  lastName: "Nováková",
  code: id,
  variableSymbol: "1000",
  canSimulatePayment: false,
  simulatedPayments: [],
  modules: { payments: true, documentsLogistics: true, economics: true },
  terms,
  paymentStatus: "UNPAID",
  amountDueCzk: 100,
  amountOwedCzk: 100,
  amountPaidCzk: 0,
  paymentDetails: null,
  organizationContact: { name: "Org", email: null, phone: null },
  mealsDecided: false,
  mealsEditable: false,
  healthDecided: false,
})

describe("groupByEvent", () => {
  it("keeps the order and spans the days of all terms", () => {
    const groups = groupByEvent([
      application("a", "e1", [term("2027-07-11", "2027-07-17")]),
      application("b", undefined, [term("2027-08-01", "2027-08-07")]),
      application("c", "e1", [term("2027-07-04", "2027-07-10")]),
    ])
    expect(groups.map((group) => [group.id, group.applications.map(({ id }) => id)])).toEqual([
      ["e1", ["a", "c"]],
      ["b", ["b"]],
    ])
    expect(groups[0]).toMatchObject({ startsOn: "2027-07-04", endsOn: "2027-07-17" })
  })
})

describe("isPast and isCancelled", () => {
  it("need every term to be over or cancelled", () => {
    const mixed = application("a", "e1", [
      term("2027-07-04", "2027-07-10", "CANCELLED"),
      term("2027-07-11", "2027-07-17"),
    ])
    expect(isPast(mixed, "2027-07-12")).toBe(false)
    expect(isPast(mixed, "2027-07-18")).toBe(true)
    expect(isCancelled(mixed)).toBe(false)
  })
})
