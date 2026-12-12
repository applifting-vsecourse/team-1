import type { QueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api-client"

import { costKeys } from "./costs"

const categoriesPath = (eventId: string) => `organizer/events/${eventId}/cost-categories`

export const createCostCategory = async (eventId: string, name: string) => {
  await api.post(categoriesPath(eventId), { json: { name } })
}

export const renameCostCategory = async (eventId: string, categoryId: string, name: string) => {
  await api.put(`${categoriesPath(eventId)}/${categoryId}`, { json: { name } })
}

export const deleteCostCategory = async (eventId: string, categoryId: string) => {
  await api.delete(`${categoriesPath(eventId)}/${categoryId}`)
}

/** The overview groups its items by category, so it changes with them. */
export const refreshCostCategories = (client: QueryClient, eventId: string) =>
  Promise.all(
    [costKeys.categories(eventId), costKeys.items(eventId)].map((queryKey) =>
      client.invalidateQueries({ queryKey }),
    ),
  )

export const reorderCostCategories = async (
  eventId: string,
  previous: string[],
  ordered: string[],
) => {
  await api.put(`${categoriesPath(eventId)}/order`, { json: { previous, ordered } })
}
