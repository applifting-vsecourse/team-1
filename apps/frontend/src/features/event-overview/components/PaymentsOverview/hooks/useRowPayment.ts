import { useRef, useState, type RefObject } from "react"

import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"

/** The payment recorded from a row of the table and where the focus goes when its dialog closes. */
export function useRowPayment(listCard: RefObject<HTMLElement | null>) {
  const [entry, setEntry] = useState<PaymentOverviewEntry | null>(null)
  // The dialog has no trigger element, so focus goes back to the row's button by hand.
  const recordTrigger = useRef<HTMLElement | null>(null)
  const isEditorOpen = useRef(false)
  return {
    entry,
    open: (row: PaymentOverviewEntry, trigger: HTMLElement) => {
      recordTrigger.current = trigger
      isEditorOpen.current = true
      setEntry(row)
    },
    close: () => {
      isEditorOpen.current = false
      setEntry(null)
    },
    returnFocus: (event: Event) => {
      event.preventDefault()
      // The loading dialog hands over to the form: only a real close returns focus. A row that
      // left the list after saving falls back to the list.
      if (isEditorOpen.current) return
      const trigger = recordTrigger.current
      ;(trigger?.isConnected ? trigger : listCard.current)?.focus()
    },
  }
}
