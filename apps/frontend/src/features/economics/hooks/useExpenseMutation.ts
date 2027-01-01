import { useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { currentLanguage } from "@/i18n"
import { apiErrorCode } from "@/lib/api-client"

import {
  costKeys,
  costOverviewQueryOptions,
  createExpense,
  expenseDraftQueryOptions,
  isUnconfirmedWrite,
  updateExpense,
  type Expense,
  type ExpenseInput,
  type Reserve,
} from "@/features/economics/api/costs"

export function useExpenseMutation(
  eventId: string,
  itemId: string | null,
  reserve?: Reserve | null,
  expense?: Expense,
) {
  const client = useQueryClient()
  // Unticking or selecting a replacement must not change which reserve the edit started from.
  const [originalReserveId] = useState(expense?.fromReserve ? reserve?.id : undefined)
  // A refresh can replace the selected reserve with another showing exactly the same balance.
  const [reserveId, setReserveId] = useState(reserve?.id)
  const draftKey = useRef<string | undefined>(undefined)
  const [unconfirmedKey, setUnconfirmedKey] = useState<string | null>(null)
  const draft = useQuery(expenseDraftQueryOptions(eventId, unconfirmedKey))
  // The write can commit between the draft lookup and the overview. Only the overview decides
  // whether this draft's amount is already included in the paid total.
  const drawId = expense?.id ?? draft.data?.expectedId
  const drawn = reserve?.expenses.find(({ id }) => id === drawId)?.amount ?? 0
  const reserveBalance = reserve ? reserve.amount - reserve.paid + drawn : 0
  const mutation = useMutation({
    mutationFn: async (input: ExpenseInput) => {
      if (expense) {
        await updateExpense(eventId, itemId, expense.id, {
          ...input,
          originalVersion: expense.version,
          originalFromReserve:
            reserve || expense.fromReserve ? Boolean(expense.fromReserve) : undefined,
          originalReserveId,
          originalAmount: expense.fromReserve || input.fromReserve ? expense.amount : undefined,
        })
        return null
      }
      // Even a receipt-free expense can be retried after another organizer adds a reserve.
      draftKey.current ??= crypto.randomUUID()
      return createExpense(eventId, itemId, {
        ...input,
        removeReceiptKeys: undefined,
        draftKey: draftKey.current,
      })
    },
    onError: (error, input) => {
      if (!input.fromReserve || !draftKey.current || !isUnconfirmedWrite(error)) return
      // Identical amounts, dates and receipts can belong to different drafts.
      setUnconfirmedKey(draftKey.current)
    },
    onSettled: async (_, error) => {
      await client.invalidateQueries({ queryKey: costKeys.items(eventId) })
      if (apiErrorCode(error) === "COST_RESERVE_CHANGED") {
        const { queryKey } = costOverviewQueryOptions(eventId, currentLanguage())
        const refreshed = client.getQueryData(queryKey)?.reserve
        if (refreshed) setReserveId(refreshed.id)
      }
    },
  })
  return {
    mutation,
    preview: { reserveId, reserveBalance },
    selectReserve: () => setReserveId(reserve?.id),
    isCheckingDraw: unconfirmedKey !== null && !drawId && draft.isFetching,
    isDrawUnknown: draft.isError && !drawId,
  }
}
