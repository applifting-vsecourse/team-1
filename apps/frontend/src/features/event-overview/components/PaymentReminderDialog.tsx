import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"
import { termLine } from "@/lib/term-label"

import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"
import { sendPaymentReminders } from "@/features/event-overview/api/paymentReminders"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { BulkActionDialog } from "@/features/event-overview/components/BulkActionDialog/BulkActionDialog"

// Figma (Design system v2): Poslat výzvu k zaplacení? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-223187 (360 px: 28331-223641); toast: 28331-224588 (360 px: 28331-224994)
export function PaymentReminderDialog({
  eventId,
  entries,
  onClose,
  onDone,
}: {
  eventId: string
  entries: PaymentOverviewEntry[]
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const queryClient = useQueryClient()
  const debt = entries.reduce((sum, entry) => sum + entry.amountOwedCzk, 0)
  const send = useMutation({
    mutationFn: () =>
      sendPaymentReminders(
        eventId,
        entries.map((entry) => entry.applicationTermId),
      ),
    onSuccess: (rows) => {
      notify.success(
        t("paymentReminder.sentTitle"),
        t("paymentReminder.sentDescription", {
          count: rows.length,
          names: rows.map((row) => `${row.firstName} ${row.lastName}`).join(", "),
        }),
      )
      void queryClient.invalidateQueries({ queryKey: overviewKeys.payments() })
      onDone()
    },
    // The list is stale when a term stopped waiting meanwhile; show the truth, not the old picture.
    onError: () => void queryClient.invalidateQueries({ queryKey: overviewKeys.payments() }),
  })
  return (
    <BulkActionDialog
      isFullScreenOnMobile={false}
      title={t("paymentReminder.title")}
      isBusy={send.isPending}
      onClose={onClose}
      submit={
        <PendingButton
          isPending={send.isPending}
          size="lg"
          className="h-12 md:min-w-40"
          onClick={() => send.mutate()}
        >
          {t("paymentReminder.submit")}
        </PendingButton>
      }
    >
      <p>{t("paymentReminder.body")}</p>
      <p className="rounded-md bg-status-success-bg px-4 py-3 text-sm">
        {t("paymentReminder.summary", { count: entries.length, debt: formatCzk(debt) })}
      </p>
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{t("paymentReminder.recipients")}</p>
        <ul className="flex max-h-60 flex-col overflow-y-auto">
          {entries.map((entry) => (
            <li
              key={entry.applicationTermId}
              className="flex items-center justify-between gap-4 border-b border-border py-2 last:border-b-0"
            >
              <span>
                {entry.firstName} {entry.lastName}
                <span className="block text-sm text-muted-foreground">
                  {termLine({
                    name: entry.termName,
                    startsOn: entry.startsOn,
                    endsOn: entry.endsOn,
                  })}
                </span>
              </span>
              <span className="whitespace-nowrap tabular-nums">
                {formatCzk(entry.amountOwedCzk)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {entries.some((entry) => entry.lastReminderAt) ? (
        <p className="rounded-md bg-status-warning-bg px-4 py-3 text-sm">
          {t("paymentReminder.repeatWarning", {
            count: entries.filter((entry) => entry.lastReminderAt).length,
          })}
        </p>
      ) : null}
      {send.isError ? (
        <p
          role="alert"
          className="text-sm text-destructive"
        >
          {t("paymentReminder.failed")}
        </p>
      ) : null}
    </BulkActionDialog>
  )
}
