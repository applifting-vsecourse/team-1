import { outstandingOverpayments, paymentOverview, PaymentOverviewTerm } from "./payment-overview"

const now = new Date("2026-11-06T12:00:00Z")
const term: PaymentOverviewTerm = {
  applicationId: "a1",
  applicationNumber: 246,
  termNumber: 3,
  firstName: "Adam",
  lastName: "Dvořák",
  email: "test@example.com",
  phone: null,
  termId: "t1",
  termName: "Letní týden",
  startsOn: new Date("2027-07-01T00:00:00Z"),
  endsOn: new Date("2027-07-07T00:00:00Z"),
  priceCzk: 4900,
  evaluatedAt: new Date("2026-10-25T12:00:00Z"),
  confirmedAt: null,
  paymentPeriodStartedAt: null,
  paymentReminderSentAt: null,
  paymentReminderDeliveredAt: null,
  reminderDisabled: false,
  applicationTermId: "at1",
  payments: [{ amountCzk: 2000 }],
}

const period = { days: 10, changes: [] }

describe("payment overview", () => {
  it("uses the same term debt and status as the application list and counts a reminder once", () => {
    const result = paymentOverview(
      [{ ...term, paymentReminderSentAt: new Date("2026-11-04T10:00:00Z") }],
      period,
      now,
    )
    expect(result).toMatchObject({
      totalDebtCzk: 2900,
      debtorCount: 1,
      overdueCount: 1,
      remindedDebtorCount: 1,
      debtByFilter: {
        OVERDUE: { ALL: 2900, SENT: 2900, NOT_SENT: 0 },
        PARTIALLY_PAID: { ALL: 2900, SENT: 2900, NOT_SENT: 0 },
      },
      entries: [
        {
          paymentStatus: "PARTIALLY_PAID",
          payableCzk: 2900,
          applicationNumber: 246,
          variableSymbol: "246003",
          summaryVariableSymbol: "246000",
          amountPaidCzk: 2000,
          amountOwedCzk: 2900,
          reminderCount: 1,
          overdue: true,
        },
      ],
    })
    expect(result.entries[0].paymentDueAt).toEqual(new Date("2026-11-04T12:00:00Z"))
  })

  it("does not offset a term's debt with an overpayment of another term", () => {
    const result = paymentOverview(
      [
        term,
        {
          ...term,
          termId: "t2",
          priceCzk: 1000,
          payments: [{ amountCzk: 1500 }],
        },
      ],
      period,
      now,
    )
    expect(result.debtByFilter.ALL.NOT_SENT).toBe(2900)
    expect(result.debtByFilter.PAID.ALL).toBe(0)
    expect(result.totalDebtCzk).toBe(2900)
    expect(result.debtorCount).toBe(1)
    expect(result.entries.find((entry) => entry.termId === "t2")).toMatchObject({
      paymentStatus: "OVERPAID",
      amountOwedCzk: -500,
      overdue: false,
    })
  })

  it("keeps a confirmed free term visible without a debt", () => {
    const result = paymentOverview([{ ...term, priceCzk: 0, payments: [] }], period, now)
    expect(result.entries[0]).toMatchObject({
      paymentStatus: "NOTHING_DUE",
      amountOwedCzk: 0,
      overdue: false,
    })
    expect(result.totalDebtCzk).toBe(0)
  })

  it("starts the due period at a later confirmation and marks a last-minute confirmation overdue", () => {
    const confirmation = new Date("2027-06-30T12:00:00Z")
    const result = paymentOverview(
      [
        {
          ...term,
          confirmedAt: confirmation,
          payments: [],
        },
      ],
      period,
      confirmation,
    )
    expect(result.entries[0]).toMatchObject({ paymentStatus: "UNPAID", overdue: true })
    expect(result.entries[0].paymentDueAt).toEqual(confirmation)
  })

  it("marks a confirmation after the fixed date overdue immediately", () => {
    const confirmation = new Date("2026-11-06T12:00:00Z")
    const result = paymentOverview(
      [
        {
          ...term,
          confirmedAt: confirmation,
          fixedPaymentDate: {
            paymentDueOn: new Date("2026-11-05"),
            paymentDateChanges: [],
          },
          payments: [],
        },
      ],
      period,
      confirmation,
    )
    expect(result.entries[0]).toMatchObject({
      paymentDueAt: new Date("2026-11-05T22:59:59.999Z"),
      overdue: true,
    })
  })

  it("restarts the due period after a correction creates debt", () => {
    const restarted = new Date("2026-11-05T12:00:00Z")
    const result = paymentOverview([{ ...term, paymentPeriodStartedAt: restarted }], period, now)
    expect(result.entries[0]).toMatchObject({ overdue: false })
    expect(result.entries[0].paymentDueAt).toEqual(new Date("2026-11-15T12:00:00Z"))
    const late = paymentOverview(
      [
        {
          ...term,
          confirmedAt: new Date("2027-06-26T12:00:00Z"),
          paymentPeriodStartedAt: new Date("2027-06-27T12:00:00Z"),
        },
      ],
      period,
      new Date("2027-06-28T12:00:00Z"),
    )
    expect(late.entries[0].overdue).toBe(false)
  })

  it("uses a later reconfirmation instead of an older correction period", () => {
    const reconfirmed = new Date("2027-06-30T12:00:00Z")
    const result = paymentOverview(
      [
        {
          ...term,
          confirmedAt: reconfirmed,
          paymentPeriodStartedAt: new Date("2027-06-01T12:00:00Z"),
          payments: [],
        },
      ],
      period,
      reconfirmed,
    )
    expect(result.entries[0].paymentDueAt).toEqual(reconfirmed)
    expect(result.entries[0].overdue).toBe(true)
  })
})

describe("outstanding overpayments", () => {
  it("uses the refundable amount of each term independently", () => {
    const candidate = term
    const entries = outstandingOverpayments([
      { ...candidate, status: "CANCELLED", payments: [{ amountCzk: 1000 }, { amountCzk: -300 }] },
      {
        ...candidate,
        termId: "t2",
        termNumber: 4,
        status: "CONFIRMED",
        priceCzk: 9900,
        payments: [],
      },
      {
        ...candidate,
        termId: "t3",
        termNumber: 5,
        status: "ARCHIVED",
        priceCzk: 4000,
        payments: [{ amountCzk: 4200 }],
      },
    ])
    expect(
      entries.map(({ termId, amountCzk, variableSymbol }) => ({
        termId,
        amountCzk,
        variableSymbol,
      })),
    ).toEqual([
      { termId: "t1", amountCzk: 700, variableSymbol: "246003" },
      { termId: "t3", amountCzk: 200, variableSymbol: "246005" },
    ])
  })
})
