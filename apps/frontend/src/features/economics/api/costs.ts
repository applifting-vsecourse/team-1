import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import type { Language } from "@/i18n"
import { api } from "@/lib/api-client"

export const COST_CALCULATIONS = ["FIXED", "PER_PARTICIPANT", "PER_COUNT"] as const

const itemSchema = z.object({
  id: z.string(),
  name: z.string(),
  calculation: z.enum(COST_CALCULATIONS),
  /** The unit price of a calculated item. */
  amount: z.number().int(),
  /** Only of „price × quantity“. */
  quantity: z.number().int().nullable(),
  /** Only of „price × participants“ (D-215). */
  participantCount: z.number().int().nullable(),
  plan: z.number().int(),
  /** „Do výsledku“: the amount counted into the result (D-211). */
  forecast: z.number().int(),
})
const overviewSchema = z.object({
  itemCount: z.number().int(),
  /** Confirmed and archived applications in all terms (D-215). */
  participantCount: z.number().int(),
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
const categoriesSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    /** Which default category this is; null for one of the organizer's own. */
    defaultKey: z.string().nullable(),
    /** The first item keeping the category from being removed. */
    usedBy: z.object({ item: z.string(), event: z.string() }).nullable(),
  }),
)
const savedSchema = z.object({ id: z.string() })

export type CostOverview = z.infer<typeof overviewSchema>
export type CostCategory = z.infer<typeof categoriesSchema>[number]
export type CostCalculation = (typeof COST_CALCULATIONS)[number]
/** What the organizer enters, for a new item and for a change of one. */
export type CostItemInput = {
  name: string
  categoryId: string
  calculation: CostCalculation
  amount: number
  quantity: number | null
}
/** A listed item with its category: what the edit and delete dialogs start from. */
export type ListedCostItem = CostItemInput & { id: string; categoryName: string }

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

export const createCostItem = async (eventId: string, item: CostItemInput) =>
  savedSchema.parse(await api.post(`organizer/events/${eventId}/cost-items`, { json: item }).json())

export const updateCostItem = async (eventId: string, itemId: string, item: CostItemInput) =>
  savedSchema.parse(
    await api.put(`organizer/events/${eventId}/cost-items/${itemId}`, { json: item }).json(),
  )

export const deleteCostItem = async (eventId: string, itemId: string) => {
  await api.delete(`organizer/events/${eventId}/cost-items/${itemId}`)
}
