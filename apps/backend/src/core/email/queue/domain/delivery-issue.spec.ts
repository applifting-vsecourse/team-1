import { EMAIL_JOB_OUTDATED } from "@/core/email/queue/email-job.repository"
import { deliveryIssueNotification } from "./delivery-issue"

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
