import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function PaymentCorrectionAmount({
  value,
  isInvalid,
  limitMessage,
  isDisabled,
  onChange,
}: {
  value: string
  isInvalid: boolean
  /** Set when a refund is over the overpayment that is left. */
  limitMessage: string | undefined
  isDisabled: boolean
  onChange: (amount: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  const isOverLimit = limitMessage !== undefined
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor="correct-payment-amount">{t("payment.correctionAmount")}</Label>
      <div className="relative">
        <Input
          id="correct-payment-amount"
          inputMode="decimal"
          className="pr-12"
          value={value}
          disabled={isDisabled}
          aria-invalid={isInvalid || isOverLimit}
          aria-describedby={isOverLimit ? "correct-payment-limit" : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground"
        >
          {t("payment.currency")}
        </span>
      </div>
      {isInvalid ? (
        <p
          role="alert"
          className="text-sm text-destructive"
        >
          {t("payment.invalidAmount")}
        </p>
      ) : isOverLimit ? (
        <p
          id="correct-payment-limit"
          role="alert"
          className="text-sm text-destructive"
        >
          {limitMessage}
        </p>
      ) : null}
    </div>
  )
}
