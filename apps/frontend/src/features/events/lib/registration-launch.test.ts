import { describe, expect, it } from "vitest"

import { checkLaunchTime } from "./registration-launch"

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
  ])("judges %s %s", (date, time, current, error) => {
    expect(checkLaunchTime(date, time, current, now)).toEqual(
      error ? { error } : { scheduledFor: `${date}T${time}` },
    )
  })
})
