import {
  computeEventFee,
  countFeeParticipants,
  enabledFeeModules,
  FeeTerm,
  firstEventId,
  groupAdminFees,
  isFeeParticipant,
  pricePerParticipantCzk,
} from "@/modules/events/domain/event-fee"
import { NO_OPTIONAL_MODULES } from "@/modules/events/domain/event-modules"

const ALL = { payments: true, documentsLogistics: true, economics: true }

const term = (
  status: FeeTerm["status"],
  startsOn = "2027-07-10",
  history: [FeeTerm["status"], string][] = [],
): FeeTerm => ({
  status,
  startsOn: new Date(`${startsOn}T00:00:00.000Z`),
  history: history.map(([toStatus, at]) => ({ toStatus, createdAt: new Date(at) })),
})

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
  it("counts someone confirmed in a term", () => {
    expect(isFeeParticipant([term("CONFIRMED")])).toBe(true)
  })

  it("counts someone confirmed once, however many terms they have", () => {
    expect(
      countFeeParticipants([{ terms: [term("CONFIRMED"), term("CONFIRMED", "2027-08-01")] }]),
    ).toBe(1)
  })

  it("counts an archived (confirmed and paid) term", () => {
    expect(isFeeParticipant([term("ARCHIVED")])).toBe(true)
  })

  it.each(["WAITLISTED", "TO_EVALUATE"] as const)("does not count %s", (status) => {
    expect(isFeeParticipant([term(status)])).toBe(false)
  })

  it("does not count someone rejected without ever being confirmed", () => {
    expect(
      isFeeParticipant([term("CANCELLED", "2027-07-10", [["CANCELLED", "2027-05-01T10:00:00Z"]])]),
    ).toBe(false)
  })

  it("does not count someone cancelled before their term started", () => {
    const history: [FeeTerm["status"], string][] = [
      ["CONFIRMED", "2027-04-01T10:00:00Z"],
      ["CANCELLED", "2027-07-09T10:00:00Z"],
    ]
    expect(isFeeParticipant([term("CANCELLED", "2027-07-10", history)])).toBe(false)
  })

  it("counts someone cancelled on the first day of their term or later", () => {
    const history = (cancelledAt: string): [FeeTerm["status"], string][] => [
      ["CONFIRMED", "2027-04-01T10:00:00Z"],
      ["CANCELLED", cancelledAt],
    ]
    expect(
      isFeeParticipant([term("CANCELLED", "2027-07-10", history("2027-07-10T08:00:00Z"))]),
    ).toBe(true)
    expect(
      isFeeParticipant([term("CANCELLED", "2027-07-10", history("2027-07-12T08:00:00Z"))]),
    ).toBe(true)
  })

  it("reads the cancellation day in Prague time", () => {
    const history: [FeeTerm["status"], string][] = [
      ["CONFIRMED", "2027-04-01T10:00:00Z"],
      // 23:30 UTC on 9 July is 01:30 on 10 July in Prague, the day the term starts.
      ["CANCELLED", "2027-07-09T23:30:00Z"],
    ]
    expect(isFeeParticipant([term("CANCELLED", "2027-07-10", history)])).toBe(true)
  })

  it("counts someone who still has a confirmed term after cancelling another before its start", () => {
    const cancelled = term("CANCELLED", "2027-07-10", [
      ["CONFIRMED", "2027-04-01T10:00:00Z"],
      ["CANCELLED", "2027-05-01T10:00:00Z"],
    ])
    expect(isFeeParticipant([cancelled, term("CONFIRMED", "2027-08-01")])).toBe(true)
  })
})

describe("computeEventFee", () => {
  it("multiplies participants by the price of the enabled modules", () => {
    const fee = computeEventFee({
      modules: ALL,
      participants: 28,
      isFirstEventOfOrganization: false,
    })
    expect(fee).toMatchObject({ pricePerParticipantCzk: 80, feeCzk: 2240, isFree: false })
  })

  it("is zero for the first event but keeps the price and the modules", () => {
    const fee = computeEventFee({
      modules: ALL,
      participants: 24,
      isFirstEventOfOrganization: true,
    })
    expect(fee).toMatchObject({ pricePerParticipantCzk: 80, feeCzk: 0, isFree: true })
    expect(fee.modules).toHaveLength(4)
  })

  it("is zero without participants", () => {
    expect(
      computeEventFee({ modules: ALL, participants: 0, isFirstEventOfOrganization: false }).feeCzk,
    ).toBe(0)
  })
})

describe("firstEventId", () => {
  it("is the event created first, and the id breaks a tie", () => {
    const at = new Date("2027-01-01T00:00:00Z")
    expect(
      firstEventId([
        { id: "b", createdAt: new Date("2027-02-01T00:00:00Z") },
        { id: "z", createdAt: at },
        { id: "a", createdAt: at },
      ]),
    ).toBe("a")
    expect(firstEventId([])).toBeNull()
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
    ...computeEventFee({ modules: ALL, participants, isFirstEventOfOrganization: isFree }),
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
