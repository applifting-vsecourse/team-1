import {
  isDueForAutomaticReminder,
  isSendableByHand,
  paymentOverdueMessage,
  ReminderTerm,
} from "./payment-reminder-message"

const context = {
  email: "jana@example.com",
  accessToken: "token",
  locale: "cs" as const,
  eventName: "Letní kemp",
  organizationName: "Letní kemp z. s.",
  bankAccount: "123456789/0100",
  number: 7,
  firstName: "Jana",
  lastName: "Nováková",
}

function term(overrides: Partial<ReminderTerm>): ReminderTerm {
  return {
    applicationTermId: "at1",
    applicationId: "a1",
    organizationId: "o1",
    eventId: "e1",
    applicationNumber: 7,
    termNumber: 1,
    firstName: "Jana",
    lastName: "Nováková",
    termName: "První týden",
    startsOn: new Date("2027-07-12"),
    endsOn: new Date("2027-07-18"),
    status: "CONFIRMED",
    priceCzk: 4500,
    evaluatedAt: new Date("2026-11-01"),
    confirmedAt: null,
    paymentPeriodStartedAt: null,
    paymentReminderSentAt: null,
    reminderDisabled: false,
    paymentsModuleEnabled: true,
    paymentPeriod: { days: 10, changes: [] },
    payments: [],
    ...overrides,
  }
}

describe("fixed payment deadline for reminders", () => {
  it("uses the term date for both manual and automatic reminders", () => {
    const fixed = term({
      fixedPaymentDate: {
        paymentDueOn: new Date("2026-11-25"),
        paymentDateChanges: [],
      },
    })
    for (const isDue of [isSendableByHand, isDueForAutomaticReminder]) {
      expect(isDue(fixed, new Date("2026-11-25T22:59:59Z"))).toBe(false)
      expect(isDue(fixed, new Date("2026-11-25T23:00:00Z"))).toBe(true)
    }
  })
})

describe("paymentOverdueMessage", () => {
  it("names one term with its debt and variable symbol", () => {
    const message = paymentOverdueMessage(
      context,
      [term({ payments: [{ amountCzk: 1500 }] })],
      true,
    )
    expect(message.terms).toHaveLength(1)
    expect(message.terms[0]).toMatchObject({ amountCzk: 3000 })
    expect(message.amountDueCzk).toBe(3000)
    expect(message.participant).toBe("Jana Nováková")
    expect(message.bankAccount).toBe("123456789/0100")
  })

  it("lists every term with its own amount and symbol and sums the total", () => {
    const message = paymentOverdueMessage(
      context,
      [
        term({ termNumber: 1, priceCzk: 4500, payments: [{ amountCzk: 500 }] }),
        term({ applicationTermId: "at2", termNumber: 2, priceCzk: 4900, payments: [] }),
      ],
      true,
    )
    expect(message.terms.map((item) => item.amountCzk)).toEqual([4000, 4900])
    expect(message.amountDueCzk).toBe(8900)
    const [first, second] = message.terms
    expect(first!.variableSymbol).not.toBe(second!.variableSymbol)
  })

  it("offers the shared symbol only when the message covers the whole debt", () => {
    const terms: [ReminderTerm, ReminderTerm] = [
      term({ termNumber: 1 }),
      term({ applicationTermId: "at2", termNumber: 2 }),
    ]
    expect(paymentOverdueMessage(context, terms, true).applicationSymbol).toBeDefined()
    expect(paymentOverdueMessage(context, terms, false).applicationSymbol).toBeUndefined()
  })
})
