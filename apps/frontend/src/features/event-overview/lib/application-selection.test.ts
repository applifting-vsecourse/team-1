import i18n from "i18next"
import { describe, expect, it } from "vitest"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import {
  bulkEvaluationMessage,
  selectApplications,
} from "@/features/event-overview/lib/application-selection"

const application = (id: string): ListedApplication => ({
  id,
  firstName: "Eva",
  lastName: "Test",
  birthDate: "2010-01-01",
  gender: "FEMALE",
  individualAccommodation: false,
  email: "eva@example.com",
  phone: null,
  variableSymbol: "1000",
  submittedAt: "2027-01-01T10:00:00.000Z",
  amountDueCzk: 0,
  amountPaidCzk: 0,
  amountOwedCzk: 0,
  amountOverpaidCzk: 0,
  paymentStatus: "NOTHING_DUE",
  terms: [],
})
const shown = [application("a1"), application("a2")]
const ids = (applications: ListedApplication[]) => applications.map(({ id }) => id)

describe("selectApplications", () => {
  it("counts only the selected applications the filter shows", () => {
    const { selected, isAllSelected } = selectApplications(shown, new Set(["a2", "hidden"]), true)
    expect(ids(selected)).toEqual(["a2"])
    expect(isAllSelected).toBe(false)
  })

  it("knows when all shown applications are selected, but not of an empty list", () => {
    expect(selectApplications(shown, new Set(["a1", "a2"]), true).isAllSelected).toBe(true)
    expect(selectApplications([], new Set(), true).isAllSelected).toBe(false)
  })

  it("selects nothing without one term to decide in", () => {
    expect(selectApplications(shown, new Set(["a1"]), false).selected).toEqual([])
  })
})

describe("bulkEvaluationMessage", () => {
  const t = i18n.getFixedT("en", "eventOverview")
  const result = { confirmed: [], waitlisted: [], rejected: [], unchanged: [] }

  it("says only that nothing changed when nothing did", () => {
    expect(bulkEvaluationMessage({ ...result, unchanged: ["a1"] }, t)).toEqual({
      title: t("bulk.doneUnchanged", { count: 1 }),
    })
  })

  it("sums up the confirmed and the rest", () => {
    const message = bulkEvaluationMessage({ ...result, confirmed: ["a1"], rejected: ["a2"] }, t)
    expect(message.title).toBe(t("bulkEvaluation.doneTitle", { count: 2 }))
    expect(message.description).toContain(t("bulkEvaluation.doneRejected", { count: 1 }))
  })
})
