import {
  applyFeeSnapshot,
  computeEventFee,
  countFeeParticipants,
  enabledFeeModules,
  FeeTerm,
  firstBilledCancelledTermStart,
  freeEventId,
  groupAdminFees,
  isFeeParticipant,
  isNextEventFree,
  pricePerParticipantCzk,
  sumEventFees,
} from "@/modules/applications/domain/event-fee"
import { NO_OPTIONAL_MODULES } from "@/modules/events/domain/event-modules"

const ALL = { payments: true, documentsLogistics: true, economics: true }

type Change = [from: FeeTerm["status"], to: FeeTerm["status"], at: string]

const term = (
  status: FeeTerm["status"],
  startsOn = "2027-07-10",
  history: Change[] = [],
  isTermCancelled = false,
): FeeTerm => ({
  status,
  isTermCancelled,
  startsOn: new Date(`${startsOn}T00:00:00.000Z`),
  history: history.map(([fromStatus, toStatus, at]) => ({
    fromStatus,
    toStatus,
    createdAt: new Date(at),
  })),
})

const person = (terms: FeeTerm[], name = "Jan Novák", birthDate = "2015-05-05") => {
  const [firstName = "", lastName = ""] = name.split(/\s+/)
  return { firstName, lastName, birthDate, terms }
}

describe("pricePerParticipantCzk", () => {
  it.each([
    [NO_OPTIONAL_MODULES, 30],
    [{ ...NO_OPTIONAL_MODULES, payments: true }, 45],
    [{ ...NO_OPTIONAL_MODULES, documentsLogistics: true }, 45],
    [{ ...NO_OPTIONAL_MODULES, economics: true }, 50],
    [{ payments: true, documentsLogistics: true, economics: false }, 60],
    [ALL, 80],
  ])("sums the base and the enabled modules (%j → %i Kč)", (modules, price) => {
    expect(pricePerParticipantCzk(modules)).toBe(price)
  })

  it("lists the base first and only the enabled modules", () => {
    expect(
      enabledFeeModules({ ...NO_OPTIONAL_MODULES, economics: true }).map((line) => line.module),
    ).toEqual(["base", "economics"])
  })
})

describe("isFeeParticipant", () => {
  const confirmedThenCancelled = (cancelledAt: string) => [
    term("CANCELLED", "2027-07-10", [
      ["TO_EVALUATE", "CONFIRMED", "2027-04-01T10:00:00Z"],
      ["CONFIRMED", "CANCELLED", cancelledAt],
    ]),
  ]

  it("counts someone confirmed in a term", () => {
    expect(isFeeParticipant([term("CONFIRMED")])).toBe(true)
  })

  it("counts an archived (confirmed and paid) term", () => {
    expect(isFeeParticipant([term("ARCHIVED")])).toBe(true)
  })

  it.each(["WAITLISTED", "TO_EVALUATE"] as const)("does not count %s", (status) => {
    expect(isFeeParticipant([term(status)])).toBe(false)
  })

  it("does not count someone rejected without ever being confirmed", () => {
    expect(
      isFeeParticipant([
        term("CANCELLED", "2027-07-10", [["TO_EVALUATE", "CANCELLED", "2027-05-01T10:00:00Z"]]),
      ]),
    ).toBe(false)
  })

  it("does not count someone cancelled before their term started", () => {
    expect(isFeeParticipant(confirmedThenCancelled("2027-07-09T10:00:00Z"))).toBe(false)
  })

  it("counts someone cancelled on the first day of their term or later", () => {
    expect(isFeeParticipant(confirmedThenCancelled("2027-07-10T08:00:00Z"))).toBe(true)
    expect(isFeeParticipant(confirmedThenCancelled("2027-07-12T08:00:00Z"))).toBe(true)
  })

  it("reads the cancellation day in Prague time", () => {
    // 23:30 UTC on 9 July is 01:30 on 10 July in Prague, the day the term starts.
    expect(isFeeParticipant(confirmedThenCancelled("2027-07-09T23:30:00Z"))).toBe(true)
  })

  it("counts someone who still has a confirmed term after cancelling another before its start", () => {
    const cancelled = confirmedThenCancelled("2027-05-01T10:00:00Z")[0] as FeeTerm
    expect(isFeeParticipant([cancelled, term("CONFIRMED", "2027-08-01")])).toBe(true)
  })

  it("counts an application confirmed on arrival that is cancelled after the start", () => {
    // Automatic evaluation writes no change into CONFIRMED: the history starts at the cancellation.
    const history: Change[] = [["CONFIRMED", "CANCELLED", "2027-07-12T08:00:00Z"]]
    expect(isFeeParticipant([term("CANCELLED", "2027-07-10", history)])).toBe(true)
  })

  it("does not count an application confirmed on arrival that is cancelled before the start", () => {
    const history: Change[] = [["CONFIRMED", "CANCELLED", "2027-07-01T08:00:00Z"]]
    expect(isFeeParticipant([term("CANCELLED", "2027-07-10", history)])).toBe(false)
  })

  it("does not count a substitute cancelled at the start after being moved off the term", () => {
    const history: Change[] = [
      ["TO_EVALUATE", "CONFIRMED", "2027-04-01T10:00:00Z"],
      ["CONFIRMED", "WAITLISTED", "2027-05-01T10:00:00Z"],
      ["WAITLISTED", "CANCELLED", "2027-07-10T08:00:00Z"],
    ]
    expect(isFeeParticipant([term("CANCELLED", "2027-07-10", history)])).toBe(false)
  })
})

describe("isFeeParticipant in both evaluation modes", () => {
  it("gives the same answer whether the confirmation was manual or on arrival", () => {
    // Confirmed for July and August; July moved to the substitutes before it started, August
    // cancelled in the middle of July.
    const july = (confirmedBy: Change[]) =>
      term("WAITLISTED", "2027-07-01", [
        ...confirmedBy,
        ["CONFIRMED", "WAITLISTED", "2027-06-20T10:00:00Z"],
      ])
    const august = (confirmedBy: Change[]) =>
      term("CANCELLED", "2027-08-01", [
        ...confirmedBy,
        ["CONFIRMED", "CANCELLED", "2027-07-15T10:00:00Z"],
      ])
    const manual: Change[] = [["TO_EVALUATE", "CONFIRMED", "2027-04-01T10:00:00Z"]]

    expect(isFeeParticipant([july(manual), august(manual)])).toBe(true)
    expect(isFeeParticipant([july([]), august([])])).toBe(true)
  })
})

describe("firstBilledCancelledTermStart", () => {
  const cancelledAt = (day: string): Change[] => [["CONFIRMED", "CANCELLED", `${day}T10:00:00Z`]]

  it("is the start of a cancelled term whose participant was cancelled from it after the start", () => {
    const december = term("CANCELLED", "2027-12-10", cancelledAt("2027-12-12"), true)
    expect(firstBilledCancelledTermStart([person([december])])).toEqual(
      new Date("2027-12-10T00:00:00.000Z"),
    )
  })

  it("keeps the term of a participant who stayed confirmed or archived on it", () => {
    expect(
      firstBilledCancelledTermStart([person([term("ARCHIVED", "2027-12-10", [], true)])]),
    ).toEqual(new Date("2027-12-10T00:00:00.000Z"))
  })

  it("ignores a cancelled term nobody owes a fee on, and terms that were not cancelled", () => {
    const before = term("CANCELLED", "2027-12-10", cancelledAt("2027-12-01"), true)
    const open = term("CONFIRMED", "2027-11-01")
    expect(firstBilledCancelledTermStart([person([before, open])])).toBeNull()
  })
})

describe("firstBilledCancelledTermStart with several cancelled terms", () => {
  it("follows the participant count when the last cancellation lies in another term's span", () => {
    const december = term(
      "CANCELLED",
      "2027-12-10",
      [["CONFIRMED", "CANCELLED", "2027-12-01T10:00:00Z"]],
      true,
    )
    const january = term(
      "CANCELLED",
      "2028-01-10",
      [["CONFIRMED", "CANCELLED", "2027-12-20T10:00:00Z"]],
      true,
    )
    const applications = [person([december, january])]
    expect(countFeeParticipants(applications)).toBe(1)
    expect(firstBilledCancelledTermStart(applications)).toEqual(
      new Date("2027-12-10T00:00:00.000Z"),
    )
  })
})

describe("firstBilledCancelledTermStart after a late cancellation", () => {
  it("stays in the term that holds the fee, not in one cancelled before its start", () => {
    const december = term(
      "CANCELLED",
      "2027-12-10",
      [["CONFIRMED", "CANCELLED", "2027-12-01T10:00:00Z"]],
      true,
    )
    const january = term(
      "CANCELLED",
      "2028-01-10",
      [["CONFIRMED", "CANCELLED", "2028-01-12T10:00:00Z"]],
      true,
    )
    const applications = [person([december, january])]
    expect(countFeeParticipants(applications)).toBe(1)
    expect(firstBilledCancelledTermStart(applications)).toEqual(
      new Date("2028-01-10T00:00:00.000Z"),
    )
  })
})

describe("countFeeParticipants", () => {
  it("counts a person confirmed in two terms once", () => {
    expect(
      countFeeParticipants([person([term("CONFIRMED"), term("CONFIRMED", "2027-08-01")])]),
    ).toBe(1)
  })

  it("counts a person who applied to two terms separately once (D-045)", () => {
    expect(
      countFeeParticipants([
        person([term("CONFIRMED")], "Jan Novák"),
        person([term("CONFIRMED", "2027-08-01")], "jan  NOVAK"),
      ]),
    ).toBe(1)
  })

  it("counts people with the same name and a different birth date apart", () => {
    expect(
      countFeeParticipants([
        person([term("CONFIRMED")], "Jan Novák", "2015-05-05"),
        person([term("CONFIRMED")], "Jan Novák", "2016-06-06"),
      ]),
    ).toBe(2)
  })

  it("counts a person once any of their applications counts", () => {
    expect(
      countFeeParticipants([
        person([term("WAITLISTED")]),
        person([term("CONFIRMED", "2027-08-01")]),
      ]),
    ).toBe(1)
  })
})

describe("computeEventFee", () => {
  it("multiplies participants by the price of the enabled modules", () => {
    const fee = computeEventFee({
      modules: ALL,
      participants: 28,
      isFree: false,
    })
    expect(fee).toMatchObject({ pricePerParticipantCzk: 80, feeCzk: 2240, isFree: false })
  })

  it("is zero for the first event but keeps the price and the modules", () => {
    const fee = computeEventFee({
      modules: ALL,
      participants: 24,
      isFree: true,
    })
    expect(fee).toMatchObject({ pricePerParticipantCzk: 80, feeCzk: 0, isFree: true })
    expect(fee.modules).toHaveLength(4)
  })

  it("is zero without participants", () => {
    expect(computeEventFee({ modules: ALL, participants: 0, isFree: false }).feeCzk).toBe(0)
  })
})

describe("freeEventId", () => {
  const rollout = "2026-12-22T13:05:00Z"
  const createdAt = new Date(rollout)
  it("offers a free event only to an eligible organization without events", () => {
    expect(isNextEventFree({ createdAt, events: [] }, rollout)).toBe(true)
    expect(isNextEventFree({ createdAt: new Date(0), events: [] }, rollout)).toBe(false)
    expect(isNextEventFree({ createdAt, events: [{ id: "first", createdAt }] }, rollout)).toBe(
      false,
    )
  })

  it("uses organization creation, including the rollout instant, even for later events", () => {
    const events = [{ id: "event", createdAt: new Date(createdAt.getTime() + 1000) }]
    expect(
      freeEventId({ createdAt: new Date(createdAt.getTime() - 1), events }, rollout),
    ).toBeNull()
    expect(freeEventId({ createdAt, events }, rollout)).toBe("event")
    expect(freeEventId({ createdAt: new Date(createdAt.getTime() + 1), events }, rollout)).toBe(
      "event",
    )
  })

  it("is the event created first, and the id breaks a tie", () => {
    const at = new Date("2027-01-01T00:00:00Z")
    expect(
      freeEventId(
        {
          createdAt,
          events: [
            { id: "b", createdAt: new Date("2027-02-01T00:00:00Z") },
            { id: "z", createdAt: at },
            { id: "a", createdAt: at },
          ],
        },
        rollout,
      ),
    ).toBe("a")
    expect(freeEventId({ createdAt, events: [] }, rollout)).toBeNull()
  })
})

describe("issued fees", () => {
  it("keeps a zero invoice even after participants are added", () => {
    const current = computeEventFee({ modules: ALL, participants: 5, isFree: false })
    const snapshot = { feeParticipants: 0, feePricePerParticipantCzk: 30, feeBaseCzk: 0 }
    expect(applyFeeSnapshot(current, snapshot)).toEqual({
      ...current,
      participants: 0,
      pricePerParticipantCzk: 30,
      feeCzk: 0,
    })
  })

  it("does not transfer the free offer past an invoiced oldest event", () => {
    const createdAt = new Date("2027-01-01")
    const events = [
      { id: "oldest", createdAt, feeBaseCzk: 0 },
      { id: "next", createdAt: new Date("2027-02-01"), feeBaseCzk: null },
    ]
    expect(freeEventId({ createdAt, events }, "2026-01-01")).toBeNull()
  })
})

describe("sumEventFees", () => {
  it("counts participants on free events and adds the individual fees", () => {
    const free = computeEventFee({
      modules: ALL,
      participants: 5,
      isFree: true,
    })
    const paid = computeEventFee({
      modules: NO_OPTIONAL_MODULES,
      participants: 3,
      isFree: false,
    })
    expect(sumEventFees([free, paid])).toEqual({ participants: 8, feeCzk: 90 })
  })

  it("returns zero participants and zero fees without events", () => {
    expect(sumEventFees([])).toEqual({ participants: 0, feeCzk: 0 })
  })
})

describe("groupAdminFees", () => {
  const event = (
    organizationId: string,
    organizationName: string,
    name: string,
    firstTermStartsOn: string,
    participants: number,
    isFree = false,
  ) => ({
    organizationId,
    organizationName,
    eventId: name,
    name,
    firstTermStartsOn,
    ...computeEventFee({ modules: ALL, participants, isFree: isFree }),
  })

  it("sums per organization, sorts organizations by name and events by their start", () => {
    const fees = groupAdminFees([
      event("o2", "Skauti", "Jaro", "2027-04-10", 24, true),
      event("o1", "Alpine", "Léto", "2027-07-12", 42),
      event("o1", "Alpine", "Zima", "2027-02-02", 28),
      event("o2", "Skauti", "Léto", "2027-07-05", 56),
    ])
    expect(fees.organizations.map((group) => group.name)).toEqual(["Alpine", "Skauti"])
    expect(fees.organizations[0]?.events.map((item) => item.name)).toEqual(["Zima", "Léto"])
    expect(fees.organizations[0]).toMatchObject({ participants: 70, feeCzk: 28 * 80 + 42 * 80 })
    expect(fees).toMatchObject({
      organizationCount: 2,
      eventCount: 4,
      freeEventCount: 1,
      participants: 150,
      feeCzk: (28 + 42 + 56) * 80,
    })
  })

  it("is empty without events", () => {
    expect(groupAdminFees([])).toMatchObject({ organizationCount: 0, eventCount: 0, feeCzk: 0 })
  })
})
