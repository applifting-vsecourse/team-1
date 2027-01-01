import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { currentLanguage } from "@/i18n"
import { groupAmount, MAX_AMOUNT_CZK, parseAmount } from "@/lib/amount"
import { apiErrorCode, translatedErrorMessage } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import {
  costKeys,
  isUnconfirmedWrite,
  saveReserve,
  type OriginalReserve,
} from "@/features/economics/api/costs"

type Values = { amount: string }

export function useReserveForm(
  eventId: string,
  original: OriginalReserve | undefined,
  hasReserve: boolean,
  onSuccess: () => void,
) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const client = useQueryClient()
  // A later refresh can hide a reserve another organizer has already deleted.
  const [hasSeenReserve, setHasSeenReserve] = useState(false)
  if (!original && hasReserve && !hasSeenReserve) setHasSeenReserve(true)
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
    defaultValues: { amount: original ? groupAmount(String(original.amount), language) : "" },
  })
  const mutation = useMutation({
    mutationFn: (amount: number) => saveReserve(eventId, amount, original),
    // The dialog stays pending until the list is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const { error } = mutation
  const hasConflict = hasSeenReserve || apiErrorCode(error) === "COST_RESERVE_CHANGED"
  // Even an empty overview cannot distinguish a failed write from a lost reply followed by deletion.
  const isUnconfirmed = error !== null && isUnconfirmedWrite(error)
  const isBlocked =
    !original && (mutation.isIdle || mutation.isError) && (hasConflict || isUnconfirmed)
  const submit = form.handleSubmit(async (values) => {
    if (isBlocked || mutation.isPending) return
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

  const errorMessage = isBlocked
    ? t(hasConflict ? "reserve.addConflict" : "reserve.saveUnconfirmed")
    : error && (translatedErrorMessage(error) ?? t("reserve.saveUnconfirmed"))
  return { form, language, submit, isPending, isBlocked, errorMessage }
}
