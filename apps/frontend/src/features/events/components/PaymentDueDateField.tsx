import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { Label } from "@/components/ui/label"
import { todayIsoInAppZone } from "@/lib/date-input"

export function PaymentDueDateField({
  id,
  label,
  value,
  onChange,
  error,
  period,
  max,
  isDisabled,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string | null
  period?: { startsOn: string; endsOn: string }
  /** The latest selectable day: the day before the term starts. */
  max?: string
  isDisabled: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <DateField
        id={id}
        value={value}
        disabled={isDisabled}
        onChange={onChange}
        min={todayIsoInAppZone()}
        max={max}
        unavailablePeriod={period}
        openOn={period?.startsOn ?? max}
        placeholder={t("paymentPeriod.selectDate")}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? (
        <p
          id={`${id}-error`}
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}
