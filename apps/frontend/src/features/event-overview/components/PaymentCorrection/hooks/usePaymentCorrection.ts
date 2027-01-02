import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"

import {
  correctionPreviewQueryOptions,
  correctPayment,
  type CorrectionPreview,
  type Payment,
  type PaymentApplication,
} from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  isCorrectionAmount,
  parseCorrectionAmount,
  recordedTermId,
  WHOLE_APPLICATION,
} from "@/features/event-overview/components/PaymentCorrection/lib/payment-correction"
import { hasUncertainOutcome } from "@/features/event-overview/components/RefreshAfterWrite"

/**
 * The correction of a recorded payment or refund: the new term and amount, the preview of what it
 * does and the save. The request id stays the same for the whole dialog, so a repeated save does
 * not correct the payment twice.
 */
export function usePaymentCorrection({
  application,
  payment,
  onClose,
}: {
  application: PaymentApplication
  payment: Payment
  onClose: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const [requestId] = useState(() => crypto.randomUUID())
  const originalTermId = recordedTermId(payment)
  const initialTermChoice = originalTermId ?? WHOLE_APPLICATION
  const [termChoice, setTermChoice] = useState(initialTermChoice)
  const [amount, setAmount] = useState(String(Math.abs(payment.amountCzk)))
  const [isInvalid, setIsInvalid] = useState(false)
  const parsed = parseCorrectionAmount(amount)
  const isValid = isCorrectionAmount(parsed)
  const targetTermId = termChoice === WHOLE_APPLICATION ? undefined : termChoice
  const mutation = useMutation({
    mutationFn: (preview: CorrectionPreview) =>
      correctPayment(application.id, payment, requestId, parsed, targetTermId, preview),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: overviewKeys.all() }),
        client.invalidateQueries({ queryKey: participantKeys.applications() }),
      ])
      notify.success(t("payment.correctionSaved"))
      onClose()
    },
  })
  const isUncertain = hasUncertainOutcome(mutation.error)
  const preview = useQuery({
    ...correctionPreviewQueryOptions(application.id, payment.id, parsed, targetTermId),
    enabled: isValid && !mutation.isPending && !isUncertain,
  })
  const error = mutation.error ?? preview.error
  const isPreviewCurrent = isValid && preview.data !== undefined
  const canSave = isPreviewCurrent && !preview.isFetching && !preview.isError
  const isStale =
    apiErrorCode(error) === "PAYMENT_RECEIPT_ALREADY_CANCELLED" ||
    apiErrorCode(error) === "PAYMENT_DUE_DATE_CHANGED"
  const isUnchanged = parsed === Math.abs(payment.amountCzk) && termChoice === initialTermChoice

  const submit = () => {
    if (isUncertain || isStale || mutation.isPending) return
    if (!isValid) {
      setIsInvalid(true)
      return
    }
    if (isUnchanged || !canSave || !preview.data) return
    mutation.mutate(preview.data)
  }

  return {
    termChoice,
    setTermChoice,
    amount,
    changeAmount: (text: string) => {
      setAmount(text)
      setIsInvalid(false)
    },
    originalTerm:
      originalTermId === null
        ? null
        : application.terms.find((term) => term.termId === originalTermId),
    preview: {
      amount: parsed,
      termId: targetTermId,
      result: isValid ? preview.data : undefined,
      isUnchanged,
      isLoading: !isUnchanged && isValid && !isPreviewCurrent && preview.isFetching,
    },
    error,
    isAmountInvalid: isInvalid && !isValid,
    /** The refund limit is a fault of the amount: it is shown under the field (Figma 21569-79733). */
    isOverLimit: apiErrorCode(error) === "REFUND_EXCEEDS_OVERPAYMENT",
    isStale,
    isUncertain,
    isPending: mutation.isPending,
    isSaveDisabled: isUnchanged || mutation.isPending || !canSave,
    submit,
  }
}
