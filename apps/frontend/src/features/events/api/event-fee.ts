import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import type { EventModules } from "@/lib/event-modules"
import { eventKeys } from "@/lib/queryKeys"

export const feeModuleSchema = z.enum(["base", "payments", "documentsLogistics", "economics"])
export type FeeModule = z.infer<typeof feeModuleSchema>

export const eventFeeSchema = z.object({
  participants: z.number().int(),
  pricePerParticipantCzk: z.number().int(),
  feeCzk: z.number().int(),
  /** The first event of the organization is free; price and modules stay. */
  isFree: z.boolean(),
  modules: z.array(z.object({ module: feeModuleSchema, priceCzk: z.number().int() })),
})
export type EventFee = z.infer<typeof eventFeeSchema>

/** `GET /api/organizer/events/:eventId/fee`. Sits under the event, so changing the modules refreshes it. */
export const eventFeeQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: [...eventKeys.detail(eventId), "fee"] as const,
    queryFn: async (): Promise<EventFee> =>
      eventFeeSchema.parse(
        await api.get(`organizer/events/${encodeURIComponent(eventId)}/fee`).json(),
      ),
  })

const eventFeePreviewSchema = z.object({ current: eventFeeSchema, proposed: eventFeeSchema })
export type EventFeePreview = z.infer<typeof eventFeePreviewSchema>

/** Reads both fees from the same participant count without changing the saved modules. */
export const eventFeePreviewQueryOptions = (eventId: string, modules: EventModules) =>
  queryOptions({
    queryKey: [...eventKeys.detail(eventId), "fee-preview", modules] as const,
    queryFn: async ({ signal }): Promise<EventFeePreview> =>
      eventFeePreviewSchema.parse(
        await api
          .post(`organizer/events/${encodeURIComponent(eventId)}/fee/preview`, {
            json: modules,
            signal,
          })
          .json(),
      ),
  })
