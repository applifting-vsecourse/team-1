import { describe, expect, it } from "vitest"

import { eventSetupSteps } from "./event-setup-steps"

const ready = {
  missing: [],
  termCount: 1,
  allTermsStarted: false,
  evaluationModePending: false,
  registrationLaunchedAt: null,
  scheduledRegistrationAt: null,
}

describe("eventSetupSteps", () => {
  it("keeps capacity incomplete without a term and still offers the evaluation settings", () => {
    const { done, items } = eventSetupSteps({
      ...ready,
      termCount: 0,
      missing: ["TERM", "EVALUATION_MODE"],
      evaluationModePending: true,
    })

    expect(done).toBe(0)
    expect(items.filter((step) => step.isCurrent).map((step) => step.id)).toEqual(["TERM"])
    expect(items.map((step) => step.link?.label)).toEqual([
      "overview.setup.addTerm",
      undefined,
      "overview.setup.openSettings",
      undefined,
    ])
  })

  it("keeps completed terms and rooms editable while launch is the next step", () => {
    const { done, items } = eventSetupSteps(ready)

    expect(done).toBe(3)
    expect(items.find((step) => step.isCurrent)?.id).toBe("LAUNCH")
    expect(items.map((step) => step.link?.label)).toEqual([
      "publicPage.editTerms",
      "overview.setup.setCapacity",
      undefined,
      undefined,
    ])
  })

  it("reopens the term step when all terms have started and counts a scheduled launch", () => {
    const { done, items } = eventSetupSteps({
      ...ready,
      allTermsStarted: true,
      scheduledRegistrationAt: "2027-01-01T10:00:00Z",
    })

    expect(done).toBe(3)
    expect(items.find((step) => step.isCurrent)).toMatchObject({
      id: "TERM",
      hint: "registration.addUpcomingTerm",
      link: { label: "terms.add" },
    })
  })
})
