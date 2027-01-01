import { useState, type RefObject } from "react"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { useReturnFocus } from "@/features/event-overview/hooks/useReturnFocus"

/** Which dialog of the term card is open, and where the focus goes back to after it. */
export function useTermDialogs(cardRef: RefObject<HTMLDivElement | null>) {
  const [paymentTermId, setPaymentTermId] = useState<string | null>(null)
  const [change, setChange] = useState<TermStatusDetail | null>(null)
  // The term the withdrawal dialog opens on; `null` there means the whole application.
  const [withdrawal, setWithdrawal] = useState<{ termId: string | null } | null>(null)
  const [termChange, setTermChange] = useState<TermStatusDetail | null>(null)
  const focus = useReturnFocus(cardRef)

  return {
    focus,
    paymentTermId,
    setPaymentTermId,
    change,
    setChange,
    withdrawal,
    setWithdrawal,
    termChange,
    setTermChange,
    isAnyOpen: Boolean(paymentTermId ?? change ?? withdrawal ?? termChange),
    closeAll: () => {
      setPaymentTermId(null)
      setChange(null)
      setWithdrawal(null)
      setTermChange(null)
    },
    openStatusChange: (term: TermStatusDetail, trigger: HTMLElement) => {
      focus.remember(trigger)
      setChange(term)
    },
    openTermChange: (term: TermStatusDetail, trigger: HTMLElement) => {
      focus.remember(trigger)
      setTermChange(term)
    },
    openWithdrawal: (term: TermStatusDetail, trigger: HTMLElement) => {
      focus.remember(trigger)
      setWithdrawal({ termId: term.termId })
    },
    settleOnTerm: (termId: string | null) =>
      focus.settle(() =>
        cardRef.current?.querySelector<HTMLElement>(
          `[data-term-id="${termId}"] [aria-haspopup="menu"]`,
        ),
      ),
  }
}
