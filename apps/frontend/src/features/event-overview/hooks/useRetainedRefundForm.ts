import { useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { currentLanguage } from "@/i18n"
import { parseAmount } from "@/lib/amount"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import { recordRefund } from "@/features/event-overview/api/payments"
import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { useRefreshAfterCancellationFee } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeSaved"

export type RetainedRefundValues = { amount: string }

/** The form and the save of a refund out of the kept amount; at most the kept amount can go back. */
export function useRetainedRefundForm({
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
  // One id per dialog: a retry of the same refund must not be recorded twice.
  const requestId = useRef(crypto.randomUUID())
  const schema = z.object({
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("cancellationFee.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= term.retainedCzk,
        t("cancellationFee.refundTooHigh", { amount: formatCzk(term.retainedCzk) }),
      ),
  })
  const form = useForm<RetainedRefundValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: "" },
  })
  const typed = parseAmount(form.watch("amount"), language) ?? 0
  const mutation = useMutation({
    mutationFn: (values: RetainedRefundValues) =>
      recordRefund(
        application.id,
        requestId.current,
        // The schema let only a readable number through.
        parseAmount(values.amount, language)!,
        term.termId,
        true,
      ),
    onSettled: refresh,
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values)
    } catch {
      return
    }
    notify.success(t("cancellationFee.refunded"))
    onSaved()
  })
  return {
    form,
    submit,
    /** What stays kept after the typed refund; null until a valid amount is typed. */
    keptAfter: typed > 0 && term.retainedCzk - typed >= 0 ? term.retainedCzk - typed : null,
    error: mutation.isError ? mutation.error : null,
    isPending: mutation.isPending || form.formState.isSubmitting,
  }
}
