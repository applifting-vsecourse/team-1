import { z } from "zod"

export const feeModuleSchema = z.enum(["base", "payments", "documentsLogistics", "economics"])

export const feeSchema = z.object({
  participants: z.number().int(),
  pricePerParticipantCzk: z.number().int(),
  feeCzk: z.number().int(),
  /** The first event of the organization is free; price and modules stay. */
  isFree: z.boolean(),
  modules: z.array(z.object({ module: feeModuleSchema, priceCzk: z.number().int() })),
})
export type EventFee = z.infer<typeof feeSchema>
