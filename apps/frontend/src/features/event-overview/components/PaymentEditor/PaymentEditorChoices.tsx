import { useTranslation } from "react-i18next"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { usePaymentEditor } from "@/features/event-overview/components/PaymentEditor/hooks/usePaymentEditor"

import { PaymentTermChoice } from "./PaymentTermChoice"
import { PaymentTypeChoice } from "./PaymentTypeChoice"

export function PaymentEditorChoices({
  application,
  editor,
  isFromPayments,
}: {
  application: PaymentApplication
  editor: ReturnType<typeof usePaymentEditor>
  isFromPayments: boolean
}) {
  const { t } = useTranslation("eventOverview")
  const terms = editor.isRefund ? editor.refundTerms : application.terms
  const canChooseType =
    !isFromPayments &&
    (!editor.retainedRefundTerm || application.terms.some((term) => term.status === "CONFIRMED"))
  const isLocked = editor.mutation.isPending || editor.isUncertain
  return (
    <>
      {canChooseType && (
        <PaymentTypeChoice
          type={editor.type}
          isPending={isLocked}
          onChange={editor.changeType}
        />
      )}
      {editor.shouldShowRefundUnavailable && (
        <p
          role="status"
          className="text-sm text-muted-foreground"
        >
          {t("payment.refundUnavailable")}
        </p>
      )}
      {!editor.retainedRefundTerm || terms.length > 1 ? (
        <PaymentTermChoice
          terms={terms}
          termChoice={editor.termChoice}
          isRefund={editor.isRefund}
          isRefundUnavailable={editor.isRefundUnavailable}
          isPending={isLocked}
          onChange={editor.changeTerm}
        />
      ) : null}
    </>
  )
}
