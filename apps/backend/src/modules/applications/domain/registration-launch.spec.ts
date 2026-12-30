import {
  decideRegistrationLaunch,
  parsePragueLaunchTime,
  RegistrationLaunchState,
} from "./registration-launch"

describe("parsePragueLaunchTime", () => {
  it.each([
    ["2027-01-15T09:00", "2027-01-15T08:00:00.000Z"],
    ["2027-07-15T09:00", "2027-07-15T07:00:00.000Z"],
    // 02:30 occurs twice at the end of daylight saving time.
    ["2027-10-31T02:30", "2027-10-31T00:30:00.000Z"],
  ])("converts %s from Prague to %s", (local, utc) => {
    expect(parsePragueLaunchTime(local)?.toISOString()).toBe(utc)
  })

  it.each([
    "2027-03-28T02:30",
    "2027-02-29T10:00",
    "2027-01-01T24:00",
    "2027-01-01T09:00Z",
    "2027-01-01",
  ])("rejects a nonexistent or incorrectly formatted local time %s", (local) => {
    expect(parsePragueLaunchTime(local)).toBeNull()
  })
})

describe("decideRegistrationLaunch", () => {
  const now = new Date("2027-06-01T10:00:00Z")
  const due = new Date("2027-06-01T09:00:00Z")
  const term = {
    startsOn: new Date("2027-07-01"),
    endsOn: new Date("2027-07-07"),
    roomCount: 1,
  }
  const ready: RegistrationLaunchState = {
    scheduledRegistrationAt: null,
    registrationLaunchedAt: null,
    evaluationModePending: false,
    terms: [term],
  }

  it("keeps a missed schedule editable until an upcoming term is available", () => {
    const state = {
      ...ready,
      scheduledRegistrationAt: due,
      terms: [{ ...term, startsOn: new Date("2027-06-01") }],
    }
    expect(decideRegistrationLaunch(state, { launchNow: true }, now)).toEqual({
      kind: "reject",
      rejection: "REGISTRATION_NOT_READY",
    })
    expect(decideRegistrationLaunch(state, { scheduledFor: null }, now)).toEqual({
      kind: "schedule",
      scheduledAt: null,
    })
  })

  it("would persist the due launch before rejecting a schedule edit", () => {
    expect(
      decideRegistrationLaunch(
        { ...ready, scheduledRegistrationAt: due },
        { scheduledFor: null },
        now,
      ),
    ).toEqual({
      kind: "launch",
      rejection: "REGISTRATION_ALREADY_LAUNCHED",
    })
  })

  it("rejects cancellation after launch regardless of the current event requirements", () => {
    expect(
      decideRegistrationLaunch(
        { ...ready, registrationLaunchedAt: due, terms: [] },
        { scheduledFor: null },
        now,
      ),
    ).toEqual({
      kind: "reject",
      rejection: "REGISTRATION_ALREADY_LAUNCHED",
    })
  })
})
