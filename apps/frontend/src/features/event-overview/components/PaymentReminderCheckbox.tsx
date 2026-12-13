import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { formatDate } from "@/lib/date"

import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"

/** A checkbox of the selection mode; a reminder that already went out is explained, not hidden. */
export function PaymentReminderCheckbox({
  entry,
  isSelected,
  isLimitReached,
  onToggle,
}: {
  entry: PaymentOverviewEntry
  isSelected: boolean
  isLimitReached: boolean
  onToggle: (isSelected: boolean) => void
}) {
  const { t } = useTranslation("eventOverview")
  const hint = entry.lastReminderDeliveredAt
    ? t("paymentReminder.alreadySent", { date: formatDate(entry.lastReminderDeliveredAt) })
    : entry.lastReminderAt
      ? t("paymentReminder.queuedHint")
      : entry.reminderDisabled
        ? t("paymentReminder.disabledHint")
        : null
  const checkbox = (
    <Checkbox
      className="relative mt-0.5 size-6 shrink-0 after:absolute after:-inset-2.5 md:after:hidden"
      checked={isSelected}
      disabled={!entry.reminderPending || (isLimitReached && !isSelected)}
      aria-label={t("paymentReminder.selectRow", {
        name: `${entry.firstName} ${entry.lastName}`,
      })}
      onCheckedChange={(checked) => onToggle(checked === true)}
    />
  )
  if (!hint) return checkbox
  // The span takes the hover of a disabled checkbox, which would not fire it itself.
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex">{checkbox}</span>
        </TooltipTrigger>
        <TooltipContent sideOffset={4}>{hint}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
