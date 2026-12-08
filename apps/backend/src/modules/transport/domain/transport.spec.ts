import {
  absentFromRide,
  departureDay,
  isDepartureWithinTerm,
  isValidCapacity,
  normalizeInput,
  stayChangesForTerm,
  type TermStay,
} from "./transport"

describe("departure within the term", () => {
  it("reads the day in Czech time", () => {
    expect(departureDay(new Date("2027-07-12T22:30:00.000Z"))).toBe("2027-07-13")
    expect(departureDay(new Date("2027-01-12T22:30:00.000Z"))).toBe("2027-01-12")
  })

  it("allows the last day of the term, also late in the evening", () => {
    expect(isDepartureWithinTerm(new Date("2027-07-18T19:30:00.000Z"), "2027-07-18")).toBe(true)
  })

  it("rejects a departure the day after the term ends", () => {
    expect(isDepartureWithinTerm(new Date("2027-07-18T22:30:00.000Z"), "2027-07-18")).toBe(false)
  })

  it("allows a departure before the term starts", () => {
    expect(isDepartureWithinTerm(new Date("2027-07-10T06:00:00.000Z"), "2027-07-18")).toBe(true)
  })
})

describe("normalizeInput", () => {
  const ride = { name: "Bus", departurePlace: "Praha", departureAt: new Date(), instructions: " " }

  it("requires name, place and time of a ride and trims the instructions to null", () => {
    expect(normalizeInput("SCHEDULED", ride)).toMatchObject({ name: "Bus", instructions: null })
    expect(normalizeInput("SCHEDULED", { ...ride, departurePlace: undefined })).toBeNull()
  })

  it("keeps only the instructions of own transport", () => {
    expect(normalizeInput("OWN", { ...ride, instructions: " Parking " })).toEqual({
      name: "",
      departurePlace: null,
      departureAt: null,
      instructions: "Parking",
      capacity: null,
    })
  })

  it("keeps the capacity of a ride and drops it for own transport", () => {
    expect(normalizeInput("SCHEDULED", { ...ride, capacity: 45 })).toMatchObject({ capacity: 45 })
    expect(normalizeInput("SCHEDULED", ride)).toMatchObject({ capacity: null })
    expect(normalizeInput("OWN", { capacity: 45 })).toMatchObject({ capacity: null })
  })

  it("accepts a missing or positive capacity only", () => {
    expect([null, undefined, 1].map(isValidCapacity)).toEqual([true, true, true])
    expect([0, -1].map(isValidCapacity)).toEqual([false, false])
  })
})

describe("stayChangesForTerm (#661)", () => {
  const endsOn = new Date("2027-07-18")
  const arrival = new Date("2027-07-13T08:00:00Z")
  const departure = new Date("2027-07-18T07:00:00Z")
  const confirmed = {
    applicationId: "b-confirmed",
    application: { firstName: "Jan", lastName: "Šimek" },
    status: "CONFIRMED" as const,
    lateArrivalAt: arrival,
    earlyDepartureAt: departure,
  }
  const archived = {
    ...confirmed,
    applicationId: "archived",
    status: "ARCHIVED" as const,
  }
  const waiting = {
    ...confirmed,
    applicationId: "waiting",
    status: "WAITLISTED" as const,
  }

  it("includes only confirmed on the Prague last day, as separate arrival and departure", () => {
    expect(stayChangesForTerm([archived, waiting, confirmed], endsOn, endsOn)).toEqual([
      { applicationId: "b-confirmed", kind: "ARRIVAL", name: "Jan Šimek", at: arrival },
      { applicationId: "b-confirmed", kind: "DEPARTURE", name: "Jan Šimek", at: departure },
    ])
  })

  it("includes only archived from the following day", () => {
    const changes = stayChangesForTerm(
      [confirmed, waiting, archived],
      endsOn,
      new Date("2027-07-19"),
    )
    expect(changes.map(({ applicationId }) => applicationId)).toEqual(["archived", "archived"])
  })

  it("orders equal instants by name and application ID and omits rows without times", () => {
    const changes = stayChangesForTerm(
      [
        confirmed,
        { ...confirmed, applicationId: "a-confirmed", earlyDepartureAt: null },
        { ...confirmed, applicationId: "after", lateArrivalAt: null },
        { ...confirmed, applicationId: "none", lateArrivalAt: null, earlyDepartureAt: null },
        {
          ...confirmed,
          applicationId: "z-earlier-name",
          application: { firstName: "Adam", lastName: "Vítek" },
          earlyDepartureAt: null,
        },
      ],
      endsOn,
      endsOn,
    )
    expect(changes.map(({ applicationId, kind }) => [applicationId, kind])).toEqual([
      ["z-earlier-name", "ARRIVAL"],
      ["a-confirmed", "ARRIVAL"],
      ["b-confirmed", "ARRIVAL"],
      ["after", "DEPARTURE"],
      ["b-confirmed", "DEPARTURE"],
    ])
  })
})

describe("absentFromRide (D-240)", () => {
  const endsOn = new Date("2027-07-18")
  const bus = { kind: "SCHEDULED" as const, capacity: 45 }
  const arrival = new Date("2027-07-12T16:30:00Z")
  const departure = new Date("2027-07-16T13:00:00Z")
  const stay = (applicationId: string, change: Partial<TermStay> = {}): TermStay => ({
    applicationId,
    application: { firstName: "Jan", lastName: applicationId },
    status: "CONFIRMED",
    lateArrivalAt: null,
    earlyDepartureAt: null,
    chosenKind: "SCHEDULED",
    ...change,
  })
  const reasons = (stays: TermStay[], today = endsOn) =>
    absentFromRide(bus, stays, endsOn, today).map(({ applicationId, reason, at }) => [
      applicationId,
      reason,
      at,
    ])

  it.each([
    ["a late arrival", { lateArrivalAt: arrival }, "LATE_ARRIVAL", arrival],
    ["an early departure", { earlyDepartureAt: departure }, "EARLY_DEPARTURE", departure],
    ["own transport", { chosenKind: "OWN" as const }, "OWN_TRANSPORT", null],
    ["no transport", { chosenKind: null }, "NOT_CHOSEN", null],
  ])("lists %s with its reason", (_, change, reason, at) => {
    expect(reasons([stay("a", change)])).toEqual([["a", reason, at]])
  })

  it("leaves out who goes by an organized ride for the whole term", () => {
    expect(reasons([stay("this-or-another-ride")])).toEqual([])
  })

  it("lists a combination once, by the first reason that applies", () => {
    expect(
      reasons([
        stay("a", { lateArrivalAt: arrival, earlyDepartureAt: departure, chosenKind: "OWN" }),
        stay("b", { earlyDepartureAt: departure, chosenKind: null }),
      ]),
    ).toEqual([
      ["a", "LATE_ARRIVAL", arrival],
      ["b", "EARLY_DEPARTURE", departure],
    ])
  })

  it("orders by reason, then time, then name", () => {
    const later = new Date("2027-07-13T08:00:00Z")
    expect(
      reasons([
        stay("none", { chosenKind: null }),
        stay("own", { chosenKind: "OWN" }),
        stay("late-2", { lateArrivalAt: later }),
        stay("late-1", { lateArrivalAt: arrival }),
      ]).map(([id]) => id),
    ).toEqual(["late-1", "late-2", "own", "none"])
  })

  it("counts confirmed applications through the last day, archived ones afterwards", () => {
    const stays = (
      ["CONFIRMED", "ARCHIVED", "WAITLISTED", "TO_EVALUATE", "CANCELLED"] as const
    ).map((status) => stay(status, { status, chosenKind: null }))
    expect(reasons(stays).map(([id]) => id)).toEqual(["CONFIRMED"])
    expect(reasons(stays, new Date("2027-07-19")).map(([id]) => id)).toEqual(["ARCHIVED"])
  })

  it("has no list for own transport or a ride without a capacity", () => {
    const stays = [stay("a", { chosenKind: null })]
    expect(absentFromRide({ kind: "OWN", capacity: null }, stays, endsOn, endsOn)).toEqual([])
    expect(absentFromRide({ kind: "SCHEDULED", capacity: null }, stays, endsOn, endsOn)).toEqual([])
  })
})
