import {
  needsNewPaymentDate,
  newTermPaymentDate,
  planPaymentPeriodChange,
  TermPaymentDate,
} from "./payment-period"

const today = "2027-06-05"

describe("needsNewPaymentDate", () => {
  const term = { isPaymentDateFixed: true, startsOn: "2027-06-12", paymentDueOn: "2027-06-10" }

  it("requires a replacement only when the old date is missing or no longer before the new start", () => {
    expect(needsNewPaymentDate(term, "2027-06-11", today)).toBe(false)
    expect(needsNewPaymentDate(term, "2027-06-10", today)).toBe(true)
    expect(needsNewPaymentDate(term, "2027-06-09", today)).toBe(true)
    expect(needsNewPaymentDate({ ...term, paymentDueOn: null }, "2027-06-13", today)).toBe(true)
  })

  it("skips unchanged starts, started terms and relative deadlines", () => {
    expect(needsNewPaymentDate({ ...term, paymentDueOn: null }, term.startsOn, today)).toBe(false)
    expect(needsNewPaymentDate(term, today, today)).toBe(false)
    expect(needsNewPaymentDate({ ...term, isPaymentDateFixed: false }, "2027-06-09", today)).toBe(
      false,
    )
  })
})

describe("planPaymentPeriodChange", () => {
  const terms: TermPaymentDate[] = [
    {
      termId: "a",
      startsOn: "2027-06-06",
      endsOn: "2027-06-12",
      paymentDueOn: "2027-06-01",
      cancelled: false,
    },
    {
      termId: "b",
      startsOn: "2027-06-10",
      endsOn: "2027-06-20",
      paymentDueOn: "2027-06-09",
      cancelled: false,
    },
    {
      termId: "c",
      startsOn: "2027-06-10",
      endsOn: "2027-06-20",
      paymentDueOn: "2027-06-08",
      cancelled: true,
    },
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

  it("does not require a fixed date for a finished or a running term", () => {
    for (const [startsOn, endsOn] of [
      ["2027-05-28", "2027-06-04"],
      ["2027-06-05", "2027-06-12"],
    ]) {
      const begun = { termId: "past", startsOn, endsOn, paymentDueOn: null, cancelled: false }
      expect(planPaymentPeriodChange(10, [begun], { paymentDates: [] }, today)).toEqual({
        isPaymentDateFixed: true,
        days: null,
        dates: [],
      })
      expect(
        planPaymentPeriodChange(
          10,
          [begun],
          { paymentDates: [{ termId: "past", paymentDueOn: today }] },
          today,
        ),
      ).toEqual({ error: "PAYMENT_DATES_REQUIRED" })
    }
  })

  it("records only changed dates and permits today's date and the day before the start", () => {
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
    paymentDates[1].paymentDueOn = "2027-06-08"
    expect(planPaymentPeriodChange(10, terms, { paymentDates }, today)).toMatchObject({
      dates: [{ termId: "b", paymentDueOn: "2027-06-08" }],
    })
  })

  it("rejects a due date on the first day of the term or later", () => {
    for (const paymentDueOn of ["2027-06-10", "2027-06-11", "2027-07-01"]) {
      const paymentDates = [
        { termId: "a", paymentDueOn: "2027-06-01" },
        { termId: "b", paymentDueOn },
      ]
      expect(planPaymentPeriodChange(10, terms, { paymentDates }, today)).toEqual({
        error: "PAYMENT_DATE_AFTER_TERM_START",
        latest: "2027-06-09",
      })
    }
  })
})

describe("newTermPaymentDate", () => {
  const startsOn = "2027-06-10"

  it("requires a date only in fixed mode", () => {
    expect(newTermPaymentDate(true, undefined, startsOn, today)).toEqual({
      error: "PAYMENT_DATES_REQUIRED",
    })
    expect(newTermPaymentDate(false, today, startsOn, today)).toBeUndefined()
  })

  it("accepts today up to the day before the start", () => {
    expect(newTermPaymentDate(true, today, startsOn, today)).toBe(today)
    expect(newTermPaymentDate(true, "2027-06-09", startsOn, today)).toBe("2027-06-09")
  })

  it("rejects the past and the start day or later", () => {
    expect(newTermPaymentDate(true, "2027-06-04", startsOn, today)).toEqual({
      error: "PAYMENT_DATE_IN_PAST",
    })
    for (const date of ["2027-06-10", "2027-06-30"]) {
      expect(newTermPaymentDate(true, date, startsOn, today)).toEqual({
        error: "PAYMENT_DATE_AFTER_TERM_START",
        latest: "2027-06-09",
      })
    }
  })

  it("allows omitting the date but rejects a supplied date for a term that has already begun", () => {
    expect(newTermPaymentDate(true, undefined, today, today)).toBeUndefined()
    expect(newTermPaymentDate(true, today, today, today)).toEqual({
      error: "PAYMENT_DATE_AFTER_TERM_START",
      latest: "2027-06-04",
    })
    expect(newTermPaymentDate(true, "2027-06-30", "2027-06-01", today)).toEqual({
      error: "PAYMENT_DATE_AFTER_TERM_START",
      latest: "2027-05-31",
    })
    expect(newTermPaymentDate(true, "2027-05-31", "2027-06-01", today)).toEqual({
      error: "PAYMENT_DATE_IN_PAST",
    })
  })
})
