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
  const { focus, change, withdrawal, termChange } = dialogs
  const paymentTerm = application?.terms.find((term) => term.termId === dialogs.paymentTermId)
  // A swap needs its term still active, a restoration still cancelled.
  const source = terms.find(
    (term) =>
      term.termId === termChange?.termId &&
      term.status !== "ARCHIVED" &&
      (term.status === "CANCELLED") === (termChange.status === "CANCELLED"),
  )

  return (
    <>
      {application && paymentTerm ? (
        <PaymentEditor
          application={application}
          term={paymentTerm}
          onClose={() => dialogs.setPaymentTermId(null)}
        />
      ) : null}
      {withdrawal ? (
        <OrganizerWithdrawal
          applicationId={applicationId}
          application={application}
          terms={activeTerms}
          initialTermId={withdrawal.termId}
          onSaved={() => dialogs.settleOnTerm(withdrawal.termId)}
          onClose={() => {
            dialogs.setWithdrawal(null)
            focus.restore()
          }}
        />
      ) : null}
      {change ? (
        <TermStatusChange
          applicationId={applicationId}
          term={change}
          hasPayments={hasPayments}
          onClose={() => {
            dialogs.setChange(null)
            focus.restore()
            // A cancelled term gets a new ⋯, not the one that opened the dialog.
            dialogs.settleOnTerm(change.termId)
          }}
        />
      ) : null}
      {termChange ? (
        <OrganizerTermChange
          applicationId={applicationId}
          application={application}
          term={source ?? termChange}
          isSourceGone={!source}
          onSaved={() => dialogs.settleOnTerm(termChange.termId)}
          onClose={() => {
            dialogs.setTermChange(null)
            focus.restore()
          }}
        />
      ) : null}
    </>
  )
}
