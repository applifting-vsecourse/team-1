import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

import type { PaymentBankCandidate } from "@/features/event-overview/api/payments"
import { PaymentBankMatchDetails } from "@/features/event-overview/components/PaymentEditor/PaymentBankMatchDetails"

const NO_BANK_MATCH = "none"

// Figma v2: Zapsat platbu · jedna odpovídající platba z výpisu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-246417 (360 px: 28339-246789)
// Figma v2: Zapsat platbu · více odpovídajících plateb z výpisu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-247312 (360 px: 28339-247684)
export function PaymentBankMatches({
  candidates,
  selectedId,
  onSelect,
  isDisabled,
}: {
  candidates: PaymentBankCandidate[]
  selectedId?: string
  onSelect: (id: string | null) => void
  isDisabled: boolean
}) {
  const { t } = useTranslation("eventOverview")
  const id = useId()
  const single = candidates.length === 1 ? candidates[0] : undefined
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="flex flex-col gap-3 rounded-lg border p-4 wrap-anywhere"
    >
      <div className="space-y-1">
        <h3
          id={`${id}-heading`}
          className="font-semibold"
        >
          {t(single ? "payment.bankMatch.singleTitle" : "payment.bankMatch.multipleTitle")}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t(single ? "payment.bankMatch.singleHint" : "payment.bankMatch.multipleHint")}
        </p>
      </div>
      {single ? (
        <>
          <div className="border-t pt-3">
            <PaymentBankMatchDetails candidate={single} />
          </div>
          <div className="flex items-center gap-3">
            <Checkbox
              id={`${id}-close`}
              checked={selectedId === single.id}
              onCheckedChange={(checked) => onSelect(checked === true ? single.id : null)}
              disabled={isDisabled}
            />
            <Label htmlFor={`${id}-close`}>{t("payment.bankMatch.close")}</Label>
          </div>
        </>
      ) : (
        <RadioGroup
          aria-labelledby={`${id}-heading`}
          value={selectedId ?? NO_BANK_MATCH}
          onValueChange={(value) => onSelect(value === NO_BANK_MATCH ? null : value)}
          disabled={isDisabled}
          className="gap-3"
        >
          {candidates.map((candidate) => (
            <div
              key={candidate.id}
              className="flex items-start gap-3"
            >
              <RadioGroupItem
                id={`${id}-${candidate.id}`}
                value={candidate.id}
                className="mt-0.5 size-5 shrink-0"
              />
              <Label
                htmlFor={`${id}-${candidate.id}`}
                className="block min-w-0 font-normal"
              >
                <PaymentBankMatchDetails candidate={candidate} />
              </Label>
            </div>
          ))}
          <div className="flex items-center gap-3">
            <RadioGroupItem
              id={`${id}-none`}
              value={NO_BANK_MATCH}
              className="size-5 shrink-0"
            />
            <Label htmlFor={`${id}-none`}>{t("payment.bankMatch.none")}</Label>
          </div>
        </RadioGroup>
      )}
    </section>
  )
}
