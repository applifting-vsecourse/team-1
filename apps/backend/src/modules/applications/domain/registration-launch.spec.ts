import {
  decideRegistrationLaunch,
  hasPublicRegistrationLink,
  parsePragueLaunchTime,
  RegistrationLaunchState,
  scheduleChanged,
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

describe("hasPublicRegistrationLink", () => {
  const draft = {
    registrationScheduleChanged: false,
    scheduledRegistrationAt: null,
    registrationLaunchedAt: null,
  }
  const time = new Date("2099-06-01T10:00:00Z")

  it("keeps a never-scheduled draft private", () => {
    expect(hasPublicRegistrationLink(draft)).toBe(false)
  })

  it.each([
    ["scheduling", { ...draft, scheduledRegistrationAt: time }],
    [
      "rescheduling",
      { ...draft, scheduledRegistrationAt: time, registrationScheduleChanged: true },
    ],
    ["cancelling the schedule", { ...draft, registrationScheduleChanged: true }],
    ["launching", { ...draft, registrationLaunchedAt: time }],
  ] as const)("makes the link available after %s", (_, state) => {
    expect(hasPublicRegistrationLink(state)).toBe(true)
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
    registrationScheduleChanged: false,
    scheduledRegistrationAt: null,
    registrationLaunchedAt: null,
    evaluationModePending: false,
    terms: [term],
  }

  it("only flags real changes and remembers a cancellation when scheduling again", () => {
    const scheduled = { ...ready, scheduledRegistrationAt: due }
    expect(scheduleChanged(ready, null)).toBe(false)
    expect(scheduleChanged(ready, due)).toBe(false)
    expect(scheduleChanged(scheduled, new Date(due))).toBe(false)
    expect(scheduleChanged(scheduled, now)).toBe(true)
    expect(scheduleChanged(scheduled, null)).toBe(true)
    expect(scheduleChanged({ ...ready, registrationScheduleChanged: true }, now)).toBe(true)
  })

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
