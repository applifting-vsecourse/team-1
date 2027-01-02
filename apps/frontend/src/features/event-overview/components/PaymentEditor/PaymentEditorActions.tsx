import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"

import { RefreshAfterWrite } from "@/features/event-overview/components/RefreshAfterWrite"

export function PaymentEditorActions({
  error,
  isUncertain,
  isPending,
  isRefund,
  isRefundUnavailable,
  isCheckingBank,
  onClose,
}: {
  error: Error | null
  isUncertain: boolean
  isPending: boolean
  isRefund: boolean
  isRefundUnavailable: boolean
  isCheckingBank: boolean
  onClose: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const warning = isRefund ? t("payment.uncertainRecord") : t("payment.uncertainPayment")
  return (
    <>
      {error ? (
        <Alert variant="destructive">
          {isRefund && !isUncertain ? (
            <AlertTitle className="line-clamp-none">{t("payment.refundFailed")}</AlertTitle>
          ) : null}
          <AlertDescription>{isUncertain ? warning : error.message}</AlertDescription>
        </Alert>
      ) : null}
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="sm:flex-1"
          disabled={isPending}
          onClick={onClose}
        >
          {t("payment.dialogCancel")}
        </Button>
        {isUncertain ? (
          <RefreshAfterWrite
            label={t("payment.refreshOverview")}
            onRefreshed={onClose}
          />
        ) : (
          <PendingButton
            type="submit"
            size="lg"
            className="sm:flex-1"
            isPending={isPending}
            disabled={isRefundUnavailable || isPending || isCheckingBank}
          >
            {isPending
              ? t("payment.saving")
              : isRefund
                ? t(isRefundUnavailable ? "payment.confirm" : "payment.refund")
                : t("payment.record")}
          </PendingButton>
        )}
      </DialogFooter>
    </>
  )
}
