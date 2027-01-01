import { useState } from "react"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { usePaymentBankCandidates } from "@/features/event-overview/components/PaymentEditor/hooks/usePaymentBankCandidates"
import { useRecordPayment } from "@/features/event-overview/components/PaymentEditor/hooks/useRecordPayment"
import {
  paymentAmount,
  paymentScope,
  WHOLE_APPLICATION,
  type RecordType,
} from "@/features/event-overview/components/PaymentEditor/lib/payment-editor"
import { hasUncertainOutcome } from "@/features/event-overview/components/RefreshAfterWrite"

export function usePaymentEditor({
  application,
  initialTerm,
  initialType,
  onRecorded,
  onClose,
}: {
  application: PaymentApplication
  initialTerm?: PaymentTerm
  initialType: RecordType
  onRecorded?: (type: RecordType, termId?: string) => void
  onClose: () => void
}) {
  // Opened on a refund: the preselected term, else the one the backend names, is chosen.
  const initialRefundTerm =
    initialType === "refund"
      ? (initialTerm ??
        application.terms.find((candidate) => candidate.termId === application.refundableTermId))
      : undefined
  const [type, setType] = useState<RecordType>(initialRefundTerm ? "refund" : "payment")
  const isRefund = type === "refund"
  const isRefundUnavailable = isRefund && application.refundableTermId === null
  // Keep the combined refund mounted even if a refresh removes the fee during the write.
  const [selection, setSelection] = useState(initialRefundTerm ?? initialTerm)
  const termChoice = selection?.termId ?? WHOLE_APPLICATION
  const term = application.terms.find((candidate) => candidate.termId === termChoice)
  const retainedRefundTerm = isRefund && selection && selection.retainedCzk > 0 ? selection : null
  const refundTerms = application.terms.filter((candidate) => candidate.refundableCzk > 0)
  // The limit of a refund is the overpayment of the chosen term, computed by the backend.
  const overpayment = isRefund ? (term?.refundableCzk ?? 0) : 0
  const scope = paymentScope(application, term)
  const [amount, setAmount] = useState(String(initialRefundTerm?.refundableCzk ?? ""))
  const [amountMode, setAmountMode] = useState(scope.payable > 0 ? "remaining" : "custom")
  const [isInvalid, setIsInvalid] = useState(false)
  const { isCustomAmount, remaining, receipt, isOverLimit } = paymentAmount({
    amount,
    amountMode,
    payable: scope.payable,
    isRefund,
    overpayment,
  })
  const bankMatches = usePaymentBankCandidates(
    application.id,
    !isRefund ? receipt : undefined,
    term?.termId,
  )
  const mutation = useRecordPayment({
    applicationId: application.id,
    termId: term?.termId,
    isRefund,
    onBankConflict: () => void bankMatches.refresh(),
    onSaved: () => {
      onRecorded?.(type, term?.termId)
      onClose()
    },
  })
  const isUncertain = hasUncertainOutcome(mutation.error)
  const canEdit = !mutation.isPending && !mutation.isSuccess && !isUncertain
  const shouldShowRefundUnavailable = isRefundUnavailable && canEdit && !retainedRefundTerm
  // A newly kept amount requires a split, unless the original write is still being verified.
  if (canEdit && isRefund && !retainedRefundTerm && term && term.retainedCzk > 0) {
    setSelection(term)
  }

  const changeType = (next: RecordType) => {
    setType(next)
    setIsInvalid(false)
    if (next === "refund") {
      const first = application.terms.find(
        (candidate) => candidate.termId === application.refundableTermId,
      )
      setSelection(first)
      setAmount(String(first?.refundableCzk ?? ""))
    } else {
      setSelection(initialTerm)
      setAmount("")
      setAmountMode(scope.payable > 0 ? "remaining" : "custom")
    }
  }
  const changeTerm = (value: string) => {
    setIsInvalid(false)
    const chosen = application.terms.find((candidate) => candidate.termId === value)
    setSelection(chosen)
    if (isRefund) {
      setAmount(String(chosen?.refundableCzk ?? ""))
    } else {
      setAmountMode(
        (chosen ? Math.max(0, chosen.owedCzk) : application.payableCzk) > 0
          ? "remaining"
          : "custom",
      )
    }
  }
  const changeAmountMode = (value: string) => {
    setAmountMode(value)
    setIsInvalid(false)
  }
  const changeAmount = (value: string) => {
    setAmount(value)
    setIsInvalid(false)
  }
  const submit = () => {
    if (isRefundUnavailable || isUncertain || mutation.isPending || bankMatches.isChecking) {
      return
    }
    if (receipt === undefined) {
      setIsInvalid(true)
      return
    }
    mutation.mutate({ amountCzk: receipt, bankMatch: bankMatches.selected })
  }
  return {
    type,
    term,
    retainedRefundTerm,
    termChoice,
    refundTerms,
    scope,
    amount,
    remaining,
    receipt,
    overpayment,
    isCustomAmount,
    isRefund,
    isRefundUnavailable,
    shouldShowRefundUnavailable,
    isAmountInvalid: isInvalid && receipt === undefined,
    isOverLimit,
    isUncertain,
    mutation,
    bankMatches,
    changeType,
    changeTerm,
    changeAmountMode,
    changeAmount,
    submit,
  }
}
