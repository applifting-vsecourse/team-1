import { describe, expect, it } from "vitest"

import type { ApplicationCandidate } from "@/features/event-overview/api/bankStatements"
import {
  choiceOf,
  fallbackChoice,
  preselectedTermId,
} from "@/features/event-overview/lib/assignment"

describe("preselectedTermId", () => {
  const terms = [
    { termId: "t1", termNumber: 1 },
    { termId: "t2", termNumber: 2 },
  ]
  const application = { number: 12, terms }
  it("takes the only term, or the one the variable symbol of this application points to", () => {
    expect(preselectedTermId({ number: 34, terms: terms.slice(0, 1) }, "12002")).toBe("t1")
    expect(preselectedTermId(application, "12002")).toBe("t2")
  })
  it("chooses nothing otherwise", () => {
    expect(preselectedTermId(application, null)).toBeNull()
    expect(preselectedTermId(application, "12000")).toBeNull()
    expect(preselectedTermId(application, "12009")).toBeNull()
    expect(preselectedTermId(application, "abc")).toBeNull()
  })
  it("ignores the term of a symbol that belongs to another application", () => {
    expect(preselectedTermId({ number: 34, terms }, "12002")).toBeNull()
    expect(preselectedTermId({ number: 2, terms }, "12002")).toBeNull()
  })
})

describe("fallbackChoice", () => {
  const candidate = (id: string, number: number, termIds: string[]): ApplicationCandidate => ({
    id,
    number,
    firstName: "Eva",
    lastName: "Test",
    terms: termIds.map((termId, index) => ({
      termId,
      termNumber: index + 1,
      name: null,
      startsOn: "2027-07-01",
      endsOn: "2027-07-07",
      status: "CONFIRMED",
      owedCzk: 0,
      paidCzk: 0,
      afterPayment: null,
    })),
  })
  const first = candidate("a1", 23, ["t1", "t2"])
  const second = candidate("a2", 24, ["t3"])

  it("follows the symbol to its application and term", () => {
    expect(fallbackChoice([first, second], { applicationId: "a1", variableSymbol: "23002" })).toBe(
      choiceOf("a1", "t2"),
    )
  })

  it("takes the only application found with its only term", () => {
    expect(fallbackChoice([second], { applicationId: null, variableSymbol: null })).toBe(
      choiceOf("a2", "t3"),
    )
  })

  it("leaves the choice to the organizer when more were found", () => {
    expect(
      fallbackChoice([first, second], { applicationId: null, variableSymbol: null }),
    ).toBeNull()
  })
})
