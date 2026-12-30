import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { feeSchema } from "@/lib/fee-schema"
import { feeKeys } from "@/lib/queryKeys"

export type { EventFee } from "@/lib/fee-schema"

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
