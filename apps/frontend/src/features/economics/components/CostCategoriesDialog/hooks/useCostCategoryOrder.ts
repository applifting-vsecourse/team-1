import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { currentLanguage } from "@/i18n"
import { apiErrorCode, translatedErrorMessage } from "@/lib/api-client"

import { refreshCostCategories, reorderCostCategories } from "@/features/economics/api/categories"
import { costKeys, type CostCategory } from "@/features/economics/api/costs"

export function useCostCategoryOrder(
  eventId: string,
  categories: CostCategory[] | undefined,
  setRefusal: (refusal: string | undefined) => void,
) {
  const { t } = useTranslation("economics")
  const client = useQueryClient()
  const pending = useRef(false)
  const [isReordering, setIsReordering] = useState(false)
  const [optimistic, setOptimistic] = useState<CostCategory[]>()
  const [announcement, setAnnouncement] = useState("")

  const move = async (id: string, targetId: string) => {
    if (pending.current || !categories || id === targetId) return
    const editable = categories.filter((category) => category.defaultKey !== "OTHER")
    const from = editable.findIndex((category) => category.id === id)
    const to = editable.findIndex((category) => category.id === targetId)
    const moved = editable[from]
    if (!moved || to < 0) return

    const previous = editable.map((category) => category.id)
    editable.splice(from, 1)
    editable.splice(to, 0, moved)
    const next = [...editable, ...categories.filter((category) => category.defaultKey === "OTHER")]
    const queryKey = costKeys.categoryList(eventId, currentLanguage())

    pending.current = true
    setIsReordering(true)
    setRefusal(undefined)
    setAnnouncement("")
    setOptimistic(next)
    try {
      await reorderCostCategories(
        eventId,
        previous,
        editable.map((category) => category.id),
      )
      // Only replace the list we moved. A concurrent refetch may contain newer category data.
      client.setQueryData<CostCategory[]>(queryKey, (current) =>
        current === categories ? next : current,
      )
      setAnnouncement(t("categories.moved", { name: moved.name, position: to + 1 }))
    } catch (error) {
      setOptimistic(undefined)
      const message =
        error instanceof Error && apiErrorCode(error) === "COST_CATEGORY_ORDER_CHANGED"
          ? translatedErrorMessage(error)
          : undefined
      setRefusal(message ?? t("categories.reorderFailed"))
    } finally {
      try {
        await refreshCostCategories(client, eventId)
      } finally {
        pending.current = false
        setIsReordering(false)
        setOptimistic(undefined)
      }
    }
  }

  return { categories: optimistic ?? categories, announcement, isReordering, move }
}
