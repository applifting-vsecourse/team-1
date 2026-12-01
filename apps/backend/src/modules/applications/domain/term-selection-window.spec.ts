import { termAcceptsSelection } from "./term-selection-window"
import { todayInPrague } from "./waitlist-expiry"

describe("term selection (D-137)", () => {
  const term = { startsOn: new Date("2027-07-01"), endsOn: new Date("2027-07-03") }

  it.each([
    ["2027-06-30T21:59:59Z", true, true],
    ["2027-06-30T22:00:00Z", false, true],
    ["2027-07-03T21:59:59Z", false, true],
    ["2027-07-03T22:00:00Z", false, false],
  ])("evaluates the Prague calendar day at %s", (now, applicant, organizer) => {
    const today = todayInPrague(new Date(now))
    expect(termAcceptsSelection(term, today, false)).toBe(applicant)
    expect(termAcceptsSelection(term, today, true)).toBe(organizer)
  })
})
