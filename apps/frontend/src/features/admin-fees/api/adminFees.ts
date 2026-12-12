import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { feeKeys } from "@/lib/queryKeys"

export const feeModuleSchema = z.enum(["base", "payments", "documentsLogistics", "economics"])
export type FeeModule = z.infer<typeof feeModuleSchema>

const feeSchema = z.object({
  participants: z.number().int(),
  pricePerParticipantCzk: z.number().int(),
  feeCzk: z.number().int(),
  /** The first event of the organization is free; price and modules stay. */
  isFree: z.boolean(),
  modules: z.array(z.object({ module: feeModuleSchema, priceCzk: z.number().int() })),
})
export type EventFee = z.infer<typeof feeSchema>

const adminEventSchema = feeSchema.extend({
  eventId: z.string(),
  name: z.string(),
  /** ISO date of the first term the event still offers. */
  firstTermStartsOn: z.string(),
})
export type AdminFeeEvent = z.infer<typeof adminEventSchema>

const adminFeesSchema = z.object({
  organizationCount: z.number().int(),
  eventCount: z.number().int(),
  freeEventCount: z.number().int(),
  participants: z.number().int(),
  feeCzk: z.number().int(),
  organizations: z.array(
    z.object({
      organizationId: z.string(),
      name: z.string(),
      participants: z.number().int(),
      feeCzk: z.number().int(),
      events: z.array(adminEventSchema),
    }),
  ),
})
export type AdminFees = z.infer<typeof adminFeesSchema>

/** `GET /api/admin/fees?from=&to=`, the period as ISO dates, both included. */
export const adminFeesQueryOptions = (from: string, to: string) =>
  queryOptions({
    queryKey: feeKeys.admin(from, to),
    queryFn: async (): Promise<AdminFees> =>
      adminFeesSchema.parse(await api.get("admin/fees", { searchParams: { from, to } }).json()),
  })
