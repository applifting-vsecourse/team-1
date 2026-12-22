import { newTermPaymentDate, planPaymentPeriodChange, TermPaymentDate } from "./payment-period"

const today = "2027-06-05"

describe("planPaymentPeriodChange", () => {
  const terms: TermPaymentDate[] = [
    { termId: "a", endsOn: "2027-06-05", paymentDueOn: "2027-06-01", cancelled: false },
    { termId: "b", endsOn: "2027-06-20", paymentDueOn: "2027-06-09", cancelled: false },
    { termId: "c", endsOn: "2027-06-20", paymentDueOn: "2027-06-08", cancelled: true },
  ]

  it("remembers old dates and a changed number of days when switching to days", () => {
    expect(planPaymentPeriodChange(10, terms, { paymentPeriodDays: 21 }, today)).toEqual({
      isPaymentDateFixed: false,
      days: { previousDays: 10, days: 21 },
      dates: terms.map(({ termId, paymentDueOn }) => ({
        termId,
        previousDueOn: paymentDueOn,
        paymentDueOn: null,
      })),
    })
  })

  it("requires the dates of exactly the active terms", () => {
    for (const paymentDates of [
      [],
      [
        { termId: "a", paymentDueOn: today },
        { termId: "c", paymentDueOn: today },
      ],
    ]) {
      expect(planPaymentPeriodChange(10, terms, { paymentDates }, today)).toEqual({
        error: "PAYMENT_DATES_REQUIRED",
      })
    }
  })

  it("does not require a fixed date for a finished term", () => {
    const finished = { termId: "past", endsOn: "2027-06-04", paymentDueOn: null, cancelled: false }
    expect(planPaymentPeriodChange(10, [finished], { paymentDates: [] }, today)).toEqual({
      isPaymentDateFixed: true,
      days: null,
      dates: [],
    })
  })

  it("records only changed dates and permits today's date", () => {
    const paymentDates = [
      { termId: "a", paymentDueOn: "2027-06-01" },
      { termId: "b", paymentDueOn: today },
    ]
    expect(planPaymentPeriodChange(10, terms, { paymentDates }, today)).toEqual({
      isPaymentDateFixed: true,
      days: null,
      dates: [{ termId: "b", previousDueOn: "2027-06-09", paymentDueOn: today }],
    })
    paymentDates[1].paymentDueOn = "2027-06-04"
    expect(planPaymentPeriodChange(10, terms, { paymentDates }, today)).toEqual({
      error: "PAYMENT_DATE_IN_PAST",
    })
  })
})

describe("newTermPaymentDate", () => {
  it("requires a non-past date only in fixed mode", () => {
    expect(newTermPaymentDate(true, undefined, today)).toEqual({ error: "PAYMENT_DATES_REQUIRED" })
    expect(newTermPaymentDate(true, "2027-06-04", today)).toEqual({ error: "PAYMENT_DATE_IN_PAST" })
    expect(newTermPaymentDate(true, today, today)).toBe(today)
    expect(newTermPaymentDate(false, today, today)).toBeUndefined()
  })
})
