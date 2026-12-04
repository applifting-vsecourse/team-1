import type { QueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { eventKeys } from "@/lib/queryKeys"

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

/** Categories belong to the organization, so the lists and overviews of every event may differ. */
export const refreshCostCategories = (client: QueryClient) =>
  client.invalidateQueries({
    queryKey: eventKeys.all(),
    // The part after the event id, see `costKeys`.
    predicate: ({ queryKey }) => {
      const part = queryKey[eventKeys.all().length + 1]
      return part === "cost-categories" || part === "cost-items"
    },
  })
