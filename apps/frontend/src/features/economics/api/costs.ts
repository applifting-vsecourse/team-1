import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import type { Language } from "@/i18n"
import { api } from "@/lib/api-client"

const itemSchema = z.object({
  id: z.string(),
  name: z.string(),
  calculation: z.enum(["FIXED"]),
  amount: z.number().int(),
  plan: z.number().int(),
  /** „Do výsledku“: the amount counted into the result (D-211). */
  forecast: z.number().int(),
})
const overviewSchema = z.object({
  itemCount: z.number().int(),
  /** Only categories with an item, in their order. */
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      forecast: z.number().int(),
      items: z.array(itemSchema),
    }),
  ),
  total: z.object({ plan: z.number().int(), forecast: z.number().int() }),
})
const categoriesSchema = z.array(z.object({ id: z.string(), name: z.string() }))
const createdSchema = z.object({ id: z.string() })

export type CostOverview = z.infer<typeof overviewSchema>
export type NewCostItem = { name: string; categoryId: string; amount: number }

export const costKeys = {
  items: (eventId: string) => ["events", eventId, "cost-items"] as const,
}

// Names of the default categories follow Accept-Language, so the language is part of the keys.
export const costOverviewQueryOptions = (eventId: string, language: Language) =>
  queryOptions({
    queryKey: [...costKeys.items(eventId), language],
    queryFn: async () =>
      overviewSchema.parse(await api.get(`organizer/events/${eventId}/cost-items`).json()),
  })

export const costCategoriesQueryOptions = (eventId: string, language: Language) =>
  queryOptions({
    queryKey: ["events", eventId, "cost-categories", language],
    queryFn: async () =>
      categoriesSchema.parse(await api.get(`organizer/events/${eventId}/cost-categories`).json()),
  })

export const createCostItem = async (eventId: string, item: NewCostItem) =>
  createdSchema.parse(
    await api.post(`organizer/events/${eventId}/cost-items`, { json: item }).json(),
  )
