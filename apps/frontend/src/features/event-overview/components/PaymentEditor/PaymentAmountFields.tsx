import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

export function PaymentAmountFields({
  amount,
  remaining,
  isRefund,
  isFromPayments,
  isCustomAmount,
  isRefundUnavailable,
  isPending,
  isAmountInvalid,
  isOverLimit,
  overpayment,
  onModeChange,
  onAmountChange,
}: {
  amount: string
  remaining: number
  isRefund: boolean
  isFromPayments: boolean
  isCustomAmount: boolean
  isRefundUnavailable: boolean
  isPending: boolean
  isAmountInvalid: boolean
  isOverLimit: boolean
  overpayment: number
  onModeChange: (value: string) => void
  onAmountChange: (value: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  const invalidMessage = t(
    isOverLimit
      ? "payment.refundOverLimit"
      : isRefund
        ? "payment.invalidRefund"
        : "payment.invalidAmount",
    { amount: formatCzk(overpayment) },
  )
  const optionClass = cn(
    "flex min-h-control items-center py-2",
    isFromPayments ? "gap-3" : "gap-2 px-2",
  )
  const radioClass = isFromPayments ? "size-6" : "size-5"
  return (
    <>
      {!isRefund ? (
        <RadioGroup
          value={isCustomAmount ? "custom" : "remaining"}
          disabled={isPending}
          aria-label={t("payment.amountChoice")}
          className="gap-1"
          onValueChange={onModeChange}
        >
          {remaining > 0 ? (
            <Label
              className={optionClass}
              htmlFor="payment-remaining"
            >
              <RadioGroupItem
                value="remaining"
                id="payment-remaining"
                className={radioClass}
              />
              {t("payment.payRemaining", { amount: formatCzk(remaining) })}
            </Label>
          ) : null}
          <Label
            className={optionClass}
            htmlFor="payment-custom"
          >
            <RadioGroupItem
              value="custom"
              id="payment-custom"
              className={radioClass}
            />
            {t("payment.customAmount")}
          </Label>
        </RadioGroup>
      ) : null}
      {isCustomAmount && !isRefundUnavailable ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="payment-amount">{t("payment.amountRequired")}</Label>
          <div className="relative">
            <Input
              id="payment-amount"
              type="text"
              inputMode="numeric"
              value={amount}
              disabled={isPending}
              placeholder={t("payment.placeholder")}
              className="pr-12"
              aria-invalid={isAmountInvalid}
              aria-describedby={
                cn(isRefund && "payment-amount-hint", isAmountInvalid && "payment-amount-error") ||
                undefined
              }
              onChange={(event) => onAmountChange(event.target.value)}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-medium text-muted-foreground"
            >
              {t("payment.currency")}
            </span>
          </div>
          {isRefund ? (
            <p
              id="payment-amount-hint"
              className="text-sm text-muted-foreground"
            >
              {t("payment.refundHint")}
            </p>
          ) : null}
          {isAmountInvalid ? (
            <p
              id="payment-amount-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {invalidMessage}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  )
}
