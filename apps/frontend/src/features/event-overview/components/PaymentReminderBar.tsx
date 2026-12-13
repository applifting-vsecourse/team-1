import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { formatCzk } from "@/lib/money"

import { MAX_REMINDER_SELECTION } from "@/features/event-overview/hooks/usePaymentReminderSelection"

// Figma (Design system v2): Platby, výběr k výzvě · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-151221 (360 px: 28331-188996)
export function PaymentReminderBar({
  count,
  debtCzk,
  isLimited = false,
  onClear,
  onSend,
}: {
  count: number
  /** The pick stopped at what one send takes. */
  isLimited?: boolean
  debtCzk: number
  onClear: () => void
  onSend: () => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
      <div className="text-sm">
        <p
          role="status"
          aria-atomic="true"
          className="font-medium tabular-nums"
        >
          {t("paymentReminder.selected", { count, debt: formatCzk(debtCzk) })}
        </p>
        <p className="text-muted-foreground">{t("paymentReminder.rule")}</p>
        {isLimited ? (
          <p className="text-muted-foreground">
            {t("paymentReminder.limit", { count: MAX_REMINDER_SELECTION })}
          </p>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-2 md:flex md:items-center md:gap-3">
        <Button
          variant="outline"
          size="lg"
          onClick={onClear}
        >
          <X aria-hidden />
          {t("paymentReminder.clear")}
        </Button>
        <Button
          size="lg"
          className="h-auto min-h-control whitespace-normal"
          onClick={onSend}
        >
          {t("paymentReminder.action")}
        </Button>
      </div>
    </div>
  )
}
