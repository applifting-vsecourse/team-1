import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { currentLanguage } from "@/i18n"
import { parseAmount } from "@/lib/amount"
import { notify } from "@/lib/notify"

import {
  costKeys,
  createIncome,
  updateIncome,
  type Income,
  type IncomeInput,
} from "@/features/economics/api/costs"
import {
  incomeDefaults,
  incomeSchema,
  type IncomeValues,
} from "@/features/economics/components/IncomeCard/IncomeDialog/lib/income-form"

/** The form of a new or edited income and its saving. */
export function useIncomeForm({
  eventId,
  income,
  onClose,
}: {
  eventId: string
  income: Income | undefined
  onClose: () => void
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const client = useQueryClient()
  const form = useForm<IncomeValues>({
    resolver: zodResolver(incomeSchema(t, language)),
    defaultValues: incomeDefaults(income, language),
  })
  const mutation = useMutation({
    mutationFn: (input: IncomeInput) =>
      income ? updateIncome(eventId, income.id, input) : createIncome(eventId, input),
    // The dialog stays pending until the result is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({
        name: values.name.trim(),
        // The schema let only a readable number through.
        amount: parseAmount(values.amount, language)!,
        date: values.date,
      })
    } catch {
      return
    }
    notify.success(t(income ? "income.saved" : "income.added"))
    onClose()
  })
  return { form, mutation, submit, isPending: mutation.isPending || form.formState.isSubmitting }
}
