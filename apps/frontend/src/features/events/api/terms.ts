import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { organizerEventKeys } from "@/features/events/api/queryKeys"
import { readEventData } from "@/features/events/api/read-event-data"

export const termSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  name: z.string().nullable(),
  /** ISO dates, `2027-07-12`. */
  paymentDueOn: z.iso.date().nullish(),
  startsOn: z.string(),
  endsOn: z.string(),
  priceCzk: z.number().int(),
  roomMode: z.enum(["GENDERED", "SHARED"]),
  roomCount: z.number().int(),
  /** All beds of the term's own rooms. */
  capacity: z.number().int(),
  confirmedCount: z.number().int(),
  /** Beds taken by the organizing team (D-372). */
  teamCount: z.number().int(),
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
  paymentDueOn?: string
} & Partial<LaunchChoice>

/** A new launch time, when terms overtake the scheduled one, and the schedule it replaces. */
export type LaunchChoice = {
  registrationAt: string
  previousRegistrationAt: string
}

const termsPath = (eventId: string) => `organizer/events/${encodeURIComponent(eventId)}/terms`

async function fetchTerms(eventId: string, signal: AbortSignal): Promise<EventTerm[]> {
  return z.array(termSchema).parse(await api.get(termsPath(eventId), { signal }).json())
}

/** `GET /api/organizer/events/:eventId/terms` — active terms by date, then cancelled ones. */
export const termsQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: organizerEventKeys.terms(eventId),
    queryFn: (context) => readEventData(context, fetchTerms(eventId, context.signal)),
  })

// Keep failed dialog requests from replacing the terms page with its list error state.
export const termCancellationStatusQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: organizerEventKeys.termCancellationStatus(eventId),
    queryFn: async ({ client, signal }) => {
      const terms = await fetchTerms(eventId, signal)
      const queryKey = organizerEventKeys.terms(eventId)
      // A list request started before the dialog's refresh could overwrite the refreshed counts.
      await client.cancelQueries({ queryKey, exact: true })
      signal.throwIfAborted()
      client.setQueryData(queryKey, terms)
      return terms
    },
    networkMode: "always",
    refetchOnMount: "always",
  })

/** `POST /api/organizer/events/:eventId/terms`. */
export async function createTerm(eventId: string, input: TermInput): Promise<EventTerm> {
  return termSchema.parse(await api.post(termsPath(eventId), { json: input }).json())
}

export async function createTermSeries(
  eventId: string,
  terms: TermInput[],
  launch?: Partial<LaunchChoice>,
): Promise<void> {
  await api.post(`${termsPath(eventId)}/series`, { json: { terms, ...launch } })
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

/** `POST /api/organizer/events/:eventId/terms/:termId/cancel` — also cancels the applications. */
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
