import { matchesPaymentDueDates } from "./payment-due-dates"

describe("matchesPaymentDueDates", () => {
  const saved = [
    { termId: "old", renewed: false, paymentDueAt: new Date("2027-02-01T10:00:00Z") },
    { termId: "new", renewed: true, paymentDueAt: new Date("2027-01-11T00:01:00Z") },
  ]

  it("allows a later save on the same Prague day and skips existing debt", () => {
    expect(matchesPaymentDueDates([{ termId: "new", dueAt: "2027-01-10T23:01:00Z" }], saved)).toBe(
      true,
    )
  })

  it("rejects a different Prague day, a different term or a missing renewal", () => {
    expect(matchesPaymentDueDates([{ termId: "new", dueAt: "2027-01-10T22:59:00Z" }], saved)).toBe(
      false,
    )
    expect(matchesPaymentDueDates([{ termId: "old", dueAt: "2027-01-11T00:01:00Z" }], saved)).toBe(
      false,
    )
    expect(matchesPaymentDueDates([], saved)).toBe(false)
  })
})
