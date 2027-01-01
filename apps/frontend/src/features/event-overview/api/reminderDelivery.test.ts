import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"

import { paymentOverviewQueryOptions } from "./paymentOverview"
import { paymentQueryOptions } from "./payments"

describe("payment reminder delivery", () => {
  it.each([null, "2026-01-01"])("refreshes only while queued (delivered %s)", (deliveredAt) => {
    const client = new QueryClient()
    const overview = paymentOverviewQueryOptions("event")
    const detail = paymentQueryOptions("application")
    const entries = [
      { lastReminderAt: null, lastReminderDeliveredAt: null },
      { lastReminderAt: "2026-01-01", lastReminderDeliveredAt: deliveredAt },
    ]
    const terms = entries.map((entry) => ({
      paymentReminderSentAt: entry.lastReminderAt,
      paymentReminderDeliveredAt: entry.lastReminderDeliveredAt,
    }))
    client.setQueryData(overview.queryKey, { entries })
    client.setQueryData(detail.queryKey, { terms })
    const expected = deliveredAt ? false : 5000
    expect(overview.refetchInterval(client.getQueryCache().build(client, overview))).toBe(expected)
    expect(detail.refetchInterval(client.getQueryCache().build(client, detail))).toBe(expected)
  })
})
