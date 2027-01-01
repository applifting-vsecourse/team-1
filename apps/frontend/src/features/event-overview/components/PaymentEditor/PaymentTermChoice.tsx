import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { formatCzk } from "@/lib/money"
import { termLine, termTitle } from "@/lib/term-label"

import type { PaymentTerm } from "@/features/event-overview/api/payments"
import { WHOLE_APPLICATION } from "@/features/event-overview/components/PaymentEditor/lib/payment-editor"

export function PaymentTermChoice({
  terms,
  termChoice,
  isRefund,
  isRefundUnavailable,
  isPending,
  onChange,
}: {
  terms: PaymentTerm[]
  termChoice: string
  isRefund: boolean
  isRefundUnavailable: boolean
  isPending: boolean
  onChange: (value: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div
      hidden={isRefundUnavailable}
      className="flex flex-col gap-2"
    >
      <Label htmlFor="payment-term">
        {t(isRefund ? "payment.termRequired" : "payment.termLabel")}
      </Label>
      <Select
        value={termChoice}
        disabled={isPending}
        onValueChange={onChange}
      >
        <SelectTrigger
          id="payment-term"
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {isRefund ? null : (
            <SelectItem value={WHOLE_APPLICATION}>{t("payment.wholeApplication")}</SelectItem>
          )}
          {terms.map((candidate) => (
            <SelectItem
              key={candidate.termId}
              value={candidate.termId}
            >
              {isRefund && candidate.retainedCzk === 0
                ? `${termTitle(candidate)} · ${formatCzk(candidate.refundableCzk)}`
                : termLine(candidate)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
