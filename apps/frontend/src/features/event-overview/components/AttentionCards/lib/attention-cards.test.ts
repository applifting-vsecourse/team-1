import i18n from "i18next"
import { describe, expect, it } from "vitest"

import { attentionCards } from "@/features/event-overview/components/AttentionCards/lib/attention-cards"

describe("attentionCards", () => {
  it("pairs each count with the filters of the list it counts", () => {
    const cards = attentionCards(
      {
        toEvaluateCount: 1,
        substituteCount: 2,
        debt: { debtorCount: 3, overdueCount: 1, totalDebtCzk: 500 },
        changeRequestCount: 4,
        missingDocumentCount: 5,
        nearestDocumentDue: null,
        emailDeliveryIssues: { failed: 0, uncertain: 0, returned: 0 },
        transportOverCapacity: { count: 0, termId: null },
      },
      i18n.getFixedT("en", "eventOverview"),
    )
    expect(cards.map(({ key, count, search }) => ({ key, count, search }))).toEqual([
      { key: "toEvaluate", count: 1, search: { status: "TO_EVALUATE" } },
      { key: "substitutes", count: 2, search: { status: "WAITLISTED", waitlist: "FREE_BED" } },
      { key: "debt", count: 3, search: { payment: "DEBT" } },
      { key: "requests", count: 4, search: { view: "CHANGE_REQUESTS" } },
      { key: "documents", count: 5, search: { document: "MISSING" } },
    ])
  })
})
