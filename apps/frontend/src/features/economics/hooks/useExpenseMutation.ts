import { useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { HTTPError } from "@/lib/api-client"

import {
  costKeys,
  createExpense,
  expenseDraftQueryOptions,
  updateExpense,
  type ExpenseInput,
} from "@/features/economics/api/costs"

export function useExpenseMutation(eventId: string, itemId: string | null, expenseId?: string) {
  const client = useQueryClient()
  const draftKey = useRef<string | undefined>(undefined)
  const [unconfirmedKey, setUnconfirmedKey] = useState<string | null>(null)
  const draft = useQuery(expenseDraftQueryOptions(eventId, unconfirmedKey))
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
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  return {
    mutation,
    drawId: expenseId ?? draft.data?.id ?? undefined,
    isCheckingDraw: unconfirmedKey !== null && !draft.data?.id && draft.isFetching,
    isDrawUnknown: draft.isError && !draft.data?.id,
  }
}
