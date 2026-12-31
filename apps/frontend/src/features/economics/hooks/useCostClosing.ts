import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import { costKeys, setCostItemClosed, type ListedCostItem } from "@/features/economics/api/costs"
import { closingChange, signedCzk } from "@/features/economics/lib/closing"

/** Closes and reopens cost items, saying how the result changed. */
export function useCostClosing(eventId: string) {
  const { t } = useTranslation("economics")
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ item, isClosed }: { item: ListedCostItem; isClosed: boolean }) =>
      setCostItemClosed(eventId, item.id, isClosed),
    onSuccess: (_, { item, isClosed }) => {
      // Closing leaves only what was paid in the result, reopening gives the plan back (D-212).
      const change = isClosed ? closingChange(item) : -closingChange(item)
      const key = isClosed ? "closed" : "reopened"
      notify.success(
        change ? t(`closed.${key}`, { change: signedCzk(change) }) : t(`closed.${key}Same`),
      )
    },
    onError: (error) => {
      notify.error(error.message)
    },
    // Also after a failure: the item may have been closed or changed elsewhere since the list loaded.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
}
