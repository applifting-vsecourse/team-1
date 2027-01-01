import { useRef, useState, type RefObject } from "react"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { useReturnFocus } from "@/features/event-overview/hooks/useReturnFocus"

type TermAction =
  | { kind: "payment"; termId: string }
  | { kind: "status"; term: TermStatusDetail }
  | { kind: "withdraw"; termId: string | null }
  | { kind: "change"; term: TermStatusDetail | null }

export function useTermDialogs(cardRef: RefObject<HTMLDivElement | null>) {
  const [dialog, setDialog] = useState<(TermAction & { id: number }) | null>(null)
  const latest = useRef(0)
  const focus = useReturnFocus(cardRef)

  // A reload can hide a dialog while its write is still pending. Even the same term can be
  // opened again, so only the latest opening may close the dialog or move focus.
  const open = (action: TermAction, trigger: HTMLElement) => {
    focus.remember(trigger)
    setDialog({ ...action, id: ++latest.current })
  }
  const settleOnTerm = (termId: string | null) => {
    if (dialog?.id !== latest.current) return
    focus.settle(() =>
      termId
        ? cardRef.current?.querySelector<HTMLElement>(
            `[data-term-id="${termId}"] [aria-haspopup="menu"]`,
          )
        : null,
    )
  }
  const close = () => {
    if (dialog?.id !== latest.current) return false
    setDialog(null)
    focus.restore()
    // A cancelled term gets a new ⋯, not the one that opened the dialog.
    if (dialog.kind === "status") settleOnTerm(dialog.term.termId)
    return true
  }

  return { dialog, open, close, settleOnTerm, dismiss: () => setDialog(null) }
}
