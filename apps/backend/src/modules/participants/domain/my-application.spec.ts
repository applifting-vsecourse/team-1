import { buildMyApplication, MyApplicationRecord, toApplicationCode } from "./my-application"

const at = (minute: number): Date => new Date(Date.UTC(2027, 0, 1, 10, minute))
const day = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`)

const record = (overrides: Partial<MyApplicationRecord> = {}): MyApplicationRecord => ({
  id: "a1",
  number: 48,
  submittedAt: at(5),
  firstName: "Jana",
  lastName: "Nováková",
  individualAccommodation: false,
  eventName: "Letní kemp 2027",
  bankAccount: "2900123456/2010",
  paymentPeriod: { days: 10, changes: [] },
  modules: { payments: true, documentsLogistics: true, economics: true },
  organizationName: "Letní kemp z. s.",
  contactEmail: "info@letni-kemp.example",
  contactPhone: "+420 777 000 003",
  mealsFilled: false,
  healthFilled: false,
  terms: [
    {
      termId: "t2",
      name: "2. týden",
      startsOn: day("2027-07-11"),
      endsOn: day("2027-07-17"),
      status: "CONFIRMED",
      priceCzk: 4900,
      termNumber: 2,
      payments: [],
      confirmedAt: null,
      paymentPeriodStartedAt: null,
      transportOffered: false,
      transportDecided: false,
      roomsPublished: false,
      roomName: null,
      termCancelled: false,
      roomWishes: [],
      noRoomWishes: false,
      lateArrival: null,
      earlyDeparture: null,
    },
    {
      termId: "t1",
      name: "1. týden",
      startsOn: day("2027-07-04"),
      endsOn: day("2027-07-10"),
      status: "CONFIRMED",
      priceCzk: 4500,
      termNumber: 1,
      payments: [],
      confirmedAt: null,
      paymentPeriodStartedAt: null,
      transportOffered: false,
      transportDecided: false,
      roomsPublished: false,
      roomName: null,
      termCancelled: false,
      roomWishes: [],
      noRoomWishes: false,
      lateArrival: null,
      earlyDeparture: null,
    },
  ],
  ...overrides,
})

describe("toApplicationCode", () => {
  it("joins the initials of the event words with the padded number", () => {
    expect(toApplicationCode("Letní kemp Lipno 2027", 48)).toBe("LKL-0048")
    expect(toApplicationCode("Horský víkend 2027", 5)).toBe("HV-0005")
  })

  it("drops diacritics and numbers, and falls back to P", () => {
    expect(toApplicationCode("Škola žije", 1)).toBe("SZ-0001")
    expect(toApplicationCode("2027", 7)).toBe("P-0007")
  })
})

describe("buildMyApplication", () => {
  it("passes on whether meals and health were entered", () => {
    expect(buildMyApplication(record())).toMatchObject({
      mealsDecided: false,
      healthDecided: false,
    })
    expect(buildMyApplication(record({ mealsFilled: true, healthFilled: true }))).toMatchObject({
      mealsDecided: true,
      healthDecided: true,
    })
  })

  it("sorts terms by date and sums only confirmed terms as amount due", () => {
    const result = buildMyApplication(record())

    expect(result.terms.map((term) => term.termId)).toEqual(["t1", "t2"])
    expect(result.amountDueCzk).toBe(9400)
    expect(result.variableSymbol).toBe("48000")
    expect(result.paymentDetails).toMatchObject({
      bankAccount: "2900123456/2010",
      summary: { variableSymbol: "48000", payableCzk: 9400 },
    })
    expect(result.paymentDetails?.terms.map((t) => [t.termId, t.variableSymbol, t.dueCzk])).toEqual(
      [
        ["t1", "48001", 4500],
        ["t2", "48002", 4900],
      ],
    )
  })

  it("reports an archived overpayment separately from active payment details", () => {
    const [upcoming, first] = record().terms
    const result = buildMyApplication(
      record({
        terms: [
          upcoming,
          {
            ...first,
            status: "ARCHIVED",
            payments: [{ amountCzk: 5100, source: "MANUAL", createdAt: at(10) }],
          },
        ],
      }),
    )

    expect(result.terms[0]).toMatchObject({ termId: "t1", archivedOverpaymentCzk: 600 })
    expect(result.terms[1]).not.toHaveProperty("archivedOverpaymentCzk")
    expect(result.paymentDetails?.summary.payableCzk).toBe(4900)
    expect(result.paymentDetails?.terms.map((term) => term.termId)).toEqual(["t2"])
  })

  it("carries the organization name with the contact of the event, as typed", () => {
    expect(buildMyApplication(record()).organizationContact).toEqual({
      name: "Letní kemp z. s.",
      email: "info@letni-kemp.example",
      phone: "+420 777 000 003",
    })
  })

  it("keeps a missing e-mail or phone empty instead of inventing one", () => {
    const result = buildMyApplication(record({ contactEmail: null, contactPhone: null }))

    expect(result.organizationContact).toEqual({
      name: "Letní kemp z. s.",
      email: null,
      phone: null,
    })
  })

  // Payments per term: [2. týden (4 900), 1. týden (4 500)].
  it.each([
    ["nothing paid", [[], []], 0, 9400, "UNPAID"],
    ["partly paid", [[2000], []], 2000, 7400, "PARTIALLY_PAID"],
    ["fully paid", [[4900], [4500]], 9400, 0, "PAID"],
    ["paid in two parts", [[4000, 900], [4500]], 9400, 0, "PAID"],
    ["overpaid", [[5500], [4500]], 10000, 0, "OVERPAID"],
    [
      "overpaid on one term, in debt on the other (D-088)",
      [[10000], []],
      10000,
      4500,
      "PARTIALLY_PAID",
    ],
  ])("%s", (_name, [laterTerm, earlierTerm], paid, owed, status) => {
    const base = record()
    const result = buildMyApplication(
      record({
        terms: base.terms.map((term, i) => ({
          ...term,
          payments: (i === 0 ? laterTerm : earlierTerm).map((amountCzk) => ({
            amountCzk,
            source: "MANUAL" as const,
            createdAt: day("2027-05-02"),
          })),
        })),
      }),
    )

    expect(result.amountPaidCzk).toBe(paid)
    expect(result.amountOwedCzk).toBe(owed)
    expect(result.paymentStatus).toBe(status)
  })

  it("does not set the overpayment of a cancelled term off against the debt of another (D-088)", () => {
    const base = record()
    const result = buildMyApplication(
      record({
        terms: [
          {
            ...base.terms[0],
            status: "CANCELLED",
            payments: [{ amountCzk: 6000, source: "MANUAL", createdAt: day("2027-05-02") }],
          },
          base.terms[1],
        ],
      }),
    )

    expect(result.amountOwedCzk).toBe(4500)
    expect(result.paymentStatus).not.toBe("OVERPAID")
    expect(result.paymentDetails?.summary.payableCzk).toBe(4500)
  })

  it("charges only the confirmed term and never reveals a place in line", () => {
    const base = record()
    const result = buildMyApplication(
      record({ terms: [base.terms[1], { ...base.terms[0], status: "WAITLISTED" }] }),
    )

    expect(result.amountDueCzk).toBe(4500)
    expect(result.terms.map((term) => term.status)).toEqual(["CONFIRMED", "WAITLISTED"])
    expect(result.terms[1]).not.toHaveProperty("waitlistPosition")
    expect(result.paymentDetails).not.toBeNull()
  })

  it("shows no payment details when every term is waitlisted", () => {
    const base = record()
    const result = buildMyApplication(
      record({ terms: base.terms.map((term) => ({ ...term, status: "WAITLISTED" as const })) }),
    )

    expect(result.amountDueCzk).toBe(0)
    expect(result.paymentDetails).toBeNull()
    expect(result.paymentStatus).toBe("NOTHING_DUE")
  })

  describe("payment deadline (US-41)", () => {
    const withTerm = (overrides: Record<string, unknown>) => {
      const base = record()
      return buildMyApplication(record({ terms: [{ ...base.terms[1], ...overrides }] }))
        .paymentDetails!.terms[0]
    }

    it("counts the period from the confirmation", () => {
      const term = withTerm({ confirmedAt: day("2027-05-01") })
      expect(term.paymentDeadline).toEqual(day("2027-05-11"))
    })

    it("restarts the full period after a correction (US-112)", () => {
      const term = withTerm({
        confirmedAt: day("2027-05-01"),
        paymentPeriodStartedAt: day("2027-05-20"),
      })
      expect(term.paymentDeadline).toEqual(day("2027-05-30"))
    })

    it("is due at once when confirmed inside the window before the term starts (D-099)", () => {
      const term = withTerm({ confirmedAt: day("2027-06-30") })
      expect(term.paymentDeadline).toEqual(day("2027-06-30"))
    })

    it("has no deadline when nothing is owed", () => {
      const term = withTerm({
        confirmedAt: day("2027-05-01"),
        payments: [{ amountCzk: 4500, source: "MANUAL", createdAt: day("2027-05-02") }],
      })
      expect(term.owedCzk).toBe(0)
      expect(term.paymentDeadline).toBeNull()
    })

    it("has no deadline for a free term", () => {
      const term = withTerm({ confirmedAt: day("2027-05-01"), priceCzk: 0 })
      expect(term.paymentDeadline).toBeNull()
    })
  })

  describe("payment simulation (US-115)", () => {
    const withPayments = (payments: MyApplicationRecord["terms"][number]["payments"]) =>
      record({ terms: [{ ...record().terms[1], payments }] })

    it("offers the simulation only when the environment allows it", () => {
      expect(buildMyApplication(record()).canSimulatePayment).toBe(false)
      expect(buildMyApplication(record(), true).canSimulatePayment).toBe(true)
    })

    it("lists only simulated payments, newest first", () => {
      const result = buildMyApplication(
        withPayments([
          { amountCzk: 1000, source: "MANUAL", createdAt: day("2027-05-01") },
          { amountCzk: 500, source: "SIMULATION", createdAt: day("2027-05-02") },
          { amountCzk: 2000, source: "SIMULATION", createdAt: day("2027-05-03") },
        ]),
      )
      expect(result.simulatedPayments).toEqual([
        { termId: "t1", amountCzk: 2000, createdAt: "2027-05-03T00:00:00.000Z" },
        { termId: "t1", amountCzk: 500, createdAt: "2027-05-02T00:00:00.000Z" },
      ])
    })
  })

  describe("room (US-144)", () => {
    const withRoom = (
      term: Partial<MyApplicationRecord["terms"][number]>,
      overrides: Partial<MyApplicationRecord> = {},
    ) => {
      const base = record()
      return buildMyApplication({
        ...base,
        ...overrides,
        terms: [{ ...base.terms[1], ...term }],
      })
    }

    it("shows nothing until the organizer publishes the assignment", () => {
      expect(withRoom({ roomName: "Bříza 204" }).terms[0].room).toBeUndefined()
    })

    it("shows the room name of a confirmed term once published", () => {
      const result = withRoom({ roomsPublished: true, roomName: "Bříza 204" })
      expect(result.terms[0].room).toEqual({ name: "Bříza 204" })
    })

    it("tells a published term without a room that none is assigned yet", () => {
      expect(withRoom({ roomsPublished: true }).terms[0].room).toEqual({ name: null })
    })

    it("shows no room for a term that is not confirmed", () => {
      const result = withRoom({ status: "WAITLISTED", roomsPublished: true, roomName: "Bříza 204" })
      expect(result.terms[0].room).toBeUndefined()
    })

    it("shows assigned individual accommodation like any other room, without a special field", () => {
      const result = withRoom(
        { roomsPublished: true, roomName: "Bříza 204" },
        { individualAccommodation: true },
      )
      expect(result.terms[0].room).toEqual({ name: "Bříza 204" })
      expect(
        withRoom({ roomsPublished: true }, { individualAccommodation: true }).terms[0].room,
      ).toBeUndefined()
    })
  })

  describe("roommate wishes (US-146)", () => {
    const wishes = (
      term: Partial<MyApplicationRecord["terms"][number]>,
      overrides: Partial<MyApplicationRecord> = {},
    ) => {
      const base = record()
      return buildMyApplication({
        ...base,
        ...overrides,
        terms: [{ ...base.terms[1], roomWishes: ["Eva Černá"], ...term }],
      }).terms[0].roomWishes
    }

    it("gives a confirmed term its wishes", () => {
      expect(wishes({})).toEqual(["Eva Černá"])
      expect(wishes({ roomWishes: [] })).toEqual([])
    })

    it("gives the wishes of a term to evaluate and of a substitute too (D-270)", () => {
      expect(wishes({ status: "WAITLISTED" })).toEqual(["Eva Černá"])
      expect(wishes({ status: "TO_EVALUATE" })).toEqual(["Eva Černá"])
    })

    it("hides the field for a term the application has left", () => {
      expect(wishes({ status: "CANCELLED" })).toBeUndefined()
      expect(wishes({ status: "ARCHIVED" })).toBeUndefined()
    })

    it("hides the field for a cancelled term and for individual accommodation", () => {
      expect(wishes({ termCancelled: true })).toBeUndefined()
      expect(wishes({}, { individualAccommodation: true })).toBeUndefined()
    })
  })

  describe("later arrival and earlier departure (US-143)", () => {
    const stay = (term: Partial<MyApplicationRecord["terms"][number]>) => {
      const base = record()
      return buildMyApplication({ ...base, terms: [{ ...base.terms[1], ...term }] }).terms[0].stay
    }

    it("gives the values, or nulls when nothing is given", () => {
      expect(stay({})).toEqual({ lateArrival: null, earlyDeparture: null })
      expect(stay({ lateArrival: "2027-07-13T10:30", earlyDeparture: "2027-07-18T16:00" })).toEqual(
        {
          lateArrival: "2027-07-13T10:30",
          earlyDeparture: "2027-07-18T16:00",
        },
      )
    })

    it("is offered for a term to evaluate, confirmed or waitlisted, not a cancelled or archived one", () => {
      expect(stay({ status: "TO_EVALUATE" })).toBeDefined()
      expect(stay({ status: "CONFIRMED" })).toBeDefined()
      expect(stay({ status: "WAITLISTED" })).toBeDefined()
      expect(stay({ status: "CANCELLED" })).toBeUndefined()
      expect(stay({ status: "ARCHIVED" })).toBeUndefined()
      expect(stay({ termCancelled: true })).toBeUndefined()
    })
  })

  describe("modules of the event (D-320)", () => {
    const off = { payments: false, documentsLogistics: false, economics: true }

    it("hides the payment details and the simulation while payments are off", () => {
      const application = buildMyApplication(record({ modules: off }), true)

      expect(application.paymentDetails).toBeNull()
      expect(application.canSimulatePayment).toBe(false)
      expect(application.simulatedPayments).toEqual([])
      expect(application.amountDueCzk).toBe(9400)
      expect(application.terms.map((term) => term.priceCzk)).toEqual([4500, 4900])
    })

    it("hides transport and meals while documents and logistics are off", () => {
      const base = record()
      const application = buildMyApplication(
        record({
          modules: off,
          mealsFilled: true,
          terms: base.terms.map((term) => ({
            ...term,
            transportOffered: true,
            transportDecided: true,
          })),
        }),
      )

      expect(application.terms.every((term) => !term.transportOffered)).toBe(true)
      expect(application.terms.every((term) => !term.transportDecided)).toBe(true)
      expect(application.mealsDecided).toBe(false)
      expect(application.mealsEditable).toBe(false)
      expect(application.modules).toEqual(off)
    })

    it("keeps everything with every module on", () => {
      const application = buildMyApplication(record(), true)

      expect(application.paymentDetails).not.toBeNull()
      expect(application.canSimulatePayment).toBe(true)
    })
  })
})
