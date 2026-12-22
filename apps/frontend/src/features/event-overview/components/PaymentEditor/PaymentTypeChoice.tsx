import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

import type { RecordType } from "@/features/event-overview/components/PaymentEditor/lib/payment-editor"

export function PaymentTypeChoice({
  type,
  isPending,
  onChange,
}: {
  type: RecordType
  isPending: boolean
  onChange: (value: RecordType) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <RadioGroup
      value={type}
      disabled={isPending}
      aria-label={t("payment.typeChoice")}
      className="grid grid-cols-2 gap-4"
      onValueChange={(value) => onChange(value as RecordType)}
    >
      <div className="flex min-h-control items-center gap-2 p-2">
        <RadioGroupItem
          value="payment"
          id="payment-type-payment"
          className="size-5"
        />
        <Label htmlFor="payment-type-payment">{t("payment.typePayment")}</Label>
      </div>
      <div className="flex min-h-control items-center gap-2 p-2">
        <RadioGroupItem
          value="refund"
          id="payment-type-refund"
          className="size-5"
        />
        <Label htmlFor="payment-type-refund">{t("payment.typeRefund")}</Label>
      </div>
    </RadioGroup>
  )
}
