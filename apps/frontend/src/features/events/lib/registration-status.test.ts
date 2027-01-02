import { describe, expect, it } from "vitest"

import { getRegistrationStatus } from "./registration-status"

describe("getRegistrationStatus", () => {
  const launched = "2027-06-01T07:00:00.000Z"

  it.each([
    [launched, true, true, false, "closed"],
    [launched, true, false, false, "closed"],
    [launched, false, true, true, "paused"],
    [launched, false, true, false, "paused"],
    [launched, false, false, true, "open"],
    [launched, false, false, false, "inactive"],
    [null, true, false, false, "inactive"],
  ] as const)(
    "launch=%s, all started=%s, paused=%s, open=%s → %s",
    (registrationLaunchedAt, allTermsStarted, registrationPaused, applicationsOpen, expected) => {
      expect(
        getRegistrationStatus({
          registrationLaunchedAt,
          allTermsStarted,
          registrationPaused,
          applicationsOpen,
        }),
      ).toBe(expected)
    },
  )
})
