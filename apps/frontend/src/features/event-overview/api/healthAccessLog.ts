import { infiniteQueryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { eventOverviewKeys } from "@/lib/queryKeys"

const entrySchema = z.object({
  id: z.string(),
  kind: z.enum(["VIEWED", "PRINTED", "EXPORTED", "ENTERED", "CHANGED"]),
  subject: z.enum(["HEALTH", "MEALS", "KITCHEN_SUMMARY"]),
  /** The term of a kitchen summary; null for the others or once the term is gone. */
  term: z
    .object({ name: z.string().nullable(), startsOn: z.string(), endsOn: z.string() })
    .nullable(),
  at: z.string(),
  author: z.string(),
})
export type HealthAccessEntry = z.infer<typeof entrySchema>

const pageSchema = z.object({
  total: z.number().int(),
  items: z.array(entrySchema),
  nextCursor: z.string().nullable(),
})

export type HealthAccessPage = z.infer<typeof pageSchema>

/**
 * `GET /api/organizer/applications/:id/health-access-log` — who did what with the restrictions, newest first, ten
 * per page. Never refetched on focus on its own: the page that shows it already reads the data it logs.
 */
export const healthAccessLogQueryOptions = (applicationId: string) =>
  infiniteQueryOptions({
    queryKey: eventOverviewKeys.healthAccessLog(applicationId),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) =>
      pageSchema.parse(
        await api
          .get(`organizer/applications/${encodeURIComponent(applicationId)}/health-access-log`, {
            searchParams: pageParam ? { cursor: pageParam } : {},
          })
          .json(),
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchOnWindowFocus: false,
  })
