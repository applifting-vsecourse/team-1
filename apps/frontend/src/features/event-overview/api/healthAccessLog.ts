import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api, apiErrorCode } from "@/lib/api-client"
import { eventOverviewKeys } from "@/lib/queryKeys"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const entrySchema = z.object({
  id: z.string(),
  kind: z.enum(["VIEWED", "PRINTED", "EXPORTED", "ENTERED", "CHANGED"]),
  subject: z.enum(["HEALTH", "MEALS", "KITCHEN_SUMMARY", "DOCUMENT"]),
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
})

export type HealthAccessPage = z.infer<typeof pageSchema>

export const HEALTH_ACCESS_PAGE_SIZE = 20

/** Whose records: an application, or a member of the organizing team. */
export type HealthAccessOwner = { applicationId: string } | { teamMemberId: string }

/**
 * `GET /api/organizer/applications/:id/health-access-log` or `GET /api/organizer/team-members/:id/health-access-log`
 * — who did what with the restrictions, newest first. Reading the audit trail is independent of reading the
 * underlying restrictions. `page` starts at 0 here; `upTo` is the newest record of the first page, which later
 * pages are counted from.
 */
export const healthAccessPageQueryOptions = (owner: HealthAccessOwner, page = 0, upTo?: string) => {
  const [ownerId, path] =
    "applicationId" in owner
      ? [owner.applicationId, "applications"]
      : [owner.teamMemberId, "team-members"]
  return queryOptions({
    queryKey: [...eventOverviewKeys.healthAccessLogPage(ownerId, page, upTo), path, owner] as const,
    queryFn: async ({ client, signal }) => {
      try {
        return pageSchema.parse(
          await api
            .get(`organizer/${path}/${encodeURIComponent(ownerId)}/health-access-log`, {
              searchParams: { page: page + 1, ...(upTo && { upTo }) },
              // `gcTime: 0` keeps a query that is still loading; aborting the request lets it go.
              signal,
            })
            .json(),
        )
      } catch (error) {
        // The application cached by the detail goes too: it is read again before it is shown.
        if ("applicationId" in owner && apiErrorCode(error) === "FORBIDDEN") {
          client.removeQueries({
            queryKey: overviewKeys.paymentsOf(owner.applicationId),
            exact: true,
          })
        }
        throw error
      }
    },
    refetchOnWindowFocus: true,
    // Nothing is kept once off screen: a page read earlier must not come back after the access was
    // taken away, or with an outdated total.
    gcTime: 0,
  })
}

export const healthAccessLogQueryOptions = (applicationId: string, page = 0, upTo?: string) =>
  healthAccessPageQueryOptions({ applicationId }, page, upTo)
