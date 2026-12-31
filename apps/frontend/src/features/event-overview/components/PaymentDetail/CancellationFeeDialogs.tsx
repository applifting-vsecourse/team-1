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
  onDelete: () => void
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
  return (
    <CancellationFeeDialog
      application={application}
      term={term}
      onDelete={action === "edit" ? onDelete : undefined}
      onClose={onClose}
    />
  )
}
