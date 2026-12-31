import { useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { currentLanguage } from "@/i18n"
import { parseAmount } from "@/lib/amount"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import { recordRefund, refundPreviewQueryOptions } from "@/features/event-overview/api/payments"
import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { useRefreshAfterCancellationFee } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeSaved"

export type RetainedRefundValues = { amount: string }
type RefundSource = { overpaymentCzk: number; retainedCzk: number }

/** The refund of a term with a kept amount: at most its overpayment and the kept amount together. */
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
  const maximum = term.refundableCzk + term.retainedCzk
  // One id per dialog: a retry of the same refund must not be recorded twice.
  const requestId = useRef(crypto.randomUUID())
  const schema = z.object({
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("cancellationFee.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= maximum,
        term.refundableCzk > 0
          ? t("cancellationFee.refundTooHighTotal", { amount: formatCzk(maximum) })
          : t("cancellationFee.refundTooHigh", { amount: formatCzk(maximum) }),
      ),
  })
  const form = useForm<RetainedRefundValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: "" },
  })
  const typed = parseAmount(form.watch("amount"), language) ?? 0
  const isValid = typed > 0 && typed <= maximum
  const mutation = useMutation({
    mutationFn: ({ amount, confirmed }: RetainedRefundValues & { confirmed: RefundSource }) =>
      recordRefund(
        application.id,
        requestId.current,
        // The schema let only a readable number through.
        parseAmount(amount, language)!,
        term.termId,
        confirmed,
      ),
    // A refused write means the preview is out of date; the organizer confirms the new one.
    onError: () => void preview.refetch(),
    onSettled: refresh,
  })
  const preview = useQuery({
    ...refundPreviewQueryOptions(application.id, typed, term.termId),
    enabled: isValid,
  })
  // Money moves only after the split of this very amount has been shown (D-392). Data of an
  // earlier answer stays in the query while it reloads or fails, so it does not count.
  const split = isValid && !preview.isFetching && !preview.isError ? (preview.data ?? null) : null
  const submit = form.handleSubmit(async (values) => {
    if (!split) return
    try {
      await mutation.mutateAsync({ ...values, confirmed: split })
    } catch {
      return
    }
    notify.success(t("cancellationFee.refunded"))
    onSaved()
  })
  return {
    form,
    submit,
    /** The split of the typed refund; null until a valid amount is typed and previewed. */
    split,
    isAwaitingSplit: isValid && !split,
    previewError: isValid && preview.isError ? preview.error : null,
    retryPreview: () => void preview.refetch(),
    error: mutation.isError ? mutation.error : null,
    isPending: mutation.isPending || form.formState.isSubmitting,
  }
}
