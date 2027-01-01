import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

import {
  paymentQueryOptions,
  type PaymentApplication,
} from "@/features/event-overview/api/payments"
import { RetainedRefundDialog } from "@/features/event-overview/components/cancellation-fee/RetainedRefundDialog"
import {
  PaymentEditor,
  type RecordType,
} from "@/features/event-overview/components/PaymentEditor/PaymentEditor"

/**
 * The record dialog opened from a list row: a payment on the whole application, or a refund of the
 * row's term.
 */
// Figma (Design system v2): Platby · Zapsat platbu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28138-39996 (360 px: node-id=28138-40303)
export function RowPaymentEditor({
  applicationId,
  termId,
  type,
  isFromPayments,
  onClose,
  onStale,
  onRecorded,
  onCloseAutoFocus,
}: {
  applicationId: string
  termId: string
  type: RecordType
  /** The dialog as the Payments list draws it; see `PaymentEditor`. */
  isFromPayments?: boolean
  onClose: () => void
  /** A refund row whose overpayment is gone; the list reloads. */
  onStale: () => void
  onRecorded?: (type: RecordType, termId?: string) => void
  onCloseAutoFocus?: (event: Event) => void
}) {
  const { t } = useTranslation("eventOverview")
  const isRefund = type === "refund"
  const query = useQuery({ ...paymentQueryOptions(applicationId), refetchOnMount: "always" })
  // Seed the form only from a fresh response. Keep its mutation state mounted while
  // later refetches update the limit, including when the refund removes the overpayment.
  const [initialData, setInitialData] = useState<PaymentApplication | null>(null)
  const term = query.data?.terms.find((item) => item.termId === termId)
  const canRecord = !isRefund || (term?.refundableCzk ?? 0) > 0
  const isFresh = query.isFetchedAfterMount && !query.isFetching && query.isSuccess
  const isStale = !initialData && isFresh && !canRecord
  useEffect(() => {
    if (isStale) onStale()
  }, [isStale, onStale])
  if (!initialData && isFresh && canRecord) {
    setInitialData(query.data)
  }
  if (initialData) {
    const initialTerm = isRefund
      ? initialData.terms.find((item) => item.termId === termId)
      : undefined
    // With a kept amount one refund covers both, as on the term's card.
    if (initialTerm && initialTerm.retainedCzk > 0) {
      return (
        <RetainedRefundDialog
          application={initialData}
          term={initialTerm}
          isFromList
          onClose={onClose}
          onRecorded={() => onRecorded?.(type, termId)}
          onCloseAutoFocus={onCloseAutoFocus}
        />
      )
    }
    return (
      <PaymentEditor
        application={query.data ?? initialData}
        term={initialTerm}
        initialType={type}
        isFromPayments={isFromPayments}
        onClose={onClose}
        onRecorded={onRecorded}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    )
  }
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle>{t(isRefund ? "payment.refundTitle" : "payment.record")}</DialogTitle>
        {!query.isFetchedAfterMount || query.isFetching ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState
            title={t("payment.errorTitle")}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <p>{t("overpayments.refundNoLongerAvailable")}</p>
        )}
      </DialogContent>
    </Dialog>
  )
}
