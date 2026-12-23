import {
  computeOverviewPaymentDeadline,
  computePaymentDeadline,
  paymentPeriodDaysAt,
  type PaymentPeriod,
} from "./payment-deadline"

// 10 days until 5 March, 20 until 10 March, 3 since then. Unordered on purpose.
const period: PaymentPeriod = {
  days: 3,
  changes: [
    { previousDays: 20, changedAt: new Date("2027-03-10T12:00:00Z") },
    { previousDays: 10, changedAt: new Date("2027-03-05T12:00:00Z") },
  ],
}

describe("payment period history (D-156, D-376)", () => {
  it.each([
    ["2027-03-01T00:00:00Z", 10],
    ["2027-03-05T12:00:00Z", 20],
    ["2027-03-08T00:00:00Z", 20],
    ["2027-03-11T00:00:00Z", 3],
  ])("at %s the period is %i days", (at, days) => {
    expect(paymentPeriodDaysAt(period, new Date(at))).toBe(days)
  })

  const confirmed = {
    confirmedAt: new Date("2027-03-01T00:00:00Z"),
    paymentPeriodStartedAt: null,
    startsOn: new Date("2027-07-01T00:00:00Z"),
    paymentPeriod: period,
  }

  it("keeps the deadline of an earlier confirmation", () => {
    expect(
      computeOverviewPaymentDeadline({ ...confirmed, paymentPeriod: { ...period, days: 180 } }),
    ).toEqual(new Date("2027-03-11T00:00:00Z"))
  })

  it("uses the period valid when a correction restarted it", () => {
    const restartedAt = new Date("2027-03-12T00:00:00Z")
    const expected = new Date("2027-03-15T00:00:00Z")

    expect(
      computeOverviewPaymentDeadline({ ...confirmed, paymentPeriodStartedAt: restartedAt }),
    ).toEqual(expected)
    expect(computePaymentDeadline({ ...confirmed, paymentPeriodStartedAt: restartedAt })).toEqual(
      expected,
    )
  })

  it("caps the deadline at the day before the term with the period valid at the confirmation", () => {
    expect(
      computeOverviewPaymentDeadline({ ...confirmed, startsOn: new Date("2027-03-08T00:00:00Z") }),
    ).toEqual(new Date("2027-03-07T22:59:00Z"))
  })
})

describe("deadline before the term starts (D-363)", () => {
  // Term from 20 December, 10 days; days are Prague days.
  it.each([
    ["within the period", "2027-12-01T12:00:00Z", "2027-12-11T12:00:00Z"],
    ["capped at the day before", "2027-12-15T12:00:00Z", "2027-12-19T22:59:00Z"],
    ["the evening before the last day", "2027-12-18T22:59:00Z", "2027-12-19T22:59:00Z"],
    ["the last day is overdue at once", "2027-12-18T23:00:00Z", "2027-12-18T23:00:00Z"],
    ["after the start", "2027-12-21T12:00:00Z", "2027-12-21T12:00:00Z"],
  ])("%s", (_name, confirmedAt, expected) => {
    expect(
      computeOverviewPaymentDeadline({
        confirmedAt: new Date(confirmedAt),
        paymentPeriodStartedAt: null,
        startsOn: new Date("2027-12-20T00:00:00Z"),
        paymentPeriod: { days: 10, changes: [] },
      }),
    ).toEqual(new Date(expected))
  })

  it.each([
    ["capped at the day before", "2027-12-15T12:00:00Z", "2027-12-19T22:59:00Z"],
    ["the last day is overdue at once", "2027-12-19T12:00:00Z", "2027-12-19T12:00:00Z"],
  ])("a period restarted by a correction (D-380): %s", (_name, restartedAt, expected) => {
    const input = {
      paymentPeriodStartedAt: new Date(restartedAt),
      startsOn: new Date("2027-12-20T00:00:00Z"),
      paymentPeriod: { days: 10, changes: [] },
    }
    expect(computePaymentDeadline(input)).toEqual(new Date(expected))
    expect(
      computeOverviewPaymentDeadline({ ...input, confirmedAt: new Date("2027-12-01T12:00:00Z") }),
    ).toEqual(new Date(expected))
  })

  // Late evening and just after midnight, where 24 hours over a clock change land on another day.
  it.each([
    ["to summer time", "2027-03-27T22:30:15Z", "2027-03-28T21:30:15Z"],
    ["to winter time", "2027-10-30T22:30:15Z", "2027-10-31T23:30:15Z"],
  ])("adds Prague calendar days over the change %s", (_name, startedAt, expected) => {
    const input = {
      startsOn: new Date("2027-12-20T00:00:00Z"),
      paymentPeriod: { days: 1, changes: [] },
    }
    expect(
      computeOverviewPaymentDeadline({
        ...input,
        confirmedAt: new Date(startedAt),
        paymentPeriodStartedAt: null,
      }),
    ).toEqual(new Date(expected))
    expect(
      computePaymentDeadline({ ...input, paymentPeriodStartedAt: new Date(startedAt) }),
    ).toEqual(new Date(expected))
  })

  it("uses the full 180-day period when it fits before the term", () => {
    expect(
      computePaymentDeadline({
        paymentPeriodStartedAt: new Date("2027-05-01T12:00:00Z"),
        startsOn: new Date("2027-11-15T00:00:00Z"),
        paymentPeriod: { days: 180, changes: [] },
      }),
    ).toEqual(new Date("2027-10-28T12:00:00Z"))
  })

  it.each([180, 2_147_483_647])("caps a %i-day period at the day before the term", (days) => {
    expect(
      computeOverviewPaymentDeadline({
        confirmedAt: new Date("2027-05-01T12:00:00Z"),
        paymentPeriodStartedAt: null,
        startsOn: new Date("2027-06-15T00:00:00Z"),
        paymentPeriod: { days, changes: [] },
      }),
    ).toEqual(new Date("2027-06-14T21:59:00Z"))
  })
})

describe("fixed term payment dates (D-243)", () => {
  const input = {
    startsOn: new Date("2027-06-28"),
    paymentPeriod: { days: 10, changes: [] },
    paymentPeriodStartedAt: null,
    fixedPaymentDate: {
      paymentDueOn: null,
      paymentDateChanges: [
        { previousDueOn: null, changedAt: new Date("2027-06-10T12:00Z") },
        { previousDueOn: new Date("2027-06-12"), changedAt: new Date("2027-06-15T12:00Z") },
        { previousDueOn: new Date("2027-07-03"), changedAt: new Date("2027-06-20T12:00Z") },
      ],
    },
  }

  it.each([
    ["before switching to fixed mode", "2027-06-01T10:00Z", "2027-06-11T10:00:00Z"],
    ["after the fixed date had passed", "2027-06-14T10:00Z", "2027-06-12T21:59:59.999Z"],
    ["after changing the fixed date", "2027-06-17T10:00Z", "2027-07-03T21:59:59.999Z"],
    ["after switching back to days", "2027-06-21T10:00Z", "2027-06-27T21:59:00Z"],
  ])("gets the deadline for a confirmation %s", (_case, confirmation, deadline) => {
    expect(
      computeOverviewPaymentDeadline({ ...input, confirmedAt: new Date(confirmation) }),
    ).toEqual(new Date(deadline))
  })

  it.each([
    ["from days to fixed", "2027-06-08T10:00Z", "2027-06-11T12:00Z", "2027-06-12T21:59:59.999Z"],
    ["from fixed to days", "2027-06-14T10:00Z", "2027-06-21T12:00Z", "2027-06-27T21:59:00Z"],
  ])(
    "uses the mode at the correction when switching %s",
    (_case, confirmation, restart, deadline) => {
      const restarted = { ...input, paymentPeriodStartedAt: new Date(restart) }
      const expected = new Date(deadline)
      expect(computePaymentDeadline(restarted)).toEqual(expected)
      expect(
        computeOverviewPaymentDeadline({ ...restarted, confirmedAt: new Date(confirmation) }),
      ).toEqual(expected)
    },
  )

  it("uses Prague end of day in winter as well", () => {
    expect(
      computeOverviewPaymentDeadline({
        ...input,
        startsOn: new Date("2027-11-20"),
        confirmedAt: new Date("2027-11-17T10:00Z"),
        fixedPaymentDate: { paymentDueOn: new Date("2027-11-18"), paymentDateChanges: [] },
      }),
    ).toEqual(new Date("2027-11-18T22:59:59.999Z"))
  })

  it.each([
    ["before the term begins in Prague", "2027-07-11T21:59:59Z", "2027-07-30T21:59:59.999Z"],
    ["at the start day in Prague", "2027-07-11T22:00:00Z", "2027-07-11T22:00:00Z"],
    ["during the term", "2027-07-13T10:00:00Z", "2027-07-13T10:00:00Z"],
  ])("handles a legacy late due date for a confirmation %s (D-382)", (_case, at, deadline) => {
    expect(
      computeOverviewPaymentDeadline({
        ...input,
        startsOn: new Date("2027-07-12"),
        confirmedAt: new Date(at),
        fixedPaymentDate: { paymentDueOn: new Date("2027-07-30"), paymentDateChanges: [] },
      }),
    ).toEqual(new Date(deadline))
  })

  it("keeps a fixed deadline that had already passed when the term began", () => {
    expect(
      computeOverviewPaymentDeadline({
        ...input,
        startsOn: new Date("2027-07-12"),
        confirmedAt: new Date("2027-07-13T10:00:00Z"),
        fixedPaymentDate: { paymentDueOn: new Date("2027-07-11"), paymentDateChanges: [] },
      }),
    ).toEqual(new Date("2027-07-11T21:59:59.999Z"))
  })
})
