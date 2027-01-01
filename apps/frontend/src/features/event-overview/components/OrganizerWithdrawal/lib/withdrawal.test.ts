import { describe, expect, it } from "vitest"

import type { WithdrawnTerm } from "@/features/event-overview/api/termWithdrawal"
import { hasNoBedImpact } from "@/features/event-overview/components/OrganizerWithdrawal/lib/withdrawal"

const waitlisted: WithdrawnTerm = {
  termId: "t1",
  status: "WAITLISTED",
  isWithdrawn: true,
  hasFinancialImpact: false,
  paidCzk: 0,
  debtCzk: 0,
  overpaymentCzk: 0,
  substitute: null,
}

describe("hasNoBedImpact", () => {
  it("is true only for a single term without money", () => {
    expect(hasNoBedImpact([waitlisted])).toBe(true)
    expect(hasNoBedImpact([{ ...waitlisted, paidCzk: 500 }])).toBe(false)
    expect(hasNoBedImpact([{ ...waitlisted, hasFinancialImpact: true }])).toBe(false)
    expect(hasNoBedImpact([waitlisted, { ...waitlisted, termId: "t2" }])).toBe(false)
    expect(hasNoBedImpact([])).toBe(false)
  })
})
