import { applicationList, ListedApplication } from "./application-list"

const row: ListedApplication = {
  number: 48,
  id: "a1",
  firstName: "Jana",
  lastName: "Test",
  birthDate: new Date("2000-01-01"),
  gender: "FEMALE",
  individualAccommodation: false,
  email: "test@example.com",
  phone: null,
  submittedAt: new Date(),
  evaluationMode: "AUTOMATIC",
  missingDocumentCount: 0,
  terms: [
    {
      id: "t1",
      name: "First",
      startsOn: new Date(),
      endsOn: new Date(),
      roomMode: "GENDERED" as const,
      rooms: [],
      status: "CONFIRMED",
      priceCzk: 1000,
      termNumber: 1,
      payments: [{ amountCzk: 400 }],
    },
    {
      id: "t2",
      name: "Second",
      startsOn: new Date(),
      endsOn: new Date(),
      roomMode: "GENDERED" as const,
      rooms: [],
      status: "WAITLISTED",
      priceCzk: 2000,
      termNumber: 2,
      payments: [],
    },
  ],
}

describe("application list filters", () => {
  it.each(["48001", "48002"])("finds an application by the variable symbol of a term: %s", (q) => {
    expect(applicationList([row], { q })).toHaveLength(1)
  })

  it("does not find an application by a term symbol it does not have", () => {
    expect(applicationList([row], { q: "48003" })).toEqual([])
  })

  it.each(["jana", "TEST JANA", "  jana   test  ", "TEST@EXAMPLE", "48000", "48", "  "])(
    "finds names, e-mails and variable symbols: %s",
    (q) => {
      expect(applicationList([row], { q })).toHaveLength(1)
    },
  )
  it("ignores accents, combines search with filters and does not expose internal numbers", () => {
    const accented = { ...row, firstName: "Šárka", lastName: "Černá" }
    expect(
      applicationList([accented], { q: "cerna SARKA", payment: "PARTIALLY_PAID" }),
    ).toHaveLength(1)
    expect(applicationList([accented], { q: "cerna", gender: "MALE" })).toEqual([])
    expect(applicationList([row], { q: "nobody" })).toEqual([])
    expect(applicationList([row], { q: "48000", payment: "PAID" })).toEqual([])
    expect(applicationList([row], { q: "48000" })[0]).not.toHaveProperty("number")
  })
  it("matches term and status on the same term and preserves every term and total", () => {
    expect(applicationList([row], { termId: "t2", status: "CONFIRMED" })).toEqual([])
    expect(
      applicationList([row], {
        termId: "t2",
        status: "WAITLISTED",
        payment: "PARTIALLY_PAID",
        gender: "FEMALE",
      })[0],
    ).toMatchObject({
      amountDueCzk: 1000,
      amountPaidCzk: 400,
      amountOwedCzk: 600,
      terms: [
        expect.objectContaining({ id: "t1", priceCzk: 1000, waitlistPosition: null }),
        expect.objectContaining({ id: "t2", priceCzk: 2000, waitlistPosition: 1 }),
      ],
    })
    expect(applicationList([row], { gender: "MALE" })).toEqual([])
  })
  it("lists confirmed and archived participants of the selected term", () => {
    const filters = { termId: "t1", status: "PARTICIPATING" } as const
    for (const status of [
      "CONFIRMED",
      "ARCHIVED",
      "TO_EVALUATE",
      "WAITLISTED",
      "CANCELLED",
    ] as const) {
      const terms = [
        { ...row.terms[0], status },
        { ...row.terms[1], status: "CONFIRMED" as const },
      ]
      expect(applicationList([{ ...row, terms }], filters)).toHaveLength(
        status === "CONFIRMED" || status === "ARCHIVED" ? 1 : 0,
      )
    }
  })
  it("filters by each payment status using the whole balance including refunds", () => {
    const paidWith = (payments: { amountCzk: number }[]): ListedApplication => ({
      ...row,
      terms: row.terms.map((term, i) => (i === 0 ? { ...term, payments } : term)),
    })
    const paid = paidWith([{ amountCzk: 1500 }, { amountCzk: -500 }])
    const overpaid = paidWith([{ amountCzk: 1500 }])
    const unpaid = paidWith([])
    expect(applicationList([paid], { payment: "PAID" })[0].paymentStatus).toBe("PAID")
    expect(applicationList([paid], { payment: "PARTIALLY_PAID" })).toEqual([])
    expect(applicationList([overpaid], { payment: "OVERPAID" })[0].amountOwedCzk).toBe(0)
    expect(applicationList([overpaid], { payment: "PAID" })).toEqual([])
    expect(applicationList([unpaid], { payment: "UNPAID" })).toHaveLength(1)
    expect(applicationList([row], { payment: "UNPAID" })).toEqual([])
  })
  it("keeps the debt of one term when another term is overpaid (D-088)", () => {
    const second = (status: "CONFIRMED" | "WAITLISTED", payments: { amountCzk: number }[]) =>
      ({ ...row.terms[1], status, priceCzk: 2000, payments }) as ListedApplication["terms"][number]
    // Term 1: 1000 due, 1500 paid (overpaid by 500). Term 2: 2000 due, 500 paid (owes 1500).
    const mixed: ListedApplication = {
      ...row,
      terms: [
        { ...row.terms[0], payments: [{ amountCzk: 1500 }] },
        second("CONFIRMED", [{ amountCzk: 500 }]),
      ],
    }
    // Σdue − Σpaid would be 1000; the sum of positive debts is 1500.
    expect(applicationList([mixed], {})[0]).toMatchObject({
      amountDueCzk: 3000,
      amountPaidCzk: 2000,
      amountOwedCzk: 1500,
      paymentStatus: "PARTIALLY_PAID",
    })
    expect(applicationList([mixed], { payment: "DEBT" })).toHaveLength(1)
    expect(applicationList([mixed], { payment: "PARTIALLY_PAID" })).toHaveLength(1)
    expect(applicationList([mixed], { payment: "OVERPAID" })).toEqual([])
    expect(applicationList([mixed], { payment: "PAID" })).toEqual([])
    // Totals that cancel out must not hide the debt or label the application as paid.
    const cancelling: ListedApplication = {
      ...mixed,
      terms: [
        { ...mixed.terms[0], payments: [{ amountCzk: 1500 }] },
        second("CONFIRMED", [{ amountCzk: 1500 }]),
      ],
    }
    expect(applicationList([cancelling], {})[0]).toMatchObject({
      amountOwedCzk: 500,
      paymentStatus: "PARTIALLY_PAID",
    })
    expect(applicationList([cancelling], { payment: "DEBT" })).toHaveLength(1)
    expect(applicationList([cancelling], { payment: "PAID" })).toEqual([])
    // An overpaid term and an unpaid one: the debt is the whole price of the unpaid term.
    const unpaidOther: ListedApplication = {
      ...mixed,
      terms: [mixed.terms[0], second("CONFIRMED", [])],
    }
    expect(applicationList([unpaidOther], {})[0]).toMatchObject({
      amountOwedCzk: 2000,
      paymentStatus: "PARTIALLY_PAID",
    })
  })
  it("shows zero debt and retains the overpaid filter without a confirmed term in debt", () => {
    const overpaidOnly: ListedApplication = {
      ...row,
      terms: [{ ...row.terms[0], payments: [{ amountCzk: 1500 }] }, row.terms[1]],
    }
    expect(applicationList([overpaidOnly], { payment: "DEBT" })).toEqual([])
    expect(applicationList([overpaidOnly], { payment: "OVERPAID" })).toHaveLength(1)
    expect(applicationList([overpaidOnly], { payment: "PAID" })).toEqual([])
    expect(applicationList([overpaidOnly], {})[0]).toMatchObject({
      amountOwedCzk: 0,
      amountOverpaidCzk: 500,
      paymentStatus: "OVERPAID",
    })
    // A waitlisted term with a payment is not a debt either (D-088).
    const waitlistedPaid: ListedApplication = {
      ...row,
      terms: [
        { ...row.terms[0], payments: [{ amountCzk: 1000 }] },
        { ...row.terms[1], payments: [{ amountCzk: 300 }] },
      ],
    }
    expect(applicationList([waitlistedPaid], { payment: "DEBT" })).toEqual([])
    expect(applicationList([waitlistedPaid], {})[0].paymentStatus).toBe("OVERPAID")
  })
  it("does not label waitlisted-only applications with any payment status", () => {
    const waiting = { ...row, terms: [row.terms[1]] }
    for (const payment of ["UNPAID", "PARTIALLY_PAID", "PAID", "OVERPAID"] as const)
      expect(applicationList([waiting], { payment })).toEqual([])
    expect(applicationList([waiting], {})[0].paymentStatus).toBe("NOTHING_DUE")
  })
})

describe("filter of individual accommodation (US-38)", () => {
  const individual = { ...row, id: "a2", number: 49, individualAccommodation: true }

  it("lists only applications with the request and tells which they are", () => {
    const entries = applicationList([row, individual], { accommodation: "INDIVIDUAL" })
    expect(entries.map((entry) => entry.id)).toEqual(["a2"])
    expect(entries[0].individualAccommodation).toBe(true)
  })

  it("lists everyone without the filter and combines it with the others", () => {
    expect(applicationList([row, individual], {})).toHaveLength(2)
    expect(
      applicationList([row, individual], { accommodation: "INDIVIDUAL", q: "nobody" }),
    ).toEqual([])
  })
})

describe("waitlist in the application list (US-30)", () => {
  const waiting = (id: string, gender: "FEMALE" | "MALE", minute: number, number: number) => ({
    ...row,
    id,
    number,
    gender,
    submittedAt: new Date(2027, 1, 7, 20, minute),
    terms: [{ ...row.terms[1] }],
  })
  const queue = [
    waiting("late-woman", "FEMALE", 9, 5),
    waiting("man", "MALE", 2, 3),
    waiting("early-woman", "FEMALE", 1, 2),
  ]
  const filters = { termId: "t2", status: "WAITLISTED" as const }

  it("orders a term's waitlist by bed group, then by receipt, with the place in the group", () => {
    const entries = applicationList(queue, filters)
    expect(entries.map((entry) => entry.id)).toEqual(["early-woman", "late-woman", "man"])
    expect(entries.map((entry) => entry.terms[0].waitlistPosition)).toEqual([1, 2, 1])
  })
  it("keeps the place when the list is filtered by gender", () => {
    const entries = applicationList(queue, { ...filters, gender: "FEMALE" })
    expect(entries.map((entry) => entry.terms[0].waitlistPosition)).toEqual([1, 2])
    const afterSearch = applicationList(queue, { ...filters, q: "late" })
    expect(afterSearch).toEqual([])
  })
  it("counts both genders in one queue in shared rooms", () => {
    const sharedQueue = queue.map((entry) => ({
      ...entry,
      terms: [{ ...entry.terms[0], roomMode: "SHARED" as const }],
    }))
    const entries = applicationList(sharedQueue, filters)
    expect(entries.map((entry) => entry.id)).toEqual(["early-woman", "man", "late-woman"])
    expect(entries.map((entry) => entry.terms[0].waitlistPosition)).toEqual([1, 2, 3])
  })
  it("gives no place to confirmed and cancelled terms", () => {
    const entry = applicationList([row], {})[0]
    expect(entry.terms.map((term) => term.waitlistPosition)).toEqual([null, 1])
    const cancelled = { ...row, terms: [{ ...row.terms[1], status: "CANCELLED" as const }] }
    expect(applicationList([cancelled], {})[0].terms[0].waitlistPosition).toBeNull()
  })
})

describe("queue of applications to evaluate (US-103)", () => {
  const toEvaluate = (id: string, number: number, submittedAt: string): ListedApplication => ({
    ...row,
    id,
    number,
    submittedAt: new Date(submittedAt),
    terms: row.terms.map((term) => ({ ...term, status: "TO_EVALUATE" as const })),
  })
  const rows = [
    toEvaluate("newest", 3, "2027-03-10T09:30:00Z"),
    toEvaluate("same-second-later", 2, "2027-03-10T09:00:00Z"),
    toEvaluate("oldest", 1, "2027-03-09T09:00:00Z"),
    toEvaluate("same-second-first", 1, "2027-03-10T09:00:00Z"),
  ]

  it("lists the oldest application first, ties by the order of numbers", () => {
    expect(applicationList(rows, { status: "TO_EVALUATE" }).map((entry) => entry.id)).toEqual([
      "oldest",
      "same-second-first",
      "same-second-later",
      "newest",
    ])
  })

  it("combines the queue with the gender filter and keeps the order", () => {
    const male = { ...toEvaluate("male", 4, "2027-03-08T09:00:00Z"), gender: "MALE" as const }
    expect(
      applicationList([...rows, male], { status: "TO_EVALUATE", gender: "FEMALE" }).map(
        (entry) => entry.id,
      ),
    ).toEqual(["oldest", "same-second-first", "same-second-later", "newest"])
  })

  it("keeps the other views as they came", () => {
    expect(applicationList(rows, {}).map((entry) => entry.id)).toEqual(rows.map((r) => r.id))
  })

  it("lists only applications waiting in the chosen term", () => {
    const mixed = [
      toEvaluate("both", 1, "2027-03-09T09:00:00Z"),
      {
        ...toEvaluate("decided", 2, "2027-03-09T10:00:00Z"),
        terms: row.terms.map((term) => ({ ...term, status: "CONFIRMED" as const })),
      },
    ]
    expect(
      applicationList(mixed, { status: "TO_EVALUATE", termId: "t2" }).map((entry) => entry.id),
    ).toEqual(["both"])
  })
})

describe("waitlist filter FREE_BED (US-51)", () => {
  const rooms = [
    { capacity: 2, extraBeds: 0, gender: "FEMALE" as const },
    { capacity: 1, extraBeds: 0, gender: "MALE" as const },
  ]
  const application = (
    id: string,
    number: number,
    gender: "FEMALE" | "MALE",
    status: "CONFIRMED" | "WAITLISTED",
    evaluationMode: "AUTOMATIC" | "MANUAL" = "MANUAL",
  ): ListedApplication => ({
    ...row,
    id,
    number,
    gender,
    evaluationMode,
    submittedAt: new Date(2026, 9, number),
    terms: [{ ...row.terms[0]!, id: "t1", rooms, status, payments: [] }],
  })
  const ids = (rows: ListedApplication[]) =>
    applicationList(rows, { waitlist: "FREE_BED" }).map((entry) => entry.id)

  it("reports waitlisted capacity by gender even when confirmed applicants are filtered out", () => {
    const rows = [
      application("m1", 1, "MALE", "CONFIRMED"),
      application("f1", 2, "FEMALE", "CONFIRMED"),
      application("w-male", 3, "MALE", "WAITLISTED"),
      application("w-female", 4, "FEMALE", "WAITLISTED"),
    ]

    expect(
      Object.fromEntries(
        applicationList(rows, { status: "WAITLISTED" }).map((entry) => [
          entry.id,
          entry.terms[0]?.confirmationExceedsCapacity,
        ]),
      ),
    ).toEqual({ "w-male": true, "w-female": false })
  })

  it("lists waitlisted applicants whose gender has a free bed in a manual event", () => {
    const rows = [
      application("m1", 1, "MALE", "CONFIRMED"),
      application("f1", 2, "FEMALE", "CONFIRMED"),
      application("w-male", 3, "MALE", "WAITLISTED"),
      application("w-female", 4, "FEMALE", "WAITLISTED"),
    ]
    expect(ids(rows)).toEqual(["w-female"])
  })

  it("lists nobody without a free bed or for confirmed applications", () => {
    expect(ids([application("m1", 1, "MALE", "CONFIRMED")])).toEqual([])
    expect(
      ids([application("m1", 1, "MALE", "CONFIRMED"), application("w", 2, "MALE", "WAITLISTED")]),
    ).toEqual([])
  })

  it("lists them in an automatic event too: a bed a bigger capacity made is the organizer's to fill (US-31)", () => {
    expect(ids([application("w", 1, "FEMALE", "WAITLISTED", "AUTOMATIC")])).toEqual(["w"])
  })
})
