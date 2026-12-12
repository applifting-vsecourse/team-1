import {
  isAutomaticPaymentReminderDue,
  isAwaitingPaymentReminder,
  type PaymentReminderCandidate,
} from "./payment-reminder"

const now = new Date("2026-12-12T10:00:00Z")

const base: PaymentReminderCandidate = {
  status: "CONFIRMED",
  owedCzk: 1000,
  paymentDeadline: new Date("2026-12-10T00:00:00Z"),
  paymentReminderSentAt: null,
  reminderDisabled: false,
  paymentsModuleEnabled: true,
}

describe("isAwaitingPaymentReminder", () => {
  it("waits for a reminder when confirmed, in debt and past the deadline", () => {
    expect(isAwaitingPaymentReminder(base, now)).toBe(true)
  })

  it("is due exactly at the deadline", () => {
    expect(isAwaitingPaymentReminder({ ...base, paymentDeadline: now }, now)).toBe(true)
  })

  it.each([
    ["before the deadline", { paymentDeadline: new Date("2026-12-13T00:00:00Z") }],
    ["without a debt", { owedCzk: 0 }],
    ["when overpaid", { owedCzk: -50 }],
    ["when already sent", { paymentReminderSentAt: new Date("2026-12-11T00:00:00Z") }],
    ["when switched off", { reminderDisabled: true }],
    ["when not confirmed", { status: "WAITLISTED" as const }],
    ["with the Payments module off", { paymentsModuleEnabled: false }],
  ])("does not wait %s", (_name, patch) => {
    expect(isAwaitingPaymentReminder({ ...base, ...patch }, now)).toBe(false)
  })
})

describe("isAutomaticPaymentReminderDue", () => {
  it("sends automatically before the term starts", () => {
    expect(isAutomaticPaymentReminderDue(base, { startsOn: new Date("2027-01-10") }, now)).toBe(
      true,
    )
  })

  it("leaves a started term to the manual send", () => {
    expect(isAutomaticPaymentReminderDue(base, { startsOn: new Date("2026-12-11") }, now)).toBe(
      false,
    )
  })
})
