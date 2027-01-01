import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { CancellationFeeDialog } from "@/features/event-overview/components/cancellation-fee/CancellationFeeDialog"
import { DeleteCancellationFeeDialog } from "@/features/event-overview/components/cancellation-fee/DeleteCancellationFeeDialog"
import { RetainedRefundDialog } from "@/features/event-overview/components/cancellation-fee/RetainedRefundDialog"

export type CancellationFeeAction = "write" | "edit" | "refund" | "delete"

/** The kept amount of a cancelled term: written or edited, deleted, or partly given back. */
export function CancellationFeeDialogs({
  application,
  term,
  action,
  onDelete,
  onClose,
}: {
  application: PaymentApplication
  term: PaymentTerm
  action: CancellationFeeAction
  /** Deleting starts from the term as it is now, not as it was when the edit opened. */
  onDelete: (term: PaymentTerm) => void
  onClose: () => void
}) {
  if (action === "delete") {
    return (
      <DeleteCancellationFeeDialog
        application={application}
        term={term}
        onClose={onClose}
      />
    )
  }
  if (action === "refund") {
    return (
      <RetainedRefundDialog
        application={application}
        term={term}
        onClose={onClose}
      />
    )
  }
  // Refunds and deletions keep their starting balance while their own writes refresh the page;
  // writing and editing always check the current one.
  const currentTerm = application.terms.find(({ termId }) => termId === term.termId)
  if (!currentTerm) return null
  return (
    <CancellationFeeDialog
      application={application}
      term={currentTerm}
      onDelete={() => onDelete(currentTerm)}
      onClose={onClose}
    />
  )
}
