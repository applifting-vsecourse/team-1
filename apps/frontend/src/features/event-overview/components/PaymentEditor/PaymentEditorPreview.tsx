import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { DetailItem } from "@/components/molecules/DetailItem"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { formatCzk } from "@/lib/money"

import { paymentPreviewQueryOptions } from "@/features/event-overview/api/payments"

export function PaymentEditorPreview({
  applicationId,
  termId,
  paid,
  overpayment,
  receipt,
  isRefund,
  isFromPayments,
  isPending,
}: {
  applicationId: string
  termId?: string
  paid: number
  overpayment: number
  receipt?: number
  isRefund: boolean
  isFromPayments: boolean
  isPending: boolean
}) {
  const { t } = useTranslation("eventOverview")
  // Not while saving: the refetch after the write would preview the payment a second time.
  const previewAmount = !isRefund ? receipt : undefined
  const previewQuery = useQuery({
    ...paymentPreviewQueryOptions(applicationId, previewAmount, termId),
    enabled: previewAmount !== undefined && !isPending,
  })
  // A failed refetch keeps its data: an outdated preview must not be shown.
  const preview =
    previewAmount !== undefined && !previewQuery.isError ? previewQuery.data : undefined
  const isPreviewStale = previewQuery.isPlaceholderData || previewQuery.isFetching
  const previewCzk = (value: number) => (isPreviewStale ? "…" : formatCzk(value))
  const hasOverpayment = preview !== undefined && !isPreviewStale && preview.overpaymentCzk > 0
  const previewValue = preview
    ? previewCzk(hasOverpayment ? preview.overpaymentCzk : preview.debtCzk)
    : ""
  return (
    <>
      {hasOverpayment ? (
        <Alert className="border-status-warning bg-status-warning-bg">
          <AlertTitle className="line-clamp-none">{t("payment.overpaymentWarning")}</AlertTitle>
          <AlertDescription className="text-base">
            {t(
              preview.isOverpaymentIncrease
                ? "payment.overpaymentIncreaseWarningDescription"
                : "payment.overpaymentWarningDescription",
              { amount: previewValue },
            )}
          </AlertDescription>
        </Alert>
      ) : null}
      <div aria-live="polite">
        {isRefund && receipt !== undefined ? (
          <DetailItem label={t("payment.afterCorrection")}>
            {t("payment.refundResult", {
              paid: formatCzk(paid),
              newPaid: formatCzk(paid - receipt),
              overpayment: formatCzk(overpayment - receipt),
            })}
          </DetailItem>
        ) : hasOverpayment ? null : preview && isFromPayments ? ( // The warning already says the amount.
          <p className="text-sm">
            {t("payment.preview")} {previewValue}
          </p>
        ) : preview && termId !== undefined ? (
          <DetailItem label={t("payment.afterCorrection")}>
            {t("payment.paymentResult", {
              paid: formatCzk(paid),
              newPaid: previewCzk(preview.paidCzk),
              owed: previewValue,
            })}
          </DetailItem>
        ) : preview ? (
          <div className="flex flex-col gap-1 border-t pt-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <span className="text-sm text-muted-foreground">{t("payment.preview")}</span>
            <span className="text-lg font-semibold tabular-nums">{previewValue}</span>
          </div>
        ) : null}
      </div>
    </>
  )
}
