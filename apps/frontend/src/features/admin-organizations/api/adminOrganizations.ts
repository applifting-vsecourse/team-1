import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { feeSchema } from "@/lib/fee-schema"

const organizationSchema = z.object({
  organizationId: z.string(),
  name: z.string(),
  createdAt: z.iso.datetime(),
  organizerCount: z.number().int(),
  eventCount: z.number().int(),
  participants: z.number().int(),
  feeCzk: z.number().int(),
})

const eventSchema = feeSchema.extend({
  eventId: z.string(),
  name: z.string(),
  firstTermStartsOn: z.iso.date().nullable(),
})

const detailSchema = organizationSchema.extend({ events: z.array(eventSchema) })

export type Organization = z.infer<typeof organizationSchema>
export type OrganizationDetail = z.infer<typeof detailSchema>
export type OrganizationEvent = z.infer<typeof eventSchema>

const organizationKeys = {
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
