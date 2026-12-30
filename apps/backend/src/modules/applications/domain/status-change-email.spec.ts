import { applicationDecisionEmail } from "@/modules/applications/domain/status-change-email"
import { StatusChangeResult } from "@/modules/applications/domain/term-status"

function confirmation(
  from: StatusChangeResult["from"],
  changedTerm: number,
  isFinal: boolean,
): StatusChangeResult {
  return {
    from,
    to: "CONFIRMED",
    email: "petra@example.com",
    locale: "cs",
    eventName: "Kemp",
    organizationName: "Klub",
    bankAccount: null,
    termName: `T${changedTerm}`,
    gender: "FEMALE",
    hadPayment: !isFinal,
    application: {
      number: 1,
      firstName: "Petra",
      lastName: "Nováková",
      accessToken: "token",
      terms: [1, 2, 3].map((termNumber) => ({
        name: `T${termNumber}`,
        termNumber,
        includedInChange: termNumber === changedTerm,
        status:
          termNumber === 2 || (!isFinal && termNumber !== changedTerm) ? "WAITLISTED" : "CONFIRMED",
        priceCzk: 1000,
      })),
    },
  }
}

describe("applicationDecisionEmail", () => {
  it.each([
    ["TO_EVALUATE", "WAITLISTED"],
    ["WAITLISTED", "TO_EVALUATE"],
  ] as const)("combines confirmations from %s and %s using the final snapshot", (first, last) => {
    const initial = confirmation(first, 3, false)
    const final = confirmation(last, 1, true)
    const email = applicationDecisionEmail([initial, final], "organizer")
    expect(email.kind).toBe("CONFIRMED")
    expect(email.termName).toBe("T1, T3")
    expect(email.hadPayment).toBe(true)
    expect(email.application.terms).toEqual([
      { ...final.application.terms[0], includedInChange: true },
      { ...final.application.terms[1], includedInChange: false },
      { ...final.application.terms[2], includedInChange: true },
    ])
    expect(final.application.terms[2]?.includedInChange).toBe(false)
  })

  it("keeps the waitlist template when every confirmation is from the waitlist", () => {
    const result = confirmation("WAITLISTED", 3, true)
    const email = applicationDecisionEmail([result], "organizer")
    expect(email.kind).toBe("CONFIRMED_FROM_WAITLIST")
    expect(email.termName).toBe("T3")
    expect(email.hadPayment).toBe(false)
  })
})
