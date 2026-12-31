import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { OrganizerTermChange } from "@/features/event-overview/components/OrganizerTermChange"
import { OrganizerWithdrawal } from "@/features/event-overview/components/OrganizerWithdrawal"
import { PaymentEditor } from "@/features/event-overview/components/PaymentEditor"
import { TermStatusChange } from "@/features/event-overview/components/TermStatusChange"
import type { useTermDialogs } from "@/features/event-overview/hooks/useTermDialogs"

/** Rendered outside the rows: a data reload may remove the menu that opened one of these dialogs. */
export function TermDialogs({
  dialogs,
  applicationId,
  application,
  activeTerms,
  hasPayments,
}: {
  dialogs: ReturnType<typeof useTermDialogs>
  applicationId: string
  application: PaymentApplication | undefined
  activeTerms: TermStatusDetail[]
  hasPayments: boolean
}) {
  const { focus, change, withdrawal, termChange } = dialogs
  const paymentTerm = application?.terms.find((term) => term.termId === dialogs.paymentTermId)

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
          term={termChange}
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
