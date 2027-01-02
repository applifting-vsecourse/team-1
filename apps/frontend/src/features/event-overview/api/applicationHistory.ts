import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const statusSchema = z.enum(["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED", "ARCHIVED"])
const base = { id: z.string(), at: z.string(), author: z.string().nullable() }

export const EDITABLE_FIELDS = [
  "firstName",
  "lastName",
  "birthDate",
  "pronouns",
  "phone",
  "individualAccommodation",
  "accommodationRequest",
] as const

const historyEntrySchema = z.discriminatedUnion("kind", [
  z.object({
    ...base,
    kind: z.literal("APPLICATION_CREATED"),
    createdByOrganizer: z.boolean().optional(),
  }),
  z.object({
    ...base,
    kind: z.literal("STATUS_CHANGE"),
    termName: z.string().nullable(),
    startsOn: z.string(),
    endsOn: z.string(),
    fromStatus: statusSchema,
    toStatus: statusSchema,
  }),
  z.object({
    ...base,
    kind: z.literal("EDIT"),
    /**
     * The changed details; a flag is the text `true` or `false`, an empty value is null. The
     * accommodation note comes without values: its history only says that it changed.
     */
    changes: z.array(
      z.object({
        field: z.enum(EDITABLE_FIELDS),
        from: z.string().nullable().optional(),
        to: z.string().nullable().optional(),
      }),
    ),
  }),
  z.object({
    ...base,
    kind: z.literal("LOGISTICS"),
    /** What the organizer wrote for the participant (D-191); never the text of the health note. */
    field: z.enum(["transport", "roomWishes", "stay", "health"]),
    termName: z.string().nullable().optional(),
    startsOn: z.string().optional(),
    endsOn: z.string().optional(),
    from: z.string().nullable().optional(),
    to: z.string().nullable().optional(),
  }),
  z.object({
    ...base,
    kind: z.literal("PAYMENT"),
    /** Total of the receipt in whole CZK; negative for a refund. */
    amountCzk: z.number().int(),
    isCorrection: z.boolean(),
    isCancelled: z.boolean(),
  }),
  z.object({
    ...base,
    kind: z.literal("PAYMENT_CANCELLED"),
    amountCzk: z.number().int(),
  }),
  z.object({
    ...base,
    kind: z.literal("CANCELLATION_FEE"),
    /** What happened to the amount a cancelled term keeps (D-266). */
    change: z.enum(["WRITTEN", "EDITED", "DELETED", "REFUNDED"]),
    /** The amount written, or the one given back by a refund. */
    amountCzk: z.number().int(),
    /** The kept amount after this step. */
    balanceCzk: z.number().int(),
    termName: z.string().nullable(),
    startsOn: z.string(),
    endsOn: z.string(),
  }),
])
export type HistoryEntry = z.infer<typeof historyEntrySchema>

const historyPageSchema = z.object({
  total: z.number().int(),
  items: z.array(historyEntrySchema),
})
export type HistoryPage = z.infer<typeof historyPageSchema>

export const HISTORY_PAGE_SIZE = 20

/**
 * `GET /api/organizer/applications/:id/history` — newest first. `page` starts at 0 here; `upTo` is the
 * newest entry of the first page, which later pages are counted from.
 */
export const applicationHistoryQueryOptions = (applicationId: string, page = 0, upTo?: string) =>
  queryOptions({
    queryKey: overviewKeys.applicationHistory(applicationId, page, upTo),
    queryFn: async ({ signal }) =>
      historyPageSchema.parse(
        await api
          .get(`organizer/applications/${encodeURIComponent(applicationId)}/history`, {
            searchParams: { page: page + 1, ...(upTo && { upTo }) },
            // `gcTime: 0` keeps a query that is still loading; aborting the request lets it go.
            signal,
          })
          .json(),
      ),
    // A page read earlier must not come back with an outdated total.
    gcTime: 0,
  })
