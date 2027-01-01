import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { currentLanguage } from "@/i18n"
import { parseAmount } from "@/lib/amount"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import type { Expense, ListedCostItem, Reserve } from "@/features/economics/api/costs"
import { NO_ITEM } from "@/features/economics/components/ExpenseDialog/constants"
import {
  expenseDefaults,
  expenseSchema,
  type ExpenseValues,
} from "@/features/economics/components/ExpenseDialog/lib/expense-form"
import { useExpenseMutation } from "@/features/economics/hooks/useExpenseMutation"
import {
  receiptErrorFromApi,
  useExpenseReceiptDraft,
} from "@/features/economics/hooks/useExpenseReceiptDraft"

/** The form of a new or edited expense with its item, receipts and saving. */
export function useExpenseForm({
  eventId,
  item,
  expense,
  reserve,
  isFromReserve,
  onRecorded,
  onClose,
}: {
  eventId: string
  item: ListedCostItem | null
  expense: Expense | undefined
  reserve: Reserve | null | undefined
  isFromReserve: boolean
  onRecorded?: (itemId: string | null, isFromReserve: boolean) => void
  onClose: () => void
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const receiptDraft = useExpenseReceiptDraft(expense?.receipts)
  const [itemId, setItemId] = useState(item?.id ?? NO_ITEM)
  const selectedItemId = itemId === NO_ITEM ? null : itemId
  const form = useForm<ExpenseValues>({
    resolver: zodResolver(expenseSchema(t, language)),
    defaultValues: expenseDefaults(expense, language, isFromReserve),
  })
  const { mutation, preview, selectReserve, isCheckingDraw, isDrawUnknown } = useExpenseMutation(
    eventId,
    selectedItemId,
    reserve,
    expense,
  )
  const isFromReserveChecked = useWatch({ control: form.control, name: "fromReserve" })
  const isReserveUnavailable = !reserve || reserve.closed
  const submit = form.handleSubmit(async (values) => {
    if (isCheckingDraw || (values.fromReserve && isReserveUnavailable)) return
    receiptDraft.clearFeedback()
    let recorded
    try {
      recorded = await mutation.mutateAsync({
        // The schema let only a readable number through.
        amount: parseAmount(values.amount, language)!,
        date: values.date,
        description: values.description.trim() || null,
        ...((values.fromReserve || reserve) && { fromReserve: values.fromReserve }),
        ...(values.fromReserve && preview),
        ...receiptDraft.input,
      })
    } catch {
      return
    }
    if (!recorded || recorded.replayed) {
      notify.success(t("expense.saved"))
    } else {
      const { forecastChange } = recorded
      notify.success(
        forecastChange
          ? t("expense.recordedChanged", { change: `+${formatCzk(forecastChange)}` })
          : t("expense.recorded"),
      )
    }
    if (!expense || Boolean(expense.fromReserve) !== values.fromReserve) {
      onRecorded?.(selectedItemId, values.fromReserve)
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
    reserveDraw: { balance: preview.reserveBalance, selectReserve, isCheckingDraw, isDrawUnknown },
    isSubmitDisabled: isFromReserveChecked && isReserveUnavailable,
    isPending: mutation.isPending || form.formState.isSubmitting,
  }
}
