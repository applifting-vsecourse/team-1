import { EMAIL_JOB_OUTDATED } from "@/core/email/queue/email-job.repository"
import { deliveryIssueNotification, deliveryIssueWindow } from "./delivery-issue"

describe("deliveryIssueWindow", () => {
  it("includes both endpoints of the last 30 days to the millisecond", () => {
    const now = new Date("2026-04-15T12:34:56.789Z")
    expect(deliveryIssueWindow(now)).toEqual({
      gte: new Date("2026-03-16T12:34:56.789Z"),
      lte: new Date("2026-04-15T12:34:56.789Z"),
    })
  })
})

describe("deliveryIssueNotification", () => {
  it.each([
    ["RETURNED", null],
    ["FAILED", "Rejected"],
    ["UNCERTAIN", "Timeout"],
    ["UNCERTAIN", EMAIL_JOB_OUTDATED],
  ] as const)("notifies organizers of %s (%s)", (status, error) => {
    expect(deliveryIssueNotification(status, error)).toEqual({
      accountType: "ORGANIZER",
      type: "EMAIL_DELIVERY",
      kind: "EMAIL_DELIVERY_ISSUE",
    })
  })

  it("ignores an outdated message that was never sent", () => {
    expect(deliveryIssueNotification("FAILED", EMAIL_JOB_OUTDATED)).toBeNull()
  })
})
