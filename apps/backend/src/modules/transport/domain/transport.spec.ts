import {
  absentFromRide,
  capacityExceededBy,
  departureDay,
  isDepartureWithinTerm,
  isTransportAssignmentOpen,
  isValidCapacity,
  MAX_CAPACITY,
  normalizeInput,
  previewTransportAssignment,
  ridesOverCapacity,
  stayChangesForTerm,
  type EventTransport,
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
  const term = { startsOn: new Date("2027-07-12"), endsOn }
  const ride = { kind: "SCHEDULED" as const, capacity: 45 }
  const there = { ...ride, departureAt: new Date("2027-07-12T06:00:00Z") }
  const home = { ...ride, departureAt: new Date("2027-07-18T13:00:00Z") }
  const arrival = new Date("2027-07-12T16:30:00Z")
  const departure = new Date("2027-07-16T13:00:00Z")
  const stay = (applicationId: string, change: Partial<TermStay> = {}): TermStay => ({
    applicationId,
    application: { firstName: "Jan", lastName: applicationId, phone: null },
    status: "CONFIRMED",
    lateArrivalAt: null,
    earlyDepartureAt: null,
    chosenKind: "SCHEDULED",
    ...change,
  })
  const reasons = (stays: TermStay[], today = endsOn, ride = there) =>
    absentFromRide(ride, stays, term, today).map(({ applicationId, reason, at }) => [
      applicationId,
      reason,
      at,
    ])

  it.each([
    ["a late arrival", { lateArrivalAt: arrival }, "LATE_ARRIVAL", arrival],
    ["own transport", { chosenKind: "OWN" as const }, "OWN_TRANSPORT", null],
    ["no transport", { chosenKind: null }, "NOT_CHOSEN", null],
  ])("lists %s on the way there", (_, change, reason, at) => {
    expect(reasons([stay("a", change)])).toEqual([["a", reason, at]])
  })

  it("lists only early departures on the way home, the ride of the last day", () => {
    const stays = [
      stay("early", { earlyDepartureAt: departure, lateArrivalAt: arrival }),
      stay("late", { lateArrivalAt: arrival }),
      stay("own", { chosenKind: "OWN" }),
      stay("none", { chosenKind: null }),
    ]
    expect(reasons(stays, endsOn, home)).toEqual([["early", "EARLY_DEPARTURE", departure]])
  })

  it("does not count an early departure against the way there", () => {
    expect(reasons([stay("a", { earlyDepartureAt: departure })])).toEqual([])
    expect(reasons([stay("a", { earlyDepartureAt: departure, chosenKind: null })])).toEqual([
      ["a", "NOT_CHOSEN", null],
    ])
  })

  it("counts every reason where the direction can't be told", () => {
    const stays = [stay("a", { earlyDepartureAt: departure })]
    const oneDay = { startsOn: endsOn, endsOn }
    expect(absentFromRide(home, stays, oneDay, endsOn)).toHaveLength(1)
    expect(absentFromRide({ ...ride, departureAt: null }, stays, term, endsOn)).toHaveLength(1)
  })

  it("leaves out who goes by an organized ride for the whole term", () => {
    expect(reasons([stay("this-or-another-ride")])).toEqual([])
  })

  it("lists a combination once, by the first reason that applies", () => {
    expect(
      reasons([
        stay("a", { lateArrivalAt: arrival, earlyDepartureAt: departure, chosenKind: "OWN" }),
        stay("b", { chosenKind: null }),
      ]),
    ).toEqual([
      ["a", "LATE_ARRIVAL", arrival],
      ["b", "NOT_CHOSEN", null],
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
    const own = { ...there, kind: "OWN" as const }
    expect(absentFromRide(own, stays, term, endsOn)).toEqual([])
    expect(absentFromRide({ ...there, capacity: null }, stays, term, endsOn)).toEqual([])
  })
})

describe("capacityExceededBy", () => {
  it("is no excess up to exactly the capacity and one more is an excess of one", () => {
    expect(capacityExceededBy(3, 2)).toBe(0)
    expect(capacityExceededBy(3, 3)).toBe(0)
    expect(capacityExceededBy(3, 4)).toBe(1)
    expect(capacityExceededBy(3, 7)).toBe(4)
  })

  it("has no excess without a capacity", () => {
    expect(capacityExceededBy(null, 100)).toBe(0)
  })
})

describe("ridesOverCapacity", () => {
  const overview = (...terms: [string, number[], string?][]) =>
    ridesOverCapacity(
      {
        terms: terms.map(([termId, excesses, endsOn = "2027-07-18"]) => ({
          termId,
          endsOn,
          transports: excesses.map((exceededBy) => ({ exceededBy })),
        })),
      } as EventTransport,
      new Date("2027-07-10"),
    )

  it("counts the rides over capacity of all terms and points at the first such term", () => {
    expect(overview(["t1", [0]], ["t2", [2, 0, 1]], ["t3", [5]])).toEqual({
      count: 3,
      termId: "t2",
    })
  })

  it("is empty when no ride is over", () => {
    expect(overview(["t1", [0, 0]], ["t2", []])).toEqual({ count: 0, termId: null })
  })

  it("leaves out a term that is over, its last day still counts", () => {
    expect(overview(["over", [1], "2027-07-09"], ["lastDay", [1], "2027-07-10"])).toEqual({
      count: 1,
      termId: "lastDay",
    })
  })
})

describe("isValidCapacity range", () => {
  it("accepts up to the column's largest value", () => {
    expect(isValidCapacity(MAX_CAPACITY)).toBe(true)
    expect(isValidCapacity(MAX_CAPACITY + 1)).toBe(false)
  })
})

describe("term transport assignment", () => {
  const lastDay = new Date("2027-07-18")
  const nextDay = new Date("2027-07-19")
  const confirmed = { status: "CONFIRMED" }

  it("allows assignments to confirmed participants through the last day", () => {
    expect(isTransportAssignmentOpen(lastDay, lastDay, [confirmed])).toBe(true)
    expect(isTransportAssignmentOpen(lastDay, nextDay, [confirmed])).toBe(false)
  })

  it("rejects a selection containing an archived participant", () => {
    expect(isTransportAssignmentOpen(lastDay, lastDay, [confirmed, { status: "ARCHIVED" }])).toBe(
      false,
    )
  })

  it("counts replaced choices and capacity only for participants changing the destination", () => {
    expect(
      previewTransportAssignment(["other", null, "ride"], { id: "ride", capacity: 4 }, 3),
    ).toEqual({ replacedCount: 1, exceededBy: 1 })
    expect(previewTransportAssignment(["ride"], { id: "ride", capacity: 4 }, 5)).toEqual({
      replacedCount: 0,
      exceededBy: 0,
    })
  })
})
