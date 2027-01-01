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
  const [termChoice, setTermChoice] = useState(
    initialRefundTerm?.termId ?? initialTerm?.termId ?? WHOLE_APPLICATION,
  )
  // The chosen term; without one the dialog works with the whole application.
  const term = application.terms.find((candidate) => candidate.termId === termChoice)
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
  const shouldShowRefundUnavailable =
    isRefundUnavailable && !mutation.isPending && !mutation.isSuccess && !isUncertain

  const changeType = (next: RecordType) => {
    setType(next)
    setIsInvalid(false)
    if (next === "refund") {
      const first = application.terms.find(
        (candidate) => candidate.termId === application.refundableTermId,
      )
      setTermChoice(first?.termId ?? WHOLE_APPLICATION)
      setAmount(String(first?.refundableCzk ?? ""))
    } else {
      setTermChoice(initialTerm?.termId ?? WHOLE_APPLICATION)
      setAmount("")
      setAmountMode(scope.payable > 0 ? "remaining" : "custom")
    }
  }
  const changeTerm = (value: string) => {
    setTermChoice(value)
    setIsInvalid(false)
    const chosen = application.terms.find((candidate) => candidate.termId === value)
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
