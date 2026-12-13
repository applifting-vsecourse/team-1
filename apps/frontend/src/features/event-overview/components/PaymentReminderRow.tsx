import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { formatDate, formatDateTime } from "@/lib/date"

import { setApplicationPaymentReminder } from "@/features/event-overview/api/paymentReminders"
import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"

// Figma (Design system v2): Detail přihlášky, Platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-234675 (360 px: 28331-235073)
export function PaymentReminderRow({
  term,
  application,
}: {
  term: PaymentTerm
  application: PaymentApplication
}) {
  const { t } = useTranslation("eventOverview")
  const queryClient = useQueryClient()
  const toggle = useMutation({
    mutationFn: (isEnabled: boolean) => setApplicationPaymentReminder(application.id, isEnabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: overviewKeys.payments() }),
  })
  if (term.paymentReminderSentAt) {
    return (
      <p className="border-t pt-2 text-sm">
        <span className="text-muted-foreground">{t("paymentReminder.rowLabel")}: </span>
        {term.paymentReminderDeliveredAt
          ? t("paymentReminder.sentOn", { date: formatDateTime(term.paymentReminderDeliveredAt) })
          : t("paymentReminder.queuedOn", { date: formatDateTime(term.paymentReminderSentAt) })}
        {" · "}
        {term.paymentReminderSentByName
          ? t("paymentReminder.byHand", { name: term.paymentReminderSentByName })
          : t("paymentReminder.automatic")}
      </p>
    )
  }
  // Only a debt on a confirmed term can still get a reminder; for anything else there is nothing to switch.
  if (term.status !== "CONFIRMED" || term.owedCzk <= 0) return null
  const isDisabled = application.paymentReminderDisabledAt !== null
  const id = `payment-reminder-${term.termId}`
  return (
    <div className="flex flex-col gap-1 border-t pt-2 text-sm">
      <div className="flex items-center gap-2">
        <Switch
          id={id}
          checked={!isDisabled}
          disabled={toggle.isPending}
          onCheckedChange={(isChecked) => toggle.mutate(isChecked)}
        />
        <Label
          htmlFor={id}
          className="font-normal"
        >
          {t("paymentReminder.toggle")}
        </Label>
      </div>
      {isDisabled ? (
        <p className="text-muted-foreground">
          {t("paymentReminder.disabledBy", {
            name: application.paymentReminderDisabledByName ?? "",
            date: formatDate(application.paymentReminderDisabledAt!),
          })}
        </p>
      ) : null}
      {toggle.isError ? (
        <p
          role="alert"
          className="text-destructive"
        >
          {t("paymentReminder.toggleFailed")}
        </p>
      ) : null}
    </div>
  )
}
