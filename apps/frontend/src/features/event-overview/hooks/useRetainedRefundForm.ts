import { useEffect, useRef, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { currentLanguage } from "@/i18n"
import { parseAmount } from "@/lib/amount"
import { HTTPError, translatedErrorMessage } from "@/lib/api-client"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import { recordRefund, refundPreviewQueryOptions } from "@/features/event-overview/api/payments"
import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { useRefreshAfterCancellationFee } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeSaved"
import { hasUncertainOutcome } from "@/features/event-overview/components/RefreshAfterWrite"
import {
  contextBalances,
  isSameSource,
  refundLimit,
  type RefundSource,
} from "@/features/event-overview/lib/refund-balances"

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
        t("cancellationFee.amountInvalid"),
      ),
  })
  const form = useForm<RetainedRefundValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: "" },
  })
  const typed = parseAmount(form.watch("amount"), language) ?? 0
  const isValid = typed > 0 && typed <= API_MAX_CZK
  // A split read before the connection dropped is not one to confirm: read it again. The reset
  // query waits offline and loads once the network is back.
  const client = useQueryClient()
  useEffect(
    () =>
      onlineManager.subscribe((isOnline) => {
        if (isOnline) return
        void client.resetQueries({
          queryKey: overviewKeys.all(),
          predicate: (query) => query.queryKey[1] === overviewKeys.refundPreviewSegment,
        })
      }),
    [client],
  )
  const mutation = useMutation({
    // Money is never queued to be sent later without a new confirmation.
    networkMode: "always",
    mutationFn: ({ amount, confirmed }: RetainedRefundValues & { confirmed: RefundSource }) =>
      recordRefund(
        application.id,
        requestId.current,
        // The schema let only a readable number through.
        parseAmount(amount, language)!,
        term.termId,
        confirmed,
      ),
    onSettled: async (_, error, { amount }) => {
      await refresh()
      // A refused write means the preview is out of date; the organizer confirms the new one.
      // Reset after the refresh, not refetched before it: enabling the query again would read it
      // twice, and a failed second read would drop the split already shown.
      if (error && !hasUncertainOutcome(error)) {
        void client.resetQueries({
          queryKey: refundPreviewQueryOptions(
            application.id,
            parseAmount(amount, language)!,
            term.termId,
          ).queryKey,
          exact: true,
        })
      }
    },
  })
  // A lost response can follow a recorded refund: no new split may be offered to confirm.
  const isUncertain = hasUncertainOutcome(mutation.error)
  const canPreview = isValid && !isUncertain
  const preview = useQuery({
    ...refundPreviewQueryOptions(application.id, typed, term.termId),
    // Off while recording: a return to the tab would preview the state after the refund.
    enabled: canPreview && !mutation.isPending && !mutation.isSuccess,
  })
  // Money moves only after the split of this very amount has been shown (D-392). Data of an
  // earlier answer stays in the query while it reloads, fails or waits offline.
  const split =
    canPreview && preview.isSuccess && preview.fetchStatus === "idle" ? preview.data : null
  const isPaused = canPreview && preview.isPaused
  const previewError = canPreview && !isPaused && preview.isError ? preview.error : null
  const limit = refundLimit(previewError)
  const limitMessage = limit
    ? t(
        limit.overpaymentCzk > 0
          ? "cancellationFee.refundTooHighTotal"
          : "cancellationFee.refundTooHigh",
        { amount: formatCzk(limit.overpaymentCzk + limit.retainedCzk) },
      )
    : null
  const opened = { overpaymentCzk: term.refundableCzk, retainedCzk: term.retainedCzk }
  const current = split ?? limit
  // Once anything contradicts the amounts read on opening, they never come back.
  const [isOutdated, setOutdated] = useState(false)
  const isContradicted =
    (current !== null && !isSameSource(current, opened)) ||
    (mutation.isError && !isUncertain) ||
    (previewError instanceof HTTPError && !hasUncertainOutcome(previewError) && !limit)
  if (isContradicted && !isOutdated) setOutdated(true)
  // A refusal of the server (4xx) would only repeat.
  const isRetryable =
    previewError !== null &&
    (!(previewError instanceof HTTPError) || hasUncertainOutcome(previewError))
  const submit = form.handleSubmit(async (values) => {
    // Checked here too: the connection may be gone before the screen says so.
    if (!split || !onlineManager.isOnline()) return
    try {
      await mutation.mutateAsync({ ...values, confirmed: split })
    } catch {
      return
    }
    notify.success(
      t("eventOverview:payment.refundRecordedToast", {
        amount: formatCzk(parseAmount(values.amount, language)!),
      }),
    )
    onSaved()
  })
  const previewProblem =
    isPaused || (previewError && !limit)
      ? {
          message: previewError ? translatedErrorMessage(previewError) : undefined,
          retry: isRetryable ? () => void preview.refetch() : undefined,
        }
      : null
  // One warning at a time: what the preview says now outranks the refused write.
  const error = previewError || isPaused || isUncertain ? null : mutation.error
  return {
    form,
    submit,
    /** The split of the typed refund; null until a valid amount is typed and previewed. */
    split,
    isAwaitingSplit: isValid && !split,
    /** Not a form error: revalidating the field, as on blur, would drop it. */
    limitMessage,
    /** The balances to show next to the term. */
    balances: contextBalances({
      opened,
      split,
      limit,
      isOutdated,
      hasProblem: isUncertain || previewProblem !== null || error !== null,
    }),
    /** Why there is no split to confirm; the limit of the refund shows under the field instead. */
    previewProblem,
    error,
    /** A new amount leaves the refused write behind. */
    forgetError: () => {
      if (mutation.isError) mutation.reset()
    },
    isUncertain,
    isPending: mutation.isPending || form.formState.isSubmitting,
  }
}
