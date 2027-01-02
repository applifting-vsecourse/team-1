import { QueryClient } from "@tanstack/react-query"
import { expect, it } from "vitest"

import { eventOverviewKeys } from "@/lib/queryKeys"

import { healthAccessPageQueryOptions } from "./healthAccessLog"

it("invalidates only the application's pages when a team member has the same ID", async () => {
  const client = new QueryClient()
  const application = healthAccessPageQueryOptions({ applicationId: "id" }, 1, "first").queryKey
  const member = healthAccessPageQueryOptions({ teamMemberId: "id" }, 1, "first").queryKey
  client.setQueryData(application, { total: 0, items: [] })
  client.setQueryData(member, { total: 0, items: [] })

  await client.invalidateQueries({ queryKey: eventOverviewKeys.healthAccessLog("id") })

  expect(client.getQueryState(application)?.isInvalidated).toBe(true)
  expect(client.getQueryState(member)?.isInvalidated).toBe(false)
})
