import { describe, expect, it } from "vitest"

import type { TermStatus } from "@/features/event-overview/api/termStatus"
import { offeredStatuses } from "@/features/event-overview/components/TermStatusChange/lib/offered-statuses"

const allowedStatuses: TermStatus[] = ["CONFIRMED", "WAITLISTED", "CANCELLED"]

describe("offeredStatuses", () => {
  it("moves a confirmed term to the waitlist only with a debt and never cancels it", () => {
    expect(offeredStatuses({ allowedStatuses, status: "CONFIRMED", owedCzk: 0 })).toEqual([
      "CONFIRMED",
    ])
    expect(offeredStatuses({ allowedStatuses, status: "CONFIRMED", owedCzk: 100 })).toEqual([
      "CONFIRMED",
      "WAITLISTED",
    ])
  })

  it("offers everything the server allows for the other statuses", () => {
    expect(offeredStatuses({ allowedStatuses, status: "TO_EVALUATE", owedCzk: 0 })).toEqual(
      allowedStatuses,
    )
  })
})
