import { describe, expect, it } from "vitest"

import type {
  MyApplication,
  ParticipantChangeOptions,
} from "@/features/participant/api/applications"
import { termSelection } from "@/features/participant/components/ParticipantTermChange/lib/term-selection"

const term = (id: string, isSelected: boolean) => ({
  id,
  name: id,
  startsOn: "2027-07-04",
  endsOn: "2027-07-10",
  priceCzk: 4500,
  owedAfterChangeCzk: 0,
  paidCzk: 0,
  owedBeforeCancellationCzk: 0,
  owedAfterCancellationCzk: 0,
  overpaymentAfterCancellationCzk: 0,
  selected: isSelected,
  canReplace: true,
})

const options: ParticipantChangeOptions = {
  canChangeImmediately: true,
  terms: [term("old", true), term("t1", true), term("t2", true), term("t3", false)],
}

const application: MyApplication = {
  id: "a1",
  eventName: "Camp",
  firstName: "Jana",
  lastName: "Nováková",
  code: "LK-1",
  variableSymbol: "1000",
  canSimulatePayment: false,
  simulatedPayments: [],
  modules: { payments: true, documentsLogistics: true, economics: true },
  terms: ["old", "t1", "t2"].map((termId) => ({
    termId,
    name: termId,
    startsOn: "2027-07-04",
    endsOn: "2027-07-10",
    status: termId === "old" ? ("ARCHIVED" as const) : ("CONFIRMED" as const),
    priceCzk: 4500,
    transportOffered: false,
    transportDecided: false,
    termEditable: true,
  })),
  paymentStatus: "UNPAID",
  amountDueCzk: 9000,
  amountPaidCzk: 0,
  amountOwedCzk: 9000,
  paymentDetails: null,
  organizationContact: { name: "Org", email: null, phone: null },
  mealsDecided: false,
  mealsEditable: false,
  healthDecided: false,
}

const choose = (mode: "change" | "cancel", cancelId = "all") =>
  termSelection({
    mode,
    application,
    options,
    sourceId: "t2",
    targetId: undefined,
    cancelId,
  })

describe("termSelection", () => {
  it("swaps the chosen term for the first free one and keeps the archived one", () => {
    expect(choose("change")).toMatchObject({
      selectedIds: ["old", "t1", "t3"],
      removedStatuses: [{ termId: "t2", status: "CONFIRMED" }],
    })
  })

  it("cancels one term or all of them, never the archived one", () => {
    expect(choose("cancel", "t1").selectedIds).toEqual(["old", "t2"])
    expect(choose("cancel")).toMatchObject({
      selectedIds: ["old"],
      hasRemovedBed: true,
      canSubmit: true,
    })
  })
})
