import {
  cancellationPaymentImpact,
  currentTermSelection,
  matchesTermChangePreview,
  participantChangeAllowed,
  rejectTermRequest,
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

describe("participant term selection under the event lock", () => {
  const now = new Date("2027-07-01T10:00:00Z")
  const started = { startsOn: new Date("2027-07-01"), endsOn: new Date("2027-07-04") }
  const future = { startsOn: new Date("2027-07-05"), endsOn: new Date("2027-07-10") }
  const active = { termId: "a", status: "CONFIRMED", term: future } as const
  const archived = { termId: "b", status: "ARCHIVED", term: started } as const
  const cancelled = { termId: "c", status: "CANCELLED", term: future } as const
  const terms = [active, archived, cancelled]
  const current = ["a", "b"]
  const options = { offered: [future], hasPendingRequest: false }

  it("keeps archived terms and notices a replacement even if the count is unchanged", () => {
    expect(currentTermSelection(terms)).toEqual(current)
    expect(currentTermSelection(terms, ["b", "a"])).toEqual(current)
    expect(currentTermSelection(terms, ["a", "c"])).toBeNull()
    expect(currentTermSelection(terms, [])).toBeNull()
  })

  it("allows cancellation of a started term but refuses to swap it", () => {
    const source = [{ ...active, term: started }]
    expect(rejectTermRequest(source, ["a"], [], { ...options, offered: [] }, now)).toBeNull()
    expect(rejectTermRequest(source, ["a"], ["d"], options, now)).toBe("TERM_STARTED")
    expect(rejectTermRequest([active], ["a"], ["d"], { ...options, offered: [started] }, now)).toBe(
      "TERM_STARTED",
    )
  })

  it("requires a real change, keeps archived terms and cannot restore a cancelled term", () => {
    expect(rejectTermRequest(terms, current, ["b", "d"], options, now)).toBeNull()
    expect(rejectTermRequest(terms, current, ["a"], options, now)).toBe("INVALID_STATUS_TRANSITION")
    expect(rejectTermRequest(terms, current, ["b", "c"], options, now)).toBe("VALIDATION_FAILED")
    expect(rejectTermRequest(terms, current, current, { ...options, offered: [] }, now)).toBe(
      "VALIDATION_FAILED",
    )
    expect(rejectTermRequest(terms, current, ["b", "d"], { ...options, offered: [] }, now)).toBe(
      "VALIDATION_FAILED",
    )
    expect(
      rejectTermRequest(terms, current, ["b", "d"], { ...options, hasPendingRequest: true }, now),
    ).toBe("CHANGE_REQUEST_PENDING")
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
