import type { ApplicationChangeProps } from "@/core/email/templates/application-change"
import { buildPaymentDetails } from "@/modules/applications/domain/payment-details"
import {
  buildChangeProps,
  buildConfirmationApplications,
  buildSubmissionConfirmation,
  ChangeEmailBalances,
} from "./confirmation-email"
import { ApplicationChange, SubmittedApplication } from "./submission-confirmation"

const application: SubmittedApplication = {
  number: 49,
  firstName: "Petr",
  lastName: "Novák",
  accessToken: "token-49",
  terms: [
    {
      name: "1. týden",
      termNumber: 1,
      status: "CONFIRMED",
      priceCzk: 4500,
      includedInChange: true,
    },
    { name: "2. týden", termNumber: 2, status: "WAITLISTED", priceCzk: 4900 },
    { name: "3. týden", termNumber: 3, status: "CANCELLED", priceCzk: 4900 },
  ],
}

describe("buildConfirmationApplications", () => {
  it("lists terms to evaluate without payment details (US-102)", () => {
    const [built] = buildConfirmationApplications(
      {
        email: "a@example.com",
        locale: "cs",
        eventName: "Kemp",
        organizationName: "Alpine Collective",
        bankAccount: "2900123456/2010",
        mustSetPassword: false,
        applications: [
          {
            ...application,
            terms: [
              { name: "1. týden", termNumber: 1, status: "TO_EVALUATE", priceCzk: 4500 },
              { name: "2. týden", termNumber: 2, status: "TO_EVALUATE", priceCzk: 4900 },
            ],
          },
        ],
      },
      "https://app",
    )

    expect(built.terms).toEqual([
      { name: "1. týden", status: "TO_EVALUATE" },
      { name: "2. týden", status: "TO_EVALUATE" },
    ])
    expect(built.payment).toBeNull()
  })

  it("leaves a cancelled term out of the submission summary", () => {
    const [built] = buildConfirmationApplications(
      {
        email: "a@example.com",
        locale: "cs",
        eventName: "Kemp",
        organizationName: "Alpine Collective",
        bankAccount: "2900123456/2010",
        mustSetPassword: false,
        applications: [application],
      },
      "https://app",
    )

    expect(built.terms).toEqual([
      { name: "1. týden", status: "CONFIRMED" },
      { name: "2. týden", status: "WAITLISTED" },
    ])
  })
})

describe("buildChangeProps", () => {
  const change = (
    overrides: Partial<ApplicationChange & { kind: ApplicationChangeProps["kind"] }> = {},
  ): ApplicationChange & { kind: ApplicationChangeProps["kind"] } => ({
    email: "a@example.com",
    locale: "cs",
    eventName: "Kemp",
    organizationName: "Alpine Collective",
    bankAccount: "2900123456/2010",
    kind: "REJECTED",
    termName: "1. týden",
    gender: "MALE",
    application,
    isAmountChanged: false,
    ...overrides,
  })

  it("names the participant, the changed term, the organization and the link into the app", () => {
    expect(buildChangeProps(change(), "https://app")).toMatchObject({
      name: "Petr Novák",
      gender: "MALE",
      term: "1. týden",
      organizationName: "Alpine Collective",
      confirmationUrl: "https://app/apply/confirmation/token-49",
    })
  })

  it("passes every resulting term status to the summary e-mail", () => {
    expect(buildChangeProps(change({ kind: "TERMS_CHANGED" }), "https://app").terms).toEqual([
      { name: "1. týden", status: "CONFIRMED" },
      { name: "2. týden", status: "WAITLISTED" },
      { name: "3. týden", status: "CANCELLED" },
    ])
    expect(buildChangeProps(change(), "https://app").terms).toEqual([])
  })

  it("summarizes and bills only changed terms", () => {
    const props = buildChangeProps(
      change({
        kind: "TERMS_CHANGED",
        isAmountChanged: true,
        application: {
          ...application,
          terms: [
            {
              name: "Unchanged",
              termNumber: 1,
              status: "CONFIRMED",
              priceCzk: 4000,
              includedInChange: false,
            },
            {
              name: "New term",
              termNumber: 2,
              status: "CONFIRMED",
              priceCzk: 2500,
              includedInChange: true,
            },
            {
              name: "Removed",
              termNumber: 3,
              status: "CANCELLED",
              priceCzk: 800,
              includedInChange: true,
            },
          ],
        },
      }),
      "https://app",
      {
        terms: [
          { termNumber: 1, owedCzk: 4000 },
          { termNumber: 2, owedCzk: 1500 },
        ],
      },
    )
    expect(props.terms.map((term) => term.name)).toEqual(["New term", "Removed"])
    expect(props.payment).toMatchObject({
      amount: expect.stringMatching(/^1\D500\D/),
      variableSymbol: "49002",
      terms: [],
    })
  })

  it.each([
    { paidCzk: 4500, owedCzk: 0, amount: null },
    { paidCzk: 3750, owedCzk: 750, amount: "^750\\D" },
    { paidCzk: 0, owedCzk: 4500, amount: "^4\\D500\\D" },
  ])(
    "swapping into a restored term paid $paidCzk CZK asks for $owedCzk CZK",
    ({ owedCzk, amount }) => {
      const props = buildChangeProps(
        change({
          kind: "TERMS_CHANGED",
          isAmountChanged: true,
          application: {
            ...application,
            terms: [
              {
                name: "Removed",
                termNumber: 1,
                status: "CANCELLED",
                priceCzk: 4000,
                includedInChange: true,
              },
              {
                name: "Restored",
                termNumber: 2,
                status: "CONFIRMED",
                priceCzk: 4500,
                includedInChange: true,
              },
            ],
          },
        }),
        "https://app",
        { terms: [{ termNumber: 2, owedCzk }] },
      )
      if (amount === null) {
        expect(props.payment).toBeNull()
      } else {
        expect(props.payment).toMatchObject({
          amount: expect.stringMatching(new RegExp(amount)),
          variableSymbol: "49000",
        })
      }
    },
  )

  it.each([0, 750])("uses only the restored term's remaining debt (%i CZK)", (owedCzk) => {
    const term = {
      name: "Restored",
      termNumber: 2,
      status: "CONFIRMED" as const,
      priceCzk: 4500,
      includedInChange: true,
    }
    const props = buildChangeProps(
      change({
        kind: "TERMS_CHANGED",
        isAmountChanged: true,
        application: { ...application, terms: [term] },
      }),
      "https://app",
      { terms: [{ termNumber: 2, owedCzk }] },
    )
    expect(props.terms).toEqual([{ name: "Restored", status: "CONFIRMED" }])
    if (owedCzk === 0) {
      expect(props.payment).toBeNull()
    } else {
      expect(props.payment).toMatchObject({
        amount: expect.stringContaining("750"),
        variableSymbol: "49000",
      })
    }
  })

  it("excludes archived terms and their prices from the term change email", () => {
    const props = buildChangeProps(
      change({
        isAmountChanged: true,
        kind: "TERMS_CHANGED",
        application: {
          ...application,
          terms: [
            { name: "First term", termNumber: 1, status: "ARCHIVED", priceCzk: 9900 },
            { name: "Second term", termNumber: 2, status: "CONFIRMED", priceCzk: 4500 },
          ],
        },
      }),
      "https://app",
      { terms: [{ termNumber: 2, owedCzk: 4500 }], changedTermNumber: 2 },
    )

    expect(props.terms).toEqual([{ name: "Second term", status: "CONFIRMED" }])
    expect(props.payment).toMatchObject({
      amount: expect.stringMatching(/^4\D500\D/),
      variableSymbol: "49000",
    })
  })

  const balance: ChangeEmailBalances = { terms: [{ termNumber: 1, owedCzk: 4500 }] }

  it("adds payment details only when the change confirms a term with a debt", () => {
    expect(buildChangeProps(change(), "https://app", balance).payment).toBeNull()
    for (const kind of ["CONFIRMED", "CONFIRMED_FROM_WAITLIST"] as const) {
      expect(
        buildChangeProps(change({ isAmountChanged: true, kind }), "https://app", balance).payment,
      ).toMatchObject({ bankAccount: "2900123456/2010", variableSymbol: "49000" })
    }
    for (const kind of ["WAITLISTED", "REJECTED", "CANCELLED", "CANCELLED_BY_ORGANIZER"] as const) {
      expect(
        buildChangeProps(change({ isAmountChanged: true, kind }), "https://app", balance).payment,
      ).toBeNull()
    }
  })

  it.each([0, 1200])(
    "uses only the announced status change's debt (%i CZK), even for a legacy queued job",
    (owedCzk) => {
      const props = buildChangeProps(
        change({
          kind: "CONFIRMED",
          isAmountChanged: true,
          application: {
            ...application,
            terms: [
              { name: "Same name", termNumber: 1, status: "CONFIRMED", priceCzk: 1000 },
              { name: "Same name", termNumber: 2, status: "CONFIRMED", priceCzk: 2000 },
            ],
          },
        }),
        "https://app",
        {
          changedTermNumber: 2,
          terms: [
            { termNumber: 1, owedCzk: 1000 },
            { termNumber: 2, owedCzk },
          ],
        },
      )
      if (owedCzk === 0) expect(props.payment).toBeNull()
      else
        expect(props.payment).toMatchObject({
          amount: expect.stringMatching(/^1\D200\D/),
          variableSymbol: "49002",
        })
    },
  )

  it.each([null, 700, 0])(
    "offers a summary symbol only without a confirmed term outside the change (outside debt %s)",
    (outsideDebt) => {
      const payments = buildChangeProps(
        change({
          kind: "TERMS_CHANGED",
          isAmountChanged: true,
          application: {
            ...application,
            terms: [
              {
                name: "First changed",
                termNumber: 1,
                status: "CONFIRMED",
                priceCzk: 1500,
                includedInChange: true,
              },
              {
                name: "Second changed",
                termNumber: 2,
                status: "CONFIRMED",
                priceCzk: 2000,
                includedInChange: true,
              },
            ],
          },
        }),
        "https://app",
        {
          terms: [
            { termNumber: 1, owedCzk: 1000 },
            { termNumber: 2, owedCzk: 1500 },
            ...(outsideDebt === null ? [] : [{ termNumber: 3, owedCzk: outsideDebt }]),
          ],
        },
      ).payment
      expect(payments?.terms.map((term) => term.variableSymbol)).toEqual(["49001", "49002"])
      if (outsideDebt === null)
        expect(payments).toMatchObject({
          variableSymbol: "49000",
          amount: expect.stringMatching(/^2\D500\D/),
        })
      else expect(payments).not.toHaveProperty("variableSymbol")
    },
  )
})

describe("payment details of the e-mails (US-137)", () => {
  it("gives the summary symbol and one per confirmed term when several are confirmed", () => {
    const [built] = buildConfirmationApplications(
      {
        email: "a@example.com",
        locale: "cs",
        eventName: "Kemp",
        organizationName: "Alpine Collective",
        bankAccount: "2900123456/2010",
        mustSetPassword: false,
        applications: [
          {
            ...application,
            number: 48,
            terms: [
              { name: "1. týden", termNumber: 1, status: "CONFIRMED", priceCzk: 4500 },
              { name: "2. týden", termNumber: 2, status: "CONFIRMED", priceCzk: 4900 },
              { name: "3. týden", termNumber: 3, status: "WAITLISTED", priceCzk: 4900 },
            ],
          },
        ],
      },
      "https://app",
    )

    expect(built.payment).toMatchObject({ variableSymbol: "48000", bankAccount: "2900123456/2010" })
    expect(built.payment?.terms.map((t) => [t.name, t.variableSymbol])).toEqual([
      ["1. týden", "48001"],
      ["2. týden", "48002"],
    ])
  })

  it("keeps only the summary symbol with a single confirmed term", () => {
    const [built] = buildConfirmationApplications(
      {
        email: "a@example.com",
        locale: "cs",
        eventName: "Kemp",
        organizationName: "Alpine Collective",
        bankAccount: "2900123456/2010",
        mustSetPassword: false,
        applications: [application],
      },
      "https://app",
    )

    expect(built.payment).toMatchObject({ variableSymbol: "49000", terms: [] })
  })

  it("uses the application-wide symbol when confirming its only term", () => {
    const props = buildChangeProps(
      {
        email: "a@example.com",
        locale: "cs",
        eventName: "Kemp",
        organizationName: "Alpine Collective",
        bankAccount: "2900123456/2010",
        kind: "CONFIRMED",
        termName: "1. týden",
        gender: "MALE",
        application: { ...application, number: 12345 },
        isAmountChanged: true,
      },
      "https://app",
      { terms: [{ termNumber: 1, owedCzk: 4500 }] },
    )

    expect(props.payment).toMatchObject({ variableSymbol: "12345000", terms: [] })
  })
})

describe("buildSubmissionConfirmation", () => {
  const event = {
    name: "Letní kemp",
    organizationName: "Alpine Collective",
    bankAccount: "2900123456/2010",
    paymentPeriod: { days: 14, changes: [] },
    terms: [
      {
        id: "t1",
        name: "1. týden",
        startsOn: new Date("2027-07-04"),
        endsOn: new Date("2027-07-10"),
        number: 3,
        fixedPaymentDate: { paymentDueOn: null, paymentDateChanges: [] },
      },
    ],
  }
  const input = {
    event,
    email: "a@example.com",
    locale: "cs" as const,
    mustSetPassword: true,
    submitted: [{ accessToken: "tok", lastName: "Nováková" }],
    saved: [
      {
        id: "a1",
        number: 7,
        accessToken: "tok",
        firstName: "Eva",
        terms: [{ termId: "t1", status: "CONFIRMED" as const, priceCzk: 4500 }],
        submittedAt: new Date("2027-01-01T10:00:00Z"),
      },
    ],
  }

  it("makes one message of the stored applications with the term numbers of the event", () => {
    expect(buildSubmissionConfirmation(input)).toMatchObject({
      email: "a@example.com",
      mustSetPassword: true,
      applications: [
        {
          number: 7,
          lastName: "Nováková",
          terms: [{ name: "1. týden", termNumber: 3, status: "CONFIRMED", priceCzk: 4500 }],
        },
      ],
    })
  })

  it("gives a confirmed term the due date of the payment period, as the account shows it", () => {
    const [application] = buildSubmissionConfirmation(input).applications

    expect(application.terms[0].paymentDeadline).toBe(
      buildPaymentDetails(
        7,
        "x",
        [
          {
            termId: "t1",
            termNumber: 3,
            startsOn: new Date("2027-07-04T00:00:00Z"),
            status: "CONFIRMED",
            priceCzk: 4500,
            payments: [],
            confirmedAt: new Date("2027-01-01T10:00:00Z"),
          },
        ],
        { days: 14, changes: [] },
      )?.terms[0].paymentDeadline?.toISOString(),
    )
    expect(application.terms[0].paymentDeadline).toBe("2027-01-15T10:00:00.000Z")
  })

  it("gives a waitlisted term no due date", () => {
    const [application] = buildSubmissionConfirmation({
      ...input,
      saved: [
        {
          ...input.saved[0],
          terms: [{ termId: "t1", status: "WAITLISTED" as const, priceCzk: 4500 }],
        },
      ],
    }).applications

    expect(application.terms[0].paymentDeadline).toBeNull()
  })

  it("fails on a term the event does not have rather than invent a variable symbol", () => {
    expect(() => buildSubmissionConfirmation({ ...input, event: { ...event, terms: [] } })).toThrow(
      "Term t1 is missing",
    )
  })
})

describe("buildConfirmationApplications: due date", () => {
  const confirmation = (
    terms: SubmittedApplication["terms"],
    locale: "cs" | "en",
  ): Parameters<typeof buildConfirmationApplications>[0] => ({
    email: "a@example.com",
    locale,
    eventName: "Kemp",
    organizationName: "Alpine Collective",
    bankAccount: "2900123456/2010",
    mustSetPassword: false,
    applications: [{ ...application, terms }],
  })
  const confirmed = (termNumber: number, paymentDeadline: string | null) => ({
    name: `${termNumber}. týden`,
    termNumber,
    status: "CONFIRMED" as const,
    priceCzk: 4500,
    paymentDeadline,
  })

  it("prints the due date in the language of the application", () => {
    const terms = [confirmed(1, "2027-01-10T10:00:00.000Z")]
    const [cs] = buildConfirmationApplications(confirmation(terms, "cs"), "https://app")
    const [en] = buildConfirmationApplications(confirmation(terms, "en"), "https://app")

    expect(cs.payment?.dueDate).toBe("10. 1. 2027")
    expect(en.payment?.dueDate).toBe("10 Jan 2027")
  })

  it("names the nearest due date when several terms are owed", () => {
    const [built] = buildConfirmationApplications(
      confirmation(
        [confirmed(1, "2027-02-01T10:00:00.000Z"), confirmed(2, "2027-01-10T10:00:00.000Z")],
        "cs",
      ),
      "https://app",
    )

    expect(built.payment?.dueDate).toBe("10. 1. 2027")
  })

  it("has no due date for a waitlisted term or an application without an amount", () => {
    const [waitlisted] = buildConfirmationApplications(
      confirmation([{ ...confirmed(1, null), status: "WAITLISTED" }], "cs"),
      "https://app",
    )
    const [settled] = buildConfirmationApplications(
      confirmation([{ ...confirmed(1, null), owedCzk: 0 }], "cs"),
      "https://app",
    )

    expect(waitlisted.payment).toBeNull()
    expect(settled.payment).toBeNull()
  })
})
