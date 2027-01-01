import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { PaymentTerm } from "@/features/event-overview/api/payments"
import { PaymentCorrectionPreview } from "@/features/event-overview/components/PaymentCorrection/PaymentCorrectionPreview"

const terms = [
  { termId: "t1", startsOn: "2027-07-12", endsOn: "2027-07-18" },
  { termId: "t2", startsOn: "2027-07-19", endsOn: "2027-07-25" },
] as PaymentTerm[]

function preview(
  originalAmount: number,
  owedCzk: number,
  changeCzk: number,
  targetTermId: string | undefined = "t1",
  originalTermId: string | null = "t1",
) {
  render(
    <PaymentCorrectionPreview
      amount={1500}
      termId={targetTermId}
      result={{
        amountOwedCzk: owedCzk,
        terms: [
          { termId: "t1", owedCzk, changeCzk },
          { termId: "t2", owedCzk: 0, changeCzk: -changeCzk },
        ],
      }}
      terms={terms}
      originalAmount={originalAmount}
      originalTerm={terms.find((term) => term.termId === originalTermId) ?? null}
      isUnchanged={false}
      isLoading={false}
    />,
  )
  return screen.getByText(/→|·/, { selector: "p" }).textContent.replace(/\u00a0/g, " ")
}

describe("PaymentCorrectionPreview", () => {
  it("replaces a single allocation with the renewed deadline only while the result is current", () => {
    const props = {
      amount: 1500,
      terms: terms.slice(0, 1),
      originalAmount: 2000,
      isUnchanged: false,
      isLoading: false,
    }
    const result = {
      amountOwedCzk: 500,
      terms: [
        {
          termId: "t1",
          owedCzk: 500,
          changeCzk: 500,
          allocatedCzk: 1500,
          newPaymentDueAt: "2027-01-09T23:59:00Z",
        },
      ],
    }
    const { rerender } = render(
      <PaymentCorrectionPreview
        {...props}
        result={result}
      />,
    )
    expect(screen.getByText("New due date: 10 Jan 2027")).toBeVisible()
    expect(screen.queryByRole("list")).toBeNull()
    rerender(
      <PaymentCorrectionPreview
        {...props}
        isLoading
      />,
    )
    expect(screen.getByText(/New due date/).parentElement).toHaveClass("invisible")
    rerender(
      <PaymentCorrectionPreview
        {...props}
        result={{ ...result, terms: [] }}
      />,
    )
    expect(screen.queryByText(/New due date/)).toBeNull()
  })

  it.each([
    [
      "payment with a debt",
      1000,
      2000,
      -500,
      "Payment: CZK 1,000 → CZK 1,500 · Term debt: CZK 2,000",
    ],
    [
      "refund with a debt",
      -1000,
      2000,
      500,
      "Refund: CZK 1,000 → CZK 1,500 · Term debt: CZK 2,000",
    ],
    [
      "payment with an overpayment",
      1000,
      -300,
      -500,
      "Payment CZK 1,000 → CZK 1,500. Overpayment for this term after correction: CZK 300.",
    ],
    [
      "refund with an overpayment",
      -1000,
      -300,
      500,
      "Refund CZK 1,000 → CZK 1,500. Overpayment for this term after correction: CZK 300.",
    ],
  ])("previews a %s", (_name, original, owed, change, text) => {
    expect(preview(original, owed, change)).toBe(text)
  })

  it.each([
    ["payment", 1000, 1000, "Debt 12–18 Jul: +CZK 1,000 · Debt 19–25 Jul: −CZK 1,500"],
    ["refund", -1000, -1000, "Debt 12–18 Jul: −CZK 1,000 · Debt 19–25 Jul: +CZK 1,500"],
  ])("keeps both directions when a %s moves to another term", (_name, original, change, text) => {
    expect(preview(original, 2000, change, "t2")).toBe(text)
  })

  it("previews a receipt without a term", () => {
    expect(preview(1000, 2000, -500, "t1", null)).toBe(
      "CZK 1,000 → CZK 1,500. Left to pay after correction: CZK 2,000.",
    )
  })
})
