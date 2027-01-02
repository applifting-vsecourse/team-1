import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const attentionSchema = z.object({
  toEvaluateCount: z.number().int(),
  substituteCount: z.number().int(),
  debt: z.object({
    debtorCount: z.number().int(),
    overdueCount: z.number().int(),
    totalDebtCzk: z.number().int(),
  }),
  changeRequestCount: z.number().int(),
  missingDocumentCount: z.number().int(),
  /** `yyyy-MM-dd` of the nearest deadline among documents someone still owes; `null` = none. */
  nearestDocumentDue: z.string().nullable(),
  emailDeliveryIssues: z.object({
    failed: z.number().int(),
    uncertain: z.number().int(),
    returned: z.number().int().default(0),
  }),
  transportOverCapacity: z.object({ count: z.number().int(), termId: z.string().nullable() }),
})
export type Attention = z.infer<typeof attentionSchema>

/** `GET /api/organizer/events/:eventId/attention` — counts of the overview cards. */
export const attentionQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: overviewKeys.attention(eventId),
    // The counts depend on terms, applications, payments and transport changed all over the app:
    // never show the cached ones while the overview loads, instead of resetting them everywhere.
    gcTime: 0,
    queryFn: async ({ signal }) =>
      attentionSchema.parse(
        await api
          .get(`organizer/events/${encodeURIComponent(eventId)}/attention`, { signal })
          .json(),
      ),
  })
