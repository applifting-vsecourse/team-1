import { useState } from "react"

import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"

/**
 * The reminder selection of the Payments list: the mode that shows the checkboxes, what is picked
 * and the dialog. Only a term that may be reminded can be picked, and a pick that a filter hides
 * is dropped.
 */
/** What the API accepts in one send; picking all rows stops there. */
export const MAX_REMINDER_SELECTION = 1000

export function usePaymentReminderSelection(entries: PaymentOverviewEntry[]) {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  // The checkboxes only appear when the organizer asks for them, so the list reads as a list first.
  const [isSelecting, setIsSelecting] = useState(false)
  const pending = entries.filter((entry) => entry.reminderPending)
  const selected = pending.filter((entry) => selectedIds.has(entry.applicationTermId))
  return {
    isSelecting,
    isDialogOpen,
    pending,
    selected,
    selectedIds,
    select: setSelectedIds,
    clear: () => setSelectedIds(new Set()),
    toggleSelecting: () => {
      setIsSelecting(!isSelecting)
      setSelectedIds(new Set())
    },
    openDialog: () => setIsDialogOpen(true),
    closeDialog: () => setIsDialogOpen(false),
    finish: () => {
      setIsDialogOpen(false)
      setSelectedIds(new Set())
    },
  }
}
