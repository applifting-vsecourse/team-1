import { describe, expect, it } from "vitest"

import { checkLaunchTime, currentLaunchError, isLaunchTooLate } from "./registration-launch"

describe("checkLaunchTime", () => {
  // 23:30 on 5 July in Prague, still 21:30 in UTC.
  const now = new Date("2027-07-05T21:30:00Z")
  const terms = [{ startsOn: "2027-07-19" }]

  it.each([
    ["2027-07-05", "23:45", terms, undefined],
    ["2027-07-05", "23:30", terms, "REGISTRATION_TIME_IN_PAST"],
    ["2027-07-04", "09:00", terms, "REGISTRATION_AFTER_TERM_START"],
    ["2027-07-18", "23:59", terms, undefined],
    ["2027-07-19", "00:00", terms, "REGISTRATION_AFTER_TERM_START"],
    [
      "2027-07-20",
      "09:00",
      [{ startsOn: "2027-07-05" }, ...terms],
      "REGISTRATION_AFTER_TERM_START",
    ],
    ["2027-07-20", "09:00", [{ startsOn: "2027-07-05" }], undefined],
    ["2028-01-01", "09:00", [], undefined],
    ["2027-07-04", "09:00", [], "REGISTRATION_TIME_IN_PAST"],
    ["2027-07-04", "09:00", [{ startsOn: "2027-07-05" }], "REGISTRATION_TIME_IN_PAST"],
  ])("judges %s %s", (date, time, current, error) => {
    expect(checkLaunchTime(date, time, current, now)).toEqual(
      error ? { error } : { scheduledFor: `${date}T${time}` },
    )
  })
})

describe("currentLaunchError", () => {
  it("keeps a past day wrong once the last upcoming term has started", () => {
    const shown = "REGISTRATION_AFTER_TERM_START"
    expect(currentLaunchError(shown, "2027-05-31", "2027-06-02", undefined)).toBe(
      "REGISTRATION_TIME_IN_PAST",
    )
    expect(currentLaunchError(shown, "2027-06-03", "2027-06-02", undefined)).toBeNull()
  })
})

describe("isLaunchTooLate", () => {
  // 19 July in Prague, still 18 July in UTC.
  const event = {
    scheduledRegistrationAt: "2027-07-18T22:00:00.000Z",
    registrationLaunchedAt: null,
  }

  it("counts a term that begins on the launch day, not one that begins later", () => {
    expect(isLaunchTooLate(event, ["2027-07-19"], "2027-07-01")).toBe(true)
    expect(isLaunchTooLate(event, ["2027-07-20"], "2027-07-01")).toBe(false)
  })
})
