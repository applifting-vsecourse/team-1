import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termLine } from "@/lib/term-label"

import type { PaymentTerm } from "@/features/event-overview/api/payments"
import { WHOLE_APPLICATION } from "@/features/event-overview/components/PaymentCorrection/lib/payment-correction"

export function PaymentCorrectionTerm({
  value,
  terms,
  canBeWhole,
  isDisabled,
  onChange,
}: {
  value: string
  terms: PaymentTerm[]
  /** A payment can cover the whole application, a refund always belongs to one term. */
  canBeWhole: boolean
  isDisabled: boolean
  onChange: (termChoice: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor="correct-payment-term">{t("payment.termRequired")}</Label>
      <Select
        value={value}
        disabled={isDisabled}
        onValueChange={onChange}
      >
        <SelectTrigger
          id="correct-payment-term"
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {canBeWhole ? (
            <SelectItem value={WHOLE_APPLICATION}>{t("payment.wholeApplication")}</SelectItem>
          ) : null}
          {terms.map((term) => (
            <SelectItem
              key={term.termId}
              value={term.termId}
            >
              {termLine(term)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
