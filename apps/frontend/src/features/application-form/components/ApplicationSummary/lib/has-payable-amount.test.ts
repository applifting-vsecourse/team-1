import { describe, expect, it } from "vitest"

import type { SubmittedApplication } from "@/features/application-form/api/submissionStatus"
import { hasPayableAmount } from "@/features/application-form/components/ApplicationSummary/lib/has-payable-amount"

const application = (payableCzk: number | null): SubmittedApplication => ({
  id: "a1",
  firstName: "Jana",
  lastName: "Nováková",
  code: "LK-1",
  variableSymbol: "1000",
  terms: [],
  paymentStatus: "UNPAID",
  payment:
    payableCzk === null
      ? null
      : {
          bankAccount: "123456789/0800",
          summary: { variableSymbol: "1000", payableCzk },
          terms: [],
        },
})

describe("hasPayableAmount", () => {
  it("is true only while something is left to pay", () => {
    expect(hasPayableAmount(application(100))).toBe(true)
    expect(hasPayableAmount(application(0))).toBe(false)
    expect(hasPayableAmount(application(null))).toBe(false)
  })
})
