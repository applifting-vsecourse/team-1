import { useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { currentLanguage } from "@/i18n"

import {
  createCostCategory,
  deleteCostCategory,
  refreshCostCategories,
  renameCostCategory,
} from "@/features/economics/api/categories"
import { costCategoriesQueryOptions, type CostCategory } from "@/features/economics/api/costs"

/** The categories of the dialog: which row is edited, and what the saves and the removal do. */
export function useCostCategories(eventId: string) {
  const { t } = useTranslation("errors")
  const client = useQueryClient()
  const query = useQuery(costCategoriesQueryOptions(eventId, currentLanguage()))
  const [refusal, setRefusal] = useState<string>()
  // The renamed row, and the control that gets the focus when its row or this dialog comes back.
  const [row, setRow] = useState<{
    editingId?: string
    /** Tells one opening of a row from a later one of the same category. */
    opening?: number
    focus?: { id: string; action: "edit" | "remove" }
  }>({})
  const { editingId, opening, focus } = row
  // Counts what the organizer does, so a late answer does not act over a newer action.
  const lastAction = useRef(0)
  const removal = useMutation({
    mutationFn: (id: string) => deleteCostCategory(eventId, id),
    // The removal stays pending until the lists are current.
    onSettled: () => refreshCostCategories(client, eventId),
  })

  const save = async (change: Promise<void>) => {
    lastAction.current++
    setRefusal(undefined)
    try {
      await change
    } finally {
      // Also after a refused change: the list may be out of date.
      await refreshCostCategories(client, eventId)
    }
  }
  // A save that ends after a row was opened again, this or another, leaves that opening alone.
  const stopEditing = (ended: number | undefined) => {
    setRow((current) =>
      current.editingId && current.opening === ended
        ? { focus: { id: current.editingId, action: "edit" } }
        : current,
    )
  }

  return {
    query,
    isRemoving: removal.isPending,
    refusal,
    setRefusal,
    editingId,
    focus,
    add: (name: string) => save(createCostCategory(eventId, name)),
    edit: (id: string) => {
      setRefusal(undefined)
      setRow({ editingId: id, opening: ++lastAction.current })
    },
    cancelEditing: () => {
      stopEditing(opening)
    },
    rename: async ({ id, name }: CostCategory, newName: string) => {
      if (newName !== name) await save(renameCostCategory(eventId, id, newName))
      stopEditing(opening)
    },
    remove: async ({ id, usedBy }: CostCategory) => {
      const action = ++lastAction.current
      setRow((current) => ({ ...current, focus: { id, action: "remove" } }))
      setRefusal(undefined)
      let category = query.data?.find((candidate) => candidate.id === id)
      if (usedBy) {
        // The item may be gone since the list was loaded.
        const { data, isError } = await query.refetch()
        if (isError || action !== lastAction.current) return
        category = data?.find((candidate) => candidate.id === id)
      }
      if (!category) return
      if (category.usedBy) {
        setRefusal(t("COST_CATEGORY_IN_USE", { category: category.name, ...category.usedBy }))
        return
      }
      try {
        await removal.mutateAsync(id)
      } catch (error) {
        // Says why the category stayed, e.g. an item took it since the list was loaded.
        setRefusal((error as Error).message)
      }
    },
  }
}
