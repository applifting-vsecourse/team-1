import type { EventTerm } from "@/features/events/api/terms"
import { BatchTermDialog, type BatchTermAction } from "@/features/events/components/BatchTermDialog"
import { CancelTermDialog } from "@/features/events/components/CancelTermDialog/CancelTermDialog"
import { TermFormDialog } from "@/features/events/components/TermFormDialog/TermFormDialog"

export type EventTermDialog =
  | { kind: "add" }
  | { kind: "edit"; term: EventTerm }
  | { kind: "cancel"; term: EventTerm }
  | BatchTermAction

export function EventTermDialogs({
  dialog,
  eventId,
  isPaymentDateFixed,
  onClose,
  onFinishEditing,
  onCancelTerm,
  onTermSaved,
  onBatchSaved,
  onCancelled,
}: {
  dialog: EventTermDialog | null
  eventId: string
  isPaymentDateFixed: boolean
  onClose: () => void
  onFinishEditing: () => void
  onCancelTerm: (term: EventTerm) => void
  onTermSaved: (kind: "added" | "edited", term: EventTerm, previousTerm: EventTerm | null) => void
  onBatchSaved: (kind: BatchTermAction["kind"], ids: string[], count: number) => void
  onCancelled: (term: EventTerm, cancelledApplications: number) => void
}) {
  if (!dialog) return null
  switch (dialog.kind) {
    case "series":
    case "duplicate":
    case "price":
      return (
        <BatchTermDialog
          action={dialog}
          eventId={eventId}
          isPaymentDateFixed={isPaymentDateFixed}
          onClose={onClose}
          onSaved={(ids, count) => {
            onBatchSaved(dialog.kind, ids, count)
            onFinishEditing()
            onClose()
          }}
        />
      )
    case "add":
    case "edit": {
      const term = dialog.kind === "edit" ? dialog.term : null
      return (
        <TermFormDialog
          eventId={eventId}
          isPaymentDateFixed={isPaymentDateFixed}
          term={term}
          onClose={onClose}
          onSaved={(kind, saved) => {
            onTermSaved(kind, saved, term)
            onClose()
          }}
          onCancelTerm={onCancelTerm}
        />
      )
    }
    case "cancel":
      return (
        <CancelTermDialog
          eventId={eventId}
          term={dialog.term}
          onClose={onClose}
          onCancelled={(term, cancelledApplications) => {
            onCancelled(term, cancelledApplications)
            onClose()
          }}
        />
      )
  }
}
