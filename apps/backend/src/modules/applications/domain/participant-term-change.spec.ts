import {
  cancellationPaymentImpact,
  matchesTermChangePreview,
  participantChangeAllowed,
} from "./participant-term-change"

describe("participant change approval boundary (Prague calendar day)", () => {
  const beforeMidnight = new Date("2027-06-30T21:59:59Z")
  const midnight = new Date("2027-06-30T22:00:00Z")
  const start = new Date("2027-07-01T00:00:00Z")

  it("allows immediate changes with no date", () => {
    expect(participantChangeAllowed(null, midnight)).toBe(true)
  })

  it("allows changes through the preceding Prague day", () => {
    expect(participantChangeAllowed(start, beforeMidnight)).toBe(true)
  })

  it("requires approval from midnight in Prague on the start date", () => {
    expect(participantChangeAllowed(start, midnight)).toBe(false)
  })
})

describe("matching a term change preview", () => {
  const first = { termId: "t1", status: "CONFIRMED" } as const
  const second = { termId: "t2", status: "WAITLISTED" } as const
  const preview = { expectedOutcomes: [second], expectedRemovedTerms: [first] }
  const state = { added: [second], removed: [first] }

  it("matches the outcome of each new term independently of order", () => {
    const addition = { expectedOutcomes: [first, second] }
    expect(matchesTermChangePreview(addition, { added: [second, first], removed: [] })).toBe(true)
    expect(matchesTermChangePreview(preview, state)).toBe(true)
  })

  it("allows a standalone cancellation without a replacement preview", () => {
    expect(matchesTermChangePreview({}, { added: [], removed: [first] })).toBe(true)
  })

  it("rejects a missing, extra or changed outcome in either direction", () => {
    const confirmed = { ...second, status: "CONFIRMED" } as const
    const other = { ...second, termId: "t3" }
    expect(matchesTermChangePreview({ expectedRemovedTerms: [first] }, state)).toBe(false)
    expect(matchesTermChangePreview(preview, { ...state, added: [] })).toBe(false)
    expect(matchesTermChangePreview(preview, { ...state, added: [other] })).toBe(false)
    expect(matchesTermChangePreview(preview, { ...state, added: [confirmed] })).toBe(false)
    expect(matchesTermChangePreview({ ...preview, expectedOutcomes: [confirmed] }, state)).toBe(
      false,
    )
  })

  it("checks the original status even if the destination is unchanged", () => {
    const waiting = { ...first, status: "WAITLISTED" } as const
    const pending = { ...first, status: "TO_EVALUATE" } as const
    expect(matchesTermChangePreview({ expectedOutcomes: [second] }, state)).toBe(false)
    expect(matchesTermChangePreview(preview, { ...state, removed: [waiting] })).toBe(false)
    expect(matchesTermChangePreview({ ...preview, expectedRemovedTerms: [pending] }, state)).toBe(
      false,
    )
  })
})

describe("cancellation payment impact", () => {
  it("keeps the payment on its old term as an overpayment", () => {
    expect(
      cancellationPaymentImpact([{ amountCzk: 4_900 }], { status: "CONFIRMED", priceCzk: 4900 }),
    ).toEqual({
      paidCzk: 4_900,
      owedBeforeCancellationCzk: 0,
      owedAfterCancellationCzk: 0,
      overpaymentAfterCancellationCzk: 4_900,
    })
  })

  it("accounts for recorded refunds", () => {
    expect(
      cancellationPaymentImpact([{ amountCzk: 4_900 }, { amountCzk: -2_000 }], {
        status: "CONFIRMED",
        priceCzk: 4900,
      }),
    ).toEqual({
      paidCzk: 2_900,
      owedBeforeCancellationCzk: 2_000,
      owedAfterCancellationCzk: 0,
      overpaymentAfterCancellationCzk: 2_900,
    })
  })

  it("removes an unpaid confirmed debt", () => {
    expect(cancellationPaymentImpact([], { status: "CONFIRMED", priceCzk: 4900 })).toEqual({
      paidCzk: 0,
      owedBeforeCancellationCzk: 4900,
      owedAfterCancellationCzk: 0,
      overpaymentAfterCancellationCzk: 0,
    })
  })

  it.each(["TO_EVALUATE", "WAITLISTED"] as const)("has no debt to remove for %s", (status) => {
    expect(cancellationPaymentImpact([], { status, priceCzk: 4900 })).toMatchObject({
      owedBeforeCancellationCzk: 0,
      owedAfterCancellationCzk: 0,
    })
  })
})
