import { Minus, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import {
  MAX_DAYS,
  MIN_DAYS,
  paymentPeriodDaysError,
} from "@/features/events/lib/payment-period-days"

export function PaymentPeriodDaysField({
  days,
  isPending,
  error,
  onChange,
}: {
  days: string
  isPending: boolean
  error: ReturnType<typeof paymentPeriodDaysError>
  onChange: (value: string) => void
}) {
  const { t } = useTranslation("events")
  const count = Number(days)
  const isValid = !paymentPeriodDaysError(days)
  return (
    <div className="ml-8 flex w-auto max-w-xs flex-col gap-2">
      <Label htmlFor="payment-period">{t("paymentPeriod.label")}</Label>
      <div className="relative">
        <Input
          id="payment-period"
          // Chromium drops the letter in "2a5" with type="number" and would save 25.
          inputMode="numeric"
          value={days}
          disabled={isPending}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => {
            if (isValid && days !== String(count)) onChange(String(count))
          }}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? "payment-period-error" : undefined}
          className="peer pr-16"
        />
        {isValid ? (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-16 left-4 mr-2 ml-px flex items-center overflow-hidden text-base peer-focus:hidden"
          >
            <span className="invisible shrink-0">{days}</span>
            <span className="ms-1">{t("paymentPeriod.days", { count })}</span>
          </span>
        ) : null}
        <div className="absolute inset-y-0 right-1 flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={isPending || !isValid || count <= MIN_DAYS}
            aria-label={t("paymentPeriod.decrease")}
            onClick={() => onChange(String(count - 1))}
          >
            <Minus aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={isPending || (isValid && count >= MAX_DAYS)}
            aria-label={t("paymentPeriod.increase")}
            // Nothing valid to count from (0, empty, text): the nearest valid value is the minimum.
            onClick={() => onChange(String(isValid ? count + 1 : MIN_DAYS))}
          >
            <Plus aria-hidden />
          </Button>
        </div>
      </div>
      {error ? (
        <p
          id="payment-period-error"
          className="text-sm text-destructive"
        >
          {t(error)}
        </p>
      ) : null}
    </div>
  )
}
