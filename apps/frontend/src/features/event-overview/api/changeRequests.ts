import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const changeRequestSchema = z.object({
  id: z.string(),
  applicationId: z.string(),
  eventId: z.string(),
  participantName: z.string(),
  participantGender: z.enum(["FEMALE", "MALE"]),
  currentTermIds: z.array(z.string()),
  requestedTermIds: z.array(z.string()),
  /** `HEALTH`: a change of the health restriction; the term fields are then empty. */
  kind: z.enum(["TERMS", "HEALTH"]),
  currentHealthNote: z.string().nullable(),
  requestedHealthNote: z.string().nullable(),
  currentPriceCzk: z.number().int(),
  requestedPriceCzk: z.number().int(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  rejectionReason: z.string().nullable(),
  createdAt: z.string(),
  reviewedAt: z.string().nullable(),
  terms: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable(),
      startsOn: z.string(),
      endsOn: z.string(),
      priceCzk: z.number().int(),
    }),
  ),
})
export type EventChangeRequest = z.infer<typeof changeRequestSchema>

export const eventChangeRequestsQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: overviewKeys.changeRequests(eventId),
    queryFn: async () =>
      z
        .array(changeRequestSchema)
        .parse(
          await api.get(`organizer/events/${encodeURIComponent(eventId)}/change-requests`).json(),
        ),
  })

export const eventChangeRequestQueryOptions = (
  eventId: string,
  requestId: string,
  reviewId?: string,
) =>
  queryOptions({
    queryKey: reviewId
      ? overviewKeys.changeRequestReview(eventId, requestId, reviewId)
      : overviewKeys.changeRequest(eventId, requestId),
    ...(reviewId && { gcTime: 0, staleTime: "static" as const }),
    queryFn: async ({ signal }) =>
      changeRequestSchema.parse(
        await api
          .get(
            `organizer/events/${encodeURIComponent(eventId)}/change-requests/${encodeURIComponent(requestId)}`,
            { signal },
          )
          .json(),
      ),
  })

export async function decideChangeRequest(
  eventId: string,
  requestId: string,
  decision: "approve" | "reject",
  reason?: string,
): Promise<void> {
  await api.patch(
    `organizer/events/${encodeURIComponent(eventId)}/change-requests/${encodeURIComponent(requestId)}/${decision}`,
    { json: decision === "reject" ? { reason } : {} },
  )
}
