import { useState } from "react"

import type { CostOverview } from "@/features/economics/api/costs"

export const ALL_CATEGORIES = "all"

/** The category the list is narrowed to, if any. */
export function useCategoryFilter(overview: CostOverview | undefined) {
  const [categoryId, setCategoryId] = useState(ALL_CATEGORIES)
  const selectedCategory = overview?.categories.find((category) => category.id === categoryId)
  // Reset when the selected category no longer has items or expenses.
  if (overview && categoryId !== ALL_CATEGORIES && !selectedCategory) {
    setCategoryId(ALL_CATEGORIES)
  }
  return { selectedCategory, setCategoryId }
}
