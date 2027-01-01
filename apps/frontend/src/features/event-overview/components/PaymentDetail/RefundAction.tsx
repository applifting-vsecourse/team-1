import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

/** A refund of an overpayment (Figma "Akce plateb"); „Zapsat platbu“ is the page's main action. */
export function RefundAction({
  hasOverpayment,
  onRefund,
}: {
  hasOverpayment: boolean
  onRefund: () => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="ghost"
        size="lg"
        disabled={!hasOverpayment}
        aria-describedby={hasOverpayment ? undefined : "refund-unavailable"}
        onClick={onRefund}
      >
        {t("payment.recordRefundAction")}
      </Button>
      {hasOverpayment ? null : (
        <p
          id="refund-unavailable"
          className="text-center text-sm text-muted-foreground"
        >
          {t("payment.refundUnavailable")}
        </p>
      )}
    </div>
  )
}
