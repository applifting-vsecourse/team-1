import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { usePaymentEditor } from "@/features/event-overview/components/PaymentEditor/hooks/usePaymentEditor"
import type { RecordType } from "@/features/event-overview/components/PaymentEditor/lib/payment-editor"
import { PaymentAmountFields } from "@/features/event-overview/components/PaymentEditor/PaymentAmountFields"
import { PaymentBankMatches } from "@/features/event-overview/components/PaymentEditor/PaymentBankMatches"
import { PaymentEditorActions } from "@/features/event-overview/components/PaymentEditor/PaymentEditorActions"
import { PaymentEditorPreview } from "@/features/event-overview/components/PaymentEditor/PaymentEditorPreview"
import { PaymentScopeSummary } from "@/features/event-overview/components/PaymentEditor/PaymentScopeSummary"
import { PaymentTermChoice } from "@/features/event-overview/components/PaymentEditor/PaymentTermChoice"
import { PaymentTypeChoice } from "@/features/event-overview/components/PaymentEditor/PaymentTypeChoice"

export type { RecordType } from "@/features/event-overview/components/PaymentEditor/lib/payment-editor"

type Props = {
  application: PaymentApplication
  onClose: () => void
  onRecorded?: (type: RecordType, termId?: string) => void
  /** Term preselected in the dialog; without it the summary of the application. */
  term?: PaymentTerm
  /** Opens the dialog on the refund of the overpayment instead of on a payment. */
  initialType?: RecordType
  /** Opened from a Payments row: the row decides the type and the title names the person. */
  isFromPayments?: boolean
  /** Where focus goes after the dialog closes; the dialog has no trigger of its own to return to. */
  onCloseAutoFocus?: (event: Event) => void
}

/**
 * Record a payment or a refund: a Payment / Refund switch, the term, the amount, the
 * result after saving and Back / Record on the right. A refund is offered only for terms the
 * backend reports an overpayment for (`refundableTermId`, `refundableCzk`) and is limited by it.
 */
// Figma v2: US-111 Zapsat platbu k termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21524-72082 (360 px: node-id=21524-72479)
// Figma v2: US-111 Vratka není dostupná · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21524-77365 (360 px: node-id=21524-77723)
export function PaymentEditor({
  application,
  onClose,
  onRecorded,
  term: initialTerm,
  initialType = "payment",
  isFromPayments = false,
  onCloseAutoFocus,
}: Props) {
  const { t } = useTranslation("eventOverview")
  const editor = usePaymentEditor({ application, initialTerm, initialType, onRecorded, onClose })
  const { bankMatches, mutation, isRefund, isRefundUnavailable, shouldShowRefundUnavailable } =
    editor
  const name = `${application.firstName} ${application.lastName}`
  const title = isFromPayments
    ? t(isRefund ? "payment.refundFor" : "payment.recordFor", { name })
    : t(isRefund ? "payment.refundTitle" : "payment.record")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className={cn(
          "max-h-[calc(100dvh-2rem)] grid-cols-1 gap-4 overflow-y-auto p-6 sm:max-w-160",
          shouldShowRefundUnavailable && "sm:gap-6",
          isFromPayments && "gap-5",
        )}
        onCloseAutoFocus={onCloseAutoFocus}
        {...(isFromPayments && { "aria-describedby": undefined })}
      >
        <DialogHeader>
          <DialogTitle
            className={cn("tracking-tight", isFromPayments ? "text-2xl font-bold" : "text-lg")}
          >
            {title}
          </DialogTitle>
          {isFromPayments ? null : (
            <DialogDescription>
              {name} · {t("payment.applicationCode", { code: application.code })}
            </DialogDescription>
          )}
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            editor.submit()
          }}
        >
          {!isFromPayments && (
            <PaymentTypeChoice
              type={editor.type}
              isPending={mutation.isPending}
              onChange={editor.changeType}
            />
          )}
          {shouldShowRefundUnavailable && (
            <p
              role="status"
              className="text-sm text-muted-foreground"
            >
              {t("payment.refundUnavailable")}
            </p>
          )}
          <PaymentTermChoice
            terms={isRefund ? editor.refundTerms : application.terms}
            termChoice={editor.termChoice}
            isRefund={isRefund}
            isRefundUnavailable={isRefundUnavailable}
            isPending={mutation.isPending}
            onChange={editor.changeTerm}
          />
          <PaymentScopeSummary
            scope={editor.scope}
            term={editor.term}
            isRefund={isRefund}
            isFromPayments={isFromPayments}
            overpayment={editor.overpayment}
          />
          <PaymentAmountFields
            amount={editor.amount}
            remaining={editor.remaining}
            isRefund={isRefund}
            isFromPayments={isFromPayments}
            isCustomAmount={editor.isCustomAmount}
            isRefundUnavailable={isRefundUnavailable}
            isPending={mutation.isPending}
            isAmountInvalid={editor.isAmountInvalid}
            isOverLimit={editor.isOverLimit}
            overpayment={editor.overpayment}
            onModeChange={editor.changeAmountMode}
            onAmountChange={editor.changeAmount}
          />
          <PaymentEditorPreview
            applicationId={application.id}
            termId={editor.term?.termId}
            paid={editor.scope.paid}
            overpayment={editor.overpayment}
            receipt={editor.receipt}
            isRefund={isRefund}
            isFromPayments={isFromPayments}
            isPending={mutation.isPending}
          />
          {bankMatches.candidates.length > 0 && (
            <PaymentBankMatches
              candidates={bankMatches.candidates}
              selectedId={bankMatches.selected?.id}
              onSelect={bankMatches.select}
              isDisabled={mutation.isPending || bankMatches.isChecking}
            />
          )}
          {bankMatches.isError && (
            <Alert variant="warning">
              <AlertDescription>{t("payment.bankMatch.lookupFailed")}</AlertDescription>
            </Alert>
          )}
          <PaymentEditorActions
            error={mutation.error}
            isRefund={isRefund}
            isUncertain={editor.isUncertain}
            isRefundUnavailable={isRefundUnavailable}
            isPending={mutation.isPending}
            isCheckingBank={bankMatches.isChecking}
            onClose={onClose}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}
