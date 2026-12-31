import { describe, expect, it } from "vitest"

import type { EmailDeliveryIssue } from "@/features/event-overview/api/email-delivery-issues"
import { emailMessageKey } from "@/features/event-overview/lib/email-message-key"

const issue = (overrides: Partial<EmailDeliveryIssue>): EmailDeliveryIssue => ({
  id: "i1",
  applicationId: "a1",
  recipient: "jana@example.com",
  recipientName: "Jana Nováková",
  status: "FAILED",
  template: "APPLICATION_CHANGE",
  applicationChangeKind: null,
  lastAttemptAt: "2027-07-12T10:00:00.000Z",
  ...overrides,
})

describe("emailMessageKey", () => {
  it("names a message by its template", () => {
    expect(emailMessageKey(issue({ template: "TERM_CANCELLED" }))).toBe("termCancelled")
    expect(emailMessageKey(issue({ template: "PAYMENT_RECEIVED" }))).toBe("paymentReceived")
  })

  it("names a change of the application by its kind", () => {
    expect(emailMessageKey(issue({ applicationChangeKind: "WAITLISTED_AFTER_CONFIRMED" }))).toBe(
      "waitlisted",
    )
  })

  it("falls back to a general change for a missing or unknown kind", () => {
    expect(emailMessageKey(issue({}))).toBe("applicationChange")
    expect(emailMessageKey(issue({ applicationChangeKind: "toString" }))).toBe("applicationChange")
  })
})
