import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { translatedErrorMessage } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import {
  costKeys,
  setCostItemClosed,
  setReserveClosed,
  type ListedCostItem,
  type Reserve,
} from "@/features/economics/api/costs"
import { signedCzk } from "@/features/economics/lib/closing"

type Closing = { isClosed: boolean } & ({ item: ListedCostItem } | { reserve: Reserve })

export function useCostClosing(eventId: string) {
  const { t } = useTranslation("economics")
  const client = useQueryClient()

  return useMutation({
    mutationFn: (target: Closing) =>
      "reserve" in target
        ? setReserveClosed(eventId, target.reserve.id, target.isClosed)
        : setCostItemClosed(eventId, target.item.id, target.isClosed),
    onSuccess: (change, target) => {
      const prefix = "item" in target ? "closed" : "reserve.closed"
      const action = target.isClosed ? "closed" : "reopened"
      notify.success(
        change
          ? t(`${prefix}.${action}`, { change: signedCzk(change) })
          : t(`${prefix}.${action}Same`),
      )
    },
    onError: (error) => {
      notify.error(translatedErrorMessage(error) ?? t("changeUnconfirmed"))
    },
    // A concurrent edit can also make a rejected change leave the list out of date.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
}
