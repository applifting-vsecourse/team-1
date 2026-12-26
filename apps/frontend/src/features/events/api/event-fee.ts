import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { env } from "@/config/env"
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

/** Settlement of the fee (D-368): once billed, the amounts are the stored ones. */
export const eventBillingSchema = z.object({
  status: z.enum(["UNBILLED", "BILLED", "PAID"]),
  billedAt: z.iso.datetime().nullable(),
  paidAt: z.iso.datetime().nullable(),
  dueOn: z.iso.date().nullable(),
  invoiceNumber: z.string().nullable(),
  amounts: z
    .object({ baseCzk: z.number().int(), vatCzk: z.number().int(), totalCzk: z.number().int() })
    .nullable(),
  invoiceAvailable: z.boolean(),
  missingDetails: z.array(z.enum(["name", "street", "city", "postalCode"])),
  bankAccount: z.string(),
  paymentSpayd: z.string().nullable(),
})
export type EventBilling = z.infer<typeof eventBillingSchema>

export const organizerEventFeeSchema = eventFeeSchema.extend({ billing: eventBillingSchema })
export type OrganizerEventFee = z.infer<typeof organizerEventFeeSchema>
export type EventFee = z.infer<typeof eventFeeSchema>

/** `GET /api/organizer/events/:eventId/fee`. Sits under the event, so changing the modules refreshes it. */
export const eventFeeQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: eventKeys.fee(eventId),
    queryFn: async (): Promise<OrganizerEventFee> =>
      organizerEventFeeSchema.parse(
        await api.get(`organizer/events/${encodeURIComponent(eventId)}/fee`).json(),
      ),
  })

const eventFeePreviewSchema = z.object({ current: eventFeeSchema, proposed: eventFeeSchema })
export type EventFeePreview = z.infer<typeof eventFeePreviewSchema>

/** Reads both fees from the same participant count without changing the saved modules. */
export const eventFeePreviewQueryOptions = (eventId: string, modules: EventModules) =>
  queryOptions({
    queryKey: eventKeys.feePreview(eventId, modules),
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

export const invoiceUrl = (eventId: string) =>
  `${env.VITE_API_URL.replace(/\/$/, "")}/organizer/events/${encodeURIComponent(eventId)}/fee/invoice`
