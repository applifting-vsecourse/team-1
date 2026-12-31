import { useRef, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { currentLanguage } from "@/i18n"
import { parseAmount } from "@/lib/amount"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import {
  costKeys,
  createExpense,
  updateExpense,
  type Expense,
  type ExpenseInput,
  type ListedCostItem,
} from "@/features/economics/api/costs"
import { NO_ITEM } from "@/features/economics/components/ExpenseDialog/constants"
import {
  expenseDefaults,
  expenseSchema,
  type ExpenseValues,
} from "@/features/economics/components/ExpenseDialog/lib/expense-form"
import {
  receiptErrorFromApi,
  useExpenseReceiptDraft,
} from "@/features/economics/hooks/useExpenseReceiptDraft"

/** The form of a new or edited expense with its item, receipts and saving. */
export function useExpenseForm({
  eventId,
  item,
  expense,
  onRecorded,
  onClose,
}: {
  eventId: string
  item: ListedCostItem | null
  expense: Expense | undefined
  onRecorded?: (itemId: string | null) => void
  onClose: () => void
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const client = useQueryClient()
  const draftKey = useRef<string | undefined>(undefined)
  const receiptDraft = useExpenseReceiptDraft(expense?.receipts)
  const [itemId, setItemId] = useState(item?.id ?? NO_ITEM)
  const selectedItemId = itemId === NO_ITEM ? null : itemId
  const form = useForm<ExpenseValues>({
    resolver: zodResolver(expenseSchema(t, language)),
    defaultValues: expenseDefaults(expense, language),
  })
  const mutation = useMutation({
    mutationFn: async (input: ExpenseInput) => {
      if (!expense) {
        // Keep the key if the user removes all files after a lost response.
        if (input.receipts?.length) draftKey.current ??= crypto.randomUUID()
        return createExpense(eventId, selectedItemId, {
          ...input,
          removeReceiptKeys: undefined,
          draftKey: draftKey.current,
        })
      }
      await updateExpense(eventId, selectedItemId, expense.id, input)
      return null
    },
    // The dialog stays pending until the list is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const submit = form.handleSubmit(async (values) => {
    receiptDraft.clearFeedback()
    let recorded
    try {
      recorded = await mutation.mutateAsync({
        // The schema let only a readable number through.
        amount: parseAmount(values.amount, language)!,
        date: values.date,
        description: values.description.trim() || null,
        ...receiptDraft.input,
      })
    } catch {
      return
    }
    if (!recorded) {
      notify.success(t("expense.saved"))
    } else {
      const { forecastChange } = recorded
      notify.success(
        forecastChange
          ? t("expense.recordedChanged", { change: `+${formatCzk(forecastChange)}` })
          : t("expense.recorded"),
      )
      onRecorded?.(selectedItemId)
    }
    onClose()
  })
  return {
    form,
    itemId,
    setItemId,
    receiptDraft,
    mutation,
    receiptError: receiptErrorFromApi(mutation.error),
    submit,
    isPending: mutation.isPending || form.formState.isSubmitting,
  }
}
