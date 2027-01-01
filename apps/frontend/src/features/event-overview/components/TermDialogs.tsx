import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { OrganizerTermChange } from "@/features/event-overview/components/OrganizerTermChange/OrganizerTermChange"
import { OrganizerWithdrawal } from "@/features/event-overview/components/OrganizerWithdrawal/OrganizerWithdrawal"
import { PaymentEditor } from "@/features/event-overview/components/PaymentEditor/PaymentEditor"
import { TermStatusChange } from "@/features/event-overview/components/TermStatusChange/TermStatusChange"
import type { useTermDialogs } from "@/features/event-overview/hooks/useTermDialogs"

/** Rendered outside the rows: a data reload may remove the menu that opened one of these dialogs. */
export function TermDialogs({
  dialogs,
  applicationId,
  application,
  terms,
  activeTerms,
  hasPayments,
}: {
  dialogs: ReturnType<typeof useTermDialogs>
  applicationId: string
  application: PaymentApplication | undefined
  terms: TermStatusDetail[]
  activeTerms: TermStatusDetail[]
  hasPayments: boolean
}) {
  const { dialog, close, settleOnTerm } = dialogs
  if (!dialog) return null
  if (dialog.kind === "payment") {
    const paymentTerm = application?.terms.find((term) => term.termId === dialog.termId)
    return application && paymentTerm ? (
      <PaymentEditor
        application={application}
        term={paymentTerm}
        onClose={close}
      />
    ) : null
  }
  if (dialog.kind === "withdraw") {
    return (
      <OrganizerWithdrawal
        applicationId={applicationId}
        application={application}
        terms={activeTerms}
        initialTermId={dialog.termId}
        onSaved={() => settleOnTerm(dialog.termId)}
        onClose={close}
      />
    )
  }
  if (dialog.kind === "status") {
    return (
      <TermStatusChange
        applicationId={applicationId}
        term={dialog.term}
        hasPayments={hasPayments}
        onClose={close}
      />
    )
  }

  const original = dialog.term
  // A swap needs its term still active, a restoration still cancelled.
  const source = terms.find(
    (term) =>
      term.termId === original?.termId &&
      term.status !== "ARCHIVED" &&
      (term.status === "CANCELLED") === (original.status === "CANCELLED"),
  )
  return (
    <OrganizerTermChange
      applicationId={applicationId}
      application={application}
      term={source ?? original}
      existingTermIds={terms.map((term) => term.termId)}
      isSourceGone={original !== null && !source}
      onSaved={() => settleOnTerm(original?.termId ?? null)}
      onClose={close}
    />
  )
}
