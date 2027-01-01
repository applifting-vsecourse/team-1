import { useEffect } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { currentLanguage } from "@/i18n"
import { groupAmount, parseAmount } from "@/lib/amount"
import { apiErrorCode, apiErrorParams } from "@/lib/api-client"
import { isIsoDate, todayIsoInAppZone } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import { writeCancellationFee } from "@/features/event-overview/api/payments"
import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { useRefreshAfterCancellationFee } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeSaved"

export type CancellationFeeValues = { date: string; amount: string }

/**
 * The form and the save of the kept amount of a cancelled term. The most that can be kept is the
 * term's overpayment plus what it already keeps.
 */
export function useCancellationFeeForm({
  application,
  term,
  onSaved,
}: {
  application: PaymentApplication
  term: PaymentTerm
  onSaved: () => void
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const refresh = useRefreshAfterCancellationFee(application.eventId)
  const isEdit = term.retainedCzk > 0
  const maximum = term.refundableCzk + term.retainedCzk
  const schema = z.object({
    date: z.string().refine(isIsoDate, t("cancellationFee.dateInvalid")),
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("cancellationFee.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= maximum,
        t("cancellationFee.amountTooHigh", { amount: formatCzk(maximum) }),
      ),
  })
  const form = useForm<CancellationFeeValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: term.retainedOn ?? todayIsoInAppZone(),
      amount: groupAmount(String(isEdit ? term.retainedCzk : term.refundableCzk), language),
    },
  })
  // A background refresh can change a submitted field's error without an input event.
  const {
    trigger,
    formState: { isSubmitted },
  } = form
  useEffect(() => {
    if (isSubmitted) void trigger("amount")
  }, [isSubmitted, maximum, trigger])

  const mutation = useMutation({
    // The refetch after a successful write can return before the dialog closes.
    onMutate: () => ({ isEdit }),
    mutationFn: (values: CancellationFeeValues) =>
      writeCancellationFee(application.id, term.termId, {
        date: values.date,
        // The schema let only a readable number through.
        amountCzk: parseAmount(values.amount, language)!,
      }),
    onSettled: refresh,
  })
  const rejectedMaximum =
    apiErrorCode(mutation.error) === "CANCELLATION_FEE_EXCEEDS_OVERPAYMENT"
      ? apiErrorParams(mutation.error)?.maximum
      : undefined
  const amount = useWatch({ control: form.control, name: "amount" })
  const isStaleLimitError =
    rejectedMaximum !== undefined &&
    (Number(rejectedMaximum) !== maximum || amount !== mutation.variables?.amount)
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values)
    } catch {
      return
    }
    notify.success(t(isEdit ? "cancellationFee.saved" : "cancellationFee.written"))
    onSaved()
  })
  return {
    form,
    submit,
    isEdit: mutation.isPending ? (mutation.context?.isEdit ?? isEdit) : isEdit,
    maximum,
    error: isStaleLimitError ? null : mutation.error,
    isPending: mutation.isPending || form.formState.isSubmitting,
  }
}
