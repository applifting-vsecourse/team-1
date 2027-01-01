import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { apiErrorCode } from "@/lib/api-client"
import { formatDateTime } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { Payment, PaymentApplication } from "@/features/event-overview/api/payments"
import { usePaymentCorrection } from "@/features/event-overview/components/PaymentCorrection/hooks/usePaymentCorrection"
import { correctionTerms } from "@/features/event-overview/components/PaymentCorrection/lib/payment-correction"
import { PaymentCorrectionAmount } from "@/features/event-overview/components/PaymentCorrection/PaymentCorrectionAmount"
import { PaymentCorrectionPreview } from "@/features/event-overview/components/PaymentCorrection/PaymentCorrectionPreview"
import { PaymentCorrectionTerm } from "@/features/event-overview/components/PaymentCorrection/PaymentCorrectionTerm"
import { RefreshAfterWrite } from "@/features/event-overview/components/RefreshAfterWrite"

// Figma v2: US-112 Upravit platbu · předvyplněný zápis · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21569-73036 (360 px: node-id=21569-73472)
// Figma v2: US-112 Upravit vratku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21569-78237 (360 px: node-id=21569-78678)
// Figma v2: US-112 Oprava vratky převyšuje limit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21569-79733 · Probíhá ukládání opravy · node-id=21569-80544
export function PaymentCorrection({
  application,
  payment,
  onClose,
}: {
  application: PaymentApplication
  payment: Payment
  onClose: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const correction = usePaymentCorrection({ application, payment, onClose })
  const { originalTerm, error, isOverLimit, isStale, isUncertain, isPending } = correction
  const isRefund = payment.amountCzk < 0

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className={cn(
          "flex max-h-[calc(100dvh-2rem)] flex-col overflow-y-auto bg-card p-4 sm:max-w-160 sm:p-6",
          isRefund && !isUncertain && !isStale && !isOverLimit && "sm:max-w-130",
        )}
      >
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="text-xl tracking-tight">
            {t(isRefund ? "payment.correctRefundTitle" : "payment.correctTitle")}
          </DialogTitle>
          <DialogDescription>
            {application.firstName} {application.lastName} ·{" "}
            {t("payment.applicationCode", { code: application.code })}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            correction.submit()
          }}
        >
          <dl>
            <dt className="text-sm text-muted-foreground">{t("payment.originalValue")}</dt>
            <dd className="mt-2">
              {t(isRefund ? "payment.typeRefund" : "payment.typePayment")}{" "}
              {formatCzk(payment.amountCzk)}
              {originalTerm ? ` · ${termTitle(originalTerm)}` : ""}
              {" · "}
              {t("payment.correctionRecorded", { date: formatDateTime(payment.createdAt) })}
            </dd>
          </dl>
          {!isStale && (
            <div className="flex flex-col gap-4">
              <PaymentCorrectionTerm
                value={correction.termChoice}
                terms={correctionTerms(application, payment)}
                canBeWhole={!isRefund}
                isDisabled={isPending}
                onChange={correction.setTermChoice}
              />
              <PaymentCorrectionAmount
                value={correction.amount}
                isInvalid={correction.isAmountInvalid}
                limitMessage={isOverLimit ? error?.message : undefined}
                isDisabled={isPending}
                onChange={correction.changeAmount}
              />
            </div>
          )}
          {!isStale && (
            <PaymentCorrectionPreview
              {...correction.preview}
              terms={application.terms}
              originalAmount={payment.amountCzk}
              originalTerm={originalTerm}
            />
          )}
          {error && !isOverLimit ? (
            <p
              role="alert"
              className="text-sm text-destructive"
            >
              {isStale && apiErrorCode(error) === "PAYMENT_RECEIPT_ALREADY_CANCELLED" && (
                <strong className="mb-1 block">{t("payment.staleCorrection")}</strong>
              )}
              {isUncertain ? t("payment.uncertainCorrection") : error.message}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isPending}
              className="w-full sm:flex-1"
              onClick={onClose}
            >
              {t("payment.cancelCorrection")}
            </Button>
            {isUncertain || isStale ? (
              <RefreshAfterWrite
                label={t("payment.refreshHistory")}
                onRefreshed={onClose}
              />
            ) : (
              <PendingButton
                isPending={isPending}
                type="submit"
                size="lg"
                disabled={correction.isSaveDisabled}
                className="w-full sm:flex-1"
              >
                {t(isPending ? "payment.saving" : "payment.saveCorrection")}
              </PendingButton>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
