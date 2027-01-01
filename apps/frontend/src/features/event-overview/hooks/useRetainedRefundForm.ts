import { useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { onlineManager, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { currentLanguage } from "@/i18n"
import { parseAmount } from "@/lib/amount"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import { recordRefund } from "@/features/event-overview/api/payments"
import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { useRefreshAfterCancellationFee } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeSaved"
import { hasUncertainOutcome } from "@/features/event-overview/components/RefreshAfterWrite"
import { useRetainedRefundPreview } from "@/features/event-overview/hooks/useRetainedRefundPreview"
import type { RefundSource } from "@/features/event-overview/lib/refund-balances"

export type RetainedRefundValues = { amount: string }

/** The largest amount the API reads; the limit of this refund is for the server preview. */
const API_MAX_CZK = 2_147_483_647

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
  const { t } = useTranslation(["economics", "eventOverview"])
  const language = currentLanguage()
  const refresh = useRefreshAfterCancellationFee(application.eventId)
  // One id per dialog: a retry of the same refund must not be recorded twice.
  const requestId = useRef(crypto.randomUUID())
  const schema = z.object({
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("cancellationFee.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= API_MAX_CZK,
        t("cancellationFee.refundAboveMaximum", { amount: formatCzk(API_MAX_CZK) }),
      ),
  })
  const form = useForm<RetainedRefundValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: "" },
  })
  const amount = useWatch({ control: form.control, name: "amount" })
  const typed = parseAmount(amount, language) ?? 0
  const isValid = typed > 0 && typed <= API_MAX_CZK
  const client = useQueryClient()
  const mutation = useMutation({
    // Money is never queued to be sent later without a new confirmation.
    networkMode: "always",
    mutationFn: ({ amountCzk, confirmed }: { amountCzk: number; confirmed: RefundSource }) =>
      recordRefund(application.id, requestId.current, amountCzk, term.termId, confirmed),
    onSettled: async (_, error, { amountCzk }) => {
      await refresh()
      // Reset only after the refresh. Reading before the query is enabled again would fetch twice.
      if (error && !hasUncertainOutcome(error)) {
        void client.resetQueries({
          queryKey: overviewKeys.refundPreview(application.id, amountCzk, term.termId),
          exact: true,
        })
      }
    },
  })
  const preview = useRetainedRefundPreview({
    applicationId: application.id,
    term,
    amountCzk: isValid ? typed : null,
    write: mutation,
  })
  const submit = form.handleSubmit(async (values) => {
    // Checked here too: the connection may be gone before the screen says so.
    const amountCzk = parseAmount(values.amount, language)
    if (!preview.split || amountCzk !== typed || !onlineManager.isOnline()) return
    try {
      await mutation.mutateAsync({ amountCzk, confirmed: preview.split })
    } catch {
      return
    }
    notify.success(t("eventOverview:payment.refundRecordedToast", { amount: formatCzk(amountCzk) }))
    onSaved()
  })
  return {
    form,
    submit,
    ...preview,
    /** A new amount leaves the refused write behind. */
    forgetError: () => {
      if (mutation.isError) mutation.reset()
    },
    isPending: mutation.isPending || form.formState.isSubmitting,
  }
}
