import { useEffect, useState } from "react"
import {
  onlineManager,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode, HTTPError, translatedErrorMessage } from "@/lib/api-client"
import { formatCzk } from "@/lib/money"

import { refundPreviewQueryOptions, type PaymentTerm } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { hasUncertainOutcome } from "@/features/event-overview/components/RefreshAfterWrite"
import {
  contextBalances,
  isSameSource,
  refundLimit,
} from "@/features/event-overview/lib/refund-balances"

export function useRetainedRefundPreview({
  applicationId,
  term,
  amountCzk,
  write,
}: {
  applicationId: string
  term: PaymentTerm
  amountCzk: number | null
  write: Pick<UseMutationResult, "error" | "status">
}) {
  const { t } = useTranslation("economics")
  const client = useQueryClient()
  // A split read before the connection dropped needs a new confirmation after reconnecting.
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

  // A lost response can follow a recorded refund: no new split may be offered to confirm.
  const isUncertain = hasUncertainOutcome(write.error)
  const [isMissing, setMissing] = useState(false)
  const canPreview = amountCzk !== null && !isUncertain && !isMissing
  const preview = useQuery({
    ...refundPreviewQueryOptions(applicationId, amountCzk ?? 0, term.termId),
    // A return to the tab while recording would preview the state after the refund.
    enabled: canPreview && write.status !== "pending" && write.status !== "success",
  })
  // Cached data can survive a reload, a failed request or a pause while offline.
  const split =
    canPreview && preview.isSuccess && preview.fetchStatus === "idle" ? preview.data : null
  const isPaused = canPreview && preview.isPaused
  const previewError = canPreview && !isPaused && preview.isError ? preview.error : null
  // No amount can be previewed in this dialog anymore. Refresh the card once so reopening it
  // offers an ordinary refund of any overpayment.
  if (apiErrorCode(previewError) === "CANCELLATION_FEE_NOT_FOUND") setMissing(true)
  useEffect(() => {
    if (isMissing) {
      void client.invalidateQueries({
        queryKey: overviewKeys.paymentsOf(applicationId),
        exact: true,
      })
    }
  }, [applicationId, client, isMissing])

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
  const isRefused = previewError instanceof HTTPError && !hasUncertainOutcome(previewError)
  const isContradicted =
    (current !== null && !isSameSource(current, opened)) ||
    (write.status === "error" && !isUncertain) ||
    (isRefused && !limit)
  if (isContradicted && !isOutdated) setOutdated(true)
  const previewProblem = isMissing
    ? { message: t("cancellationFee.previewMissingFee") }
    : isPaused || (previewError && !limit)
      ? {
          message: previewError ? translatedErrorMessage(previewError) : undefined,
          retry: previewError && !isRefused ? () => void preview.refetch() : undefined,
        }
      : null
  // What the preview says now outranks the refused write.
  const error = previewProblem || limit || isUncertain ? null : write.error
  return {
    split,
    isAwaitingSplit: isMissing || (amountCzk !== null && !split),
    limitMessage,
    balances: contextBalances({
      opened,
      split,
      limit,
      isOutdated,
      hasProblem: isUncertain || previewProblem !== null || error !== null,
    }),
    previewProblem,
    error,
    isUncertain,
  }
}
