import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { currentLanguage } from "@/i18n"
import { parseAmount } from "@/lib/amount"
import { notify } from "@/lib/notify"

import { refreshCostCategories } from "@/features/economics/api/categories"
import {
  costKeys,
  createCostItem,
  updateCostItem,
  type CostItemInput,
  type ListedCostItem,
} from "@/features/economics/api/costs"
import type { CostItemValues } from "@/features/economics/components/CostItemDialog/lib/cost-item-form"

/** Creates or changes the item and closes the dialog once the list is current. */
export function useSaveCostItem({
  eventId,
  item,
  form,
  onClose,
}: {
  eventId: string
  item: ListedCostItem | undefined
  form: UseFormReturn<CostItemValues>
  onClose: () => void
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: (input: CostItemInput) =>
      item ? updateCostItem(eventId, item.id, input) : createCostItem(eventId, input),
    // The chosen category may have been removed since the list was loaded.
    onError: () => refreshCostCategories(client, eventId),
    // The dialog stays pending until the list is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({
        ...values,
        // The schema let only readable numbers through.
        amount: parseAmount(values.amount, language)!,
        quantity:
          values.calculation === "PER_COUNT" ? parseAmount(values.quantity, language) : null,
      })
    } catch {
      return
    }
    notify.success(t(item ? "edit.saved" : "dialog.added"))
    onClose()
  })
  return { mutation, submit, isPending: mutation.isPending || form.formState.isSubmitting }
}
