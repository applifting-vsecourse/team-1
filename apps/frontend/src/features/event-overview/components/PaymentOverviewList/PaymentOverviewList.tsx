import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { usePagination } from "@/hooks/usePagination"

import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"
import { PaymentListPagination } from "@/features/event-overview/components/PaymentListPagination"
import { PaymentOverviewRow } from "@/features/event-overview/components/PaymentOverviewList/PaymentOverviewRow"
import {
  MAX_REMINDER_SELECTION,
  type usePaymentReminderSelection,
} from "@/features/event-overview/hooks/usePaymentReminderSelection"

// Figma (Design system v2): #800 / Platby (Seznam · Platby) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-16842 (360 px: node-id=28045-17214)
export function PaymentOverviewList({
  entries,
  eventId,
  page,
  onPageChange,
  onRecord,
  selection,
}: {
  entries: PaymentOverviewEntry[]
  eventId: string
  page: number
  onPageChange: (page: number) => void
  onRecord: (entry: PaymentOverviewEntry, trigger: HTMLElement) => void
  selection: ReturnType<typeof usePaymentReminderSelection>
}) {
  const { pending, isSelecting, selectedIds, select: onSelect } = selection
  // "Select all" picks only terms never reminded, so the next batch is the rest, not a repeat;
  // a repeat is chosen row by row.
  const unsent = pending.filter((entry) => !entry.lastReminderAt)
  const { t } = useTranslation("eventOverview")
  const { pageItems, ...pagination } = usePagination(entries, "", undefined, {
    page,
    setPage: onPageChange,
  })
  return (
    <>
      {isSelecting && unsent.length > 0 ? (
        <div className="flex min-h-control items-center gap-4 border-t px-4">
          <Checkbox
            id="payment-select-all"
            checked={
              unsent.every((entry) => selectedIds.has(entry.applicationTermId))
                ? true
                : unsent.some((entry) => selectedIds.has(entry.applicationTermId))
                  ? "indeterminate"
                  : false
            }
            onCheckedChange={(checked) =>
              onSelect(
                checked === true
                  ? new Set(
                      unsent
                        .slice(0, MAX_REMINDER_SELECTION)
                        .map((entry) => entry.applicationTermId),
                    )
                  : new Set(),
              )
            }
          />
          <Label htmlFor="payment-select-all">{t("paymentReminder.selectAll")}</Label>
        </div>
      ) : null}
      <ul aria-label={t("paymentsOverview.list")}>
        {pageItems.map((entry) => (
          <PaymentOverviewRow
            key={entry.termId + entry.applicationId}
            entry={entry}
            eventId={eventId}
            isSelecting={isSelecting}
            isSelected={selectedIds.has(entry.applicationTermId)}
            isLimitReached={selectedIds.size >= MAX_REMINDER_SELECTION}
            onRecord={(trigger) => onRecord(entry, trigger)}
            onToggle={(isSelected) => {
              const next = new Set(selectedIds)
              if (isSelected && next.size >= MAX_REMINDER_SELECTION) return
              if (isSelected) next.add(entry.applicationTermId)
              else next.delete(entry.applicationTermId)
              onSelect(next)
            }}
          />
        ))}
      </ul>
      {/* The list is one card on a phone too, so the pages get its hairline and padding there. */}
      <PaymentListPagination
        className="border-t px-4 py-4"
        {...pagination}
        onPageChange={pagination.setPage}
      />
    </>
  )
}
