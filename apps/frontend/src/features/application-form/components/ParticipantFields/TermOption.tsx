import { TermPrice } from "@/components/atoms/MoneyAmount"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { formatDateRange } from "@/lib/date"
import { termName } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { PublicTerm } from "@/features/application-form/api/publicEvent"

/** One term as a tickable tile with its dates and price. */
export function TermOption({
  id,
  term,
  isSelected,
  isInvalid,
  isDisabled,
  messageId,
  onCheckedChange,
  onBlur,
}: {
  id: string
  term: PublicTerm
  isSelected: boolean
  isInvalid: boolean
  isDisabled: boolean | undefined
  messageId: string
  onCheckedChange: (isChecked: boolean) => void
  onBlur: () => void
}) {
  return (
    <Label
      htmlFor={id}
      className={cn(
        "min-h-20 cursor-pointer gap-2 rounded-lg border border-border-strong bg-card p-4 text-sm leading-5",
        !isDisabled && "lift",
        isSelected && "border-2 bg-accent",
        isInvalid && "border-2 border-field-error",
        isDisabled && "cursor-default bg-disabled text-disabled-foreground",
      )}
    >
      <Checkbox
        id={id}
        className="size-6"
        disabled={isDisabled}
        checked={isSelected}
        onCheckedChange={(isChecked) => onCheckedChange(Boolean(isChecked))}
        onBlur={onBlur}
        aria-invalid={isInvalid}
        aria-describedby={isInvalid ? messageId : undefined}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-medium">
          {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
        </span>
        {termName(term) ? (
          <>
            <span className="sr-only"> · </span>
            <span className="text-sm text-muted-foreground">{termName(term)}</span>
          </>
        ) : null}
      </span>
      <span className="sr-only"> · </span>
      <TermPrice
        className="font-medium"
        amountCzk={term.priceCzk}
      />
    </Label>
  )
}
