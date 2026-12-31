import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { organizerKeys } from "@/lib/queryKeys"

const nullableText = z.string().nullable()

const billingDetailsSchema = z.object({
  name: nullableText,
  ico: nullableText,
  dic: nullableText,
  street: nullableText,
  postalCode: nullableText,
  city: nullableText,
  /** What the invoice cannot do without. */
  missing: z.array(z.string()),
})

export type BillingDetails = z.infer<typeof billingDetailsSchema>
export type BillingDetailsInput = Omit<BillingDetails, "missing">

export const billingDetailsKeys = {
  detail: (organizationId: string) =>
    [...organizerKeys.all(), "billing-details", organizationId] as const,
}

const path = (organizationId: string) =>
  `organizer/organizations/${encodeURIComponent(organizationId)}/billing-details`

export const billingDetailsQueryOptions = (organizationId: string) =>
  queryOptions({
    queryKey: billingDetailsKeys.detail(organizationId),
    queryFn: async ({ signal }) =>
      billingDetailsSchema.parse(await api.get(path(organizationId), { signal }).json()),
  })

/** The server wants the name and the whole address, and checks the format of ICO, DIC and postal code. */
export async function saveBillingDetails(
  organizationId: string,
  details: BillingDetailsInput,
): Promise<BillingDetails> {
  return billingDetailsSchema.parse(await api.put(path(organizationId), { json: details }).json())
}
