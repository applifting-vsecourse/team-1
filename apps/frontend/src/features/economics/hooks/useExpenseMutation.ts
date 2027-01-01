import { useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { currentLanguage } from "@/i18n"
import { apiErrorCode, HTTPError } from "@/lib/api-client"

import {
  costKeys,
  costOverviewQueryOptions,
  createExpense,
  expenseDraftQueryOptions,
  updateExpense,
  type ExpenseInput,
  type Reserve,
} from "@/features/economics/api/costs"

export function useExpenseMutation(
  eventId: string,
  itemId: string | null,
  reserve?: Reserve | null,
  expenseId?: string,
) {
  const client = useQueryClient()
  // Refocusing a tab can silently load a replacement while the dialog is still open.
  const [reserveId, setReserveId] = useState(reserve?.id)
  const draftKey = useRef<string | undefined>(undefined)
  const [unconfirmedKey, setUnconfirmedKey] = useState<string | null>(null)
  const draft = useQuery(expenseDraftQueryOptions(eventId, unconfirmedKey))
  const drawId = expenseId ?? draft.data?.id
  const drawn = reserve?.expenses.find(({ id }) => id === drawId)?.amount ?? 0
  // Editing or retrying replaces the draw already included in the paid total.
  const reserveBalance = reserve ? reserve.amount - reserve.paid + drawn : 0
  const mutation = useMutation({
    mutationFn: async (input: ExpenseInput) => {
      if (expenseId) {
        await updateExpense(eventId, itemId, expenseId, input)
        return null
      }
      // The first attempt may have committed before the user switched the source or removed a file.
      if (input.fromReserve !== undefined || input.receipts?.length) {
        draftKey.current ??= crypto.randomUUID()
      }
      return createExpense(eventId, itemId, {
        ...input,
        removeReceiptKeys: undefined,
        draftKey: draftKey.current,
      })
    },
    onError: (error, input) => {
      if (!input.fromReserve || !draftKey.current) return
      if (error instanceof HTTPError && error.response.status < 500) return
      // Identical amounts, dates and receipts can belong to different drafts.
      setUnconfirmedKey(draftKey.current)
    },
    onSettled: async (_, error) => {
      await client.invalidateQueries({ queryKey: costKeys.items(eventId) })
      if (apiErrorCode(error) === "COST_RESERVE_CHANGED") {
        const { queryKey } = costOverviewQueryOptions(eventId, currentLanguage())
        setReserveId(client.getQueryData(queryKey)?.reserve?.id)
      }
    },
  })
  return {
    mutation,
    preview: { reserveId: reserveId ?? reserve?.id, reserveBalance },
    isCheckingDraw: unconfirmedKey !== null && !draft.data?.id && draft.isFetching,
    isDrawUnknown: draft.isError && !draft.data?.id,
  }
}
