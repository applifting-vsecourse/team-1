import { describe, expect, it } from "vitest"

import { isAwaitingLaunch, launchRefreshInterval } from "./public-registration"

const scheduledRegistrationAt = "2027-06-01T07:00:00Z"
const launch = Date.parse(scheduledRegistrationAt)

describe("public registration", () => {
  it("keeps a cancelled plan visible without scheduling another refresh", () => {
    const cancelled = { scheduledRegistrationAt: null, registrationScheduleChanged: true }
    expect(isAwaitingLaunch(cancelled)).toBe(true)
    expect(launchRefreshInterval(cancelled)).toBe(false)
  })

  it("refreshes both public pages at launch and waits for server confirmation", () => {
    const scheduled = { scheduledRegistrationAt }
    expect(isAwaitingLaunch(scheduled)).toBe(true)
    expect(launchRefreshInterval(scheduled, launch - 120_000)).toBe(60_000)
    expect(launchRefreshInterval(scheduled, launch - 2_000)).toBe(2_000)
    expect(launchRefreshInterval(scheduled, launch)).toBe(5_000)
    const launched = { ...scheduled, registrationLaunchedAt: scheduledRegistrationAt }
    expect(isAwaitingLaunch(launched)).toBe(false)
    expect(launchRefreshInterval(launched)).toBe(false)
  })
})
