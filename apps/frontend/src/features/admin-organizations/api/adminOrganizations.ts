import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { feeSchema } from "@/lib/fee-schema"

const billingDetailsSchema = z.object({
  name: z.string().nullable(),
  ico: z.string().nullable(),
  dic: z.string().nullable(),
  street: z.string().nullable(),
  postalCode: z.string().nullable(),
  city: z.string().nullable(),
})

const eventBillingSchema = z.object({
  status: z.enum(["UNBILLED", "BILLED", "PAID"]),
  /** The day it was billed or, once paid, the day it was paid. */
  date: z.iso.date().nullable(),
  invoiceNumber: z.string().nullable(),
  totalCzk: z.number().int().nullable(),
  /** The event has ended, is not free and is not billed yet. */
  canBill: z.boolean(),
})

const organizationSchema = z.object({
  organizationId: z.string(),
  name: z.string(),
  createdAt: z.iso.datetime(),
  organizerCount: z.number().int(),
  eventCount: z.number().int(),
  participants: z.number().int(),
  feeCzk: z.number().int(),
  billingDetails: billingDetailsSchema,
  /** What the invoice cannot do without; empty when the details are complete. */
  missingBilling: z.array(z.string()),
})

const eventSchema = feeSchema.extend({
  eventId: z.string(),
  name: z.string(),
  firstTermStartsOn: z.iso.date().nullable(),
  /** `null` for a free event, which has no settlement. */
  billing: eventBillingSchema.nullable(),
})

const detailSchema = organizationSchema.extend({ events: z.array(eventSchema) })

export type Organization = z.infer<typeof organizationSchema>
export type OrganizationDetail = z.infer<typeof detailSchema>
export type OrganizationEvent = z.infer<typeof eventSchema>

export type BillingDetails = z.infer<typeof billingDetailsSchema>

export const organizationKeys = {
  all: () => ["admin", "organizations"] as const,
  list: () => [...organizationKeys.all(), "list"] as const,
  detail: (id: string) => [...organizationKeys.all(), id] as const,
}

export const organizationsQueryOptions = () =>
  queryOptions({
    queryKey: organizationKeys.list(),
    retry: false,
    queryFn: async ({ signal }) =>
      z.array(organizationSchema).parse(await api.get("admin/organizations", { signal }).json()),
  })

export const organizationQueryOptions = (id: string) =>
  queryOptions({
    queryKey: organizationKeys.detail(id),
    retry: false,
    queryFn: async ({ signal }) =>
      detailSchema.parse(
        await api.get(`admin/organizations/${encodeURIComponent(id)}`, { signal }).json(),
      ),
  })

const billingPath = (eventId: string, step: "billed" | "paid") =>
  `admin/events/${encodeURIComponent(eventId)}/billing/${step}`

/** Marks the fee as billed: stores the amounts, numbers the invoice, locks the modules. */
export async function markEventBilled({ eventId, feeCzk }: OrganizationEvent): Promise<void> {
  await api.post(billingPath(eventId, "billed"), { json: { expectedFeeCzk: feeCzk } })
}

export async function markEventPaid({ eventId }: OrganizationEvent): Promise<void> {
  await api.post(billingPath(eventId, "paid"))
}
