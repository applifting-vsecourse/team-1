import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { formatCurrencyAmount, formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"

import {
  recordPayment,
  recordRefund,
  type PaymentBankCandidate,
} from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"

export function useRecordPayment({
  applicationId,
  termId,
  isRefund,
  onBankConflict,
  onSaved,
}: {
  applicationId: string
  termId?: string
  isRefund: boolean
  onBankConflict: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const [requestId] = useState(() => crypto.randomUUID())

  return useMutation({
    mutationFn: ({
      amountCzk,
      bankMatch,
    }: {
      amountCzk: number
      bankMatch?: PaymentBankCandidate
    }) => {
      if (isRefund) return recordRefund(applicationId, requestId, amountCzk, termId!)
      if (bankMatch) return recordPayment(applicationId, requestId, amountCzk, termId, bankMatch.id)
      return termId
        ? recordPayment(applicationId, requestId, amountCzk, termId)
        : recordPayment(applicationId, requestId, amountCzk)
    },
    onError: (error) => {
      if (apiErrorCode(error) === "BANK_TRANSACTION_NOT_MATCHABLE") onBankConflict()
    },
    onSuccess: async (_, { amountCzk, bankMatch }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: overviewKeys.all() }),
        client.invalidateQueries({ queryKey: participantKeys.applications() }),
      ])
      // Figma v2: Platby · platba zapsaná, platba z výpisu uzavřená · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-248207 (360 px: 28339-248579)
      if (bankMatch) {
        notify.success(
          t("payment.bankMatch.recorded"),
          t("payment.bankMatch.recordedDescription", {
            amount: formatCurrencyAmount(bankMatch.amountCents / 100, "CZK"),
          }),
        )
      } else {
        notify.success(
          t(isRefund ? "payment.refundRecordedToast" : "payment.recordedToast", {
            amount: formatCzk(amountCzk),
          }),
        )
      }
      onSaved()
    },
  })
}
