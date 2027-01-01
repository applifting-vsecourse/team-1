import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { currentLanguage } from "@/i18n"
import { groupAmount, MAX_AMOUNT_CZK, parseAmount } from "@/lib/amount"
import { notify } from "@/lib/notify"

import { costKeys, saveReserve, type Reserve } from "@/features/economics/api/costs"

type Values = { amount: string }

export function useReserveForm(
  eventId: string,
  reserve: Reserve | undefined,
  onSuccess: () => void,
) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const client = useQueryClient()
  const schema = z.object({
    amount: z
      .string()
      .refine((text) => parseAmount(text, language) !== null, t("reserve.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= MAX_AMOUNT_CZK,
        t("reserve.amountTooHigh"),
      ),
  })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { amount: reserve ? groupAmount(String(reserve.amount), language) : "" },
  })
  const mutation = useMutation({
    mutationFn: (amount: number) => saveReserve(eventId, amount, reserve?.id),
    // The dialog stays pending until the list is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      // The schema let only a readable number through.
      await mutation.mutateAsync(parseAmount(values.amount, language)!)
    } catch {
      return
    }
    notify.success(t("reserve.saved"))
    onSuccess()
  })
  const isPending = mutation.isPending || form.formState.isSubmitting

  return { form, language, submit, isPending, error: mutation.error }
}
