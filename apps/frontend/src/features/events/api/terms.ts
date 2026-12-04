import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { eventKeys } from "@/features/events/api/events"

export const termSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  name: z.string().nullable(),
  /** ISO dates, `2027-07-12`. */
  startsOn: z.string(),
  endsOn: z.string(),
  priceCzk: z.number().int(),
  roomMode: z.enum(["GENDERED", "SHARED"]),
  roomCount: z.number().int(),
  /** All beds of the term's own rooms. */
  capacity: z.number().int(),
  confirmedCount: z.number().int(),
  waitlistedCount: z.number().int(),
  /** Applications waiting for the organizer's decision (manual evaluation mode). */
  toEvaluateCount: z.number().int(),
  cancelledAt: z.string().nullable(),
  cancelReason: z.string().nullable(),
})
export type EventTerm = z.infer<typeof termSchema>

const cancelledTermSchema = termSchema.extend({
  /** Applications cancelled with the term: every status but archived. */
  cancelledApplications: z.number().int(),
})
export type CancelledTerm = z.infer<typeof cancelledTermSchema>

export type TermInput = {
  /** Blank means no name (D-053). */
  name: string
  startsOn: string
  endsOn: string
  priceCzk: number
}

export const termKeys = {
  list: (eventId: string) => [...eventKeys.detail(eventId), "terms"] as const,
  cancellationStatus: (eventId: string) =>
    [...termKeys.list(eventId), "cancellation-status"] as const,
}

const termsPath = (eventId: string) => `organizer/events/${encodeURIComponent(eventId)}/terms`

async function fetchTerms(eventId: string): Promise<EventTerm[]> {
  return z.array(termSchema).parse(await api.get(termsPath(eventId)).json())
}

/** `GET /api/organizer/events/:eventId/terms` — active terms by date, then cancelled ones. */
export const termsQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: termKeys.list(eventId),
    queryFn: () => fetchTerms(eventId),
  })

// Keep failed dialog requests from replacing the terms page with its list error state.
export const termCancellationStatusQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: termKeys.cancellationStatus(eventId),
    queryFn: () => fetchTerms(eventId),
    networkMode: "always",
    refetchOnMount: "always",
  })

/** `POST /api/organizer/events/:eventId/terms`. */
export async function createTerm(eventId: string, input: TermInput): Promise<EventTerm> {
  return termSchema.parse(await api.post(termsPath(eventId), { json: input }).json())
}

export async function createTermSeries(eventId: string, terms: TermInput[]): Promise<void> {
  await api.post(`${termsPath(eventId)}/series`, { json: { terms } })
}

export async function duplicateTerm(
  eventId: string,
  termId: string,
  input: TermInput & { includeExtraBeds: boolean },
): Promise<EventTerm> {
  return termSchema.parse(
    await api
      .post(`${termsPath(eventId)}/${encodeURIComponent(termId)}/duplicate`, { json: input })
      .json(),
  )
}

export async function updateTermPrices(
  eventId: string,
  termIds: string[],
  priceCzk: number,
): Promise<void> {
  await api.patch(`${termsPath(eventId)}/bulk-price`, { json: { termIds, priceCzk } })
}

/** `PATCH /api/organizer/events/:eventId/terms/:termId`. */
export async function updateTerm(
  eventId: string,
  termId: string,
  input: TermInput,
): Promise<EventTerm> {
  return termSchema.parse(
    await api.patch(`${termsPath(eventId)}/${encodeURIComponent(termId)}`, { json: input }).json(),
  )
}

/** `POST /api/organizer/events/:eventId/terms/:termId/cancel` — also cancels the applications (US-131). */
export async function cancelTerm(
  eventId: string,
  termId: string,
  reason?: string,
): Promise<CancelledTerm> {
  return cancelledTermSchema.parse(
    await api
      .post(`${termsPath(eventId)}/${encodeURIComponent(termId)}/cancel`, { json: { reason } })
      .json(),
  )
}
