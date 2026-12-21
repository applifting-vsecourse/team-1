import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import { recordKitchenSummaryAction, type KitchenTerm } from "@/features/meals/api/meals"

/**
 * Printing the kitchen summary names restrictions, so it is recorded by the server first and printed only when that
 * worked. The button and Ctrl/Cmd+P (taken over for the page) do that. A print the browser starts on its own (its
 * menu) cannot wait for the server: `isPrintRecorded` stays false and the page leaves the restrictions out of it.
 */
export function useKitchenPrint(
  eventId: string,
  term: KitchenTerm | undefined,
): { print: () => void; isPrintRecorded: boolean } {
  const { t } = useTranslation("meals")
  const isBusy = useRef(false)
  const [recordedTerm, setRecordedTerm] = useState<KitchenTerm>()
  const current = useRef<{ eventId: string; term: KitchenTerm | undefined } | null>(null)
  useLayoutEffect(() => {
    current.current = { eventId, term }
    return () => {
      current.current = null
    }
  }, [eventId, term])

  const print = useCallback(() => {
    if (!term || isBusy.current) return
    isBusy.current = true
    recordKitchenSummaryAction(eventId, term, "PRINT")
      .then(() => {
        const isCurrent = () =>
          current.current?.eventId === eventId && current.current.term === term
        if (!isCurrent()) return
        // Render only the audited snapshot for the browser to capture.
        flushSync(() => setRecordedTerm(term))
        if (isCurrent()) window.print()
      })
      .catch(() => notify.error(t("kitchen.printNotRecorded")))
      .finally(() => {
        isBusy.current = false
        setRecordedTerm(undefined)
      })
  }, [eventId, term, t])

  useEffect(() => {
    if (!term) return
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "p") {
        event.preventDefault()
        print()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [term, print])

  return { print, isPrintRecorded: term !== undefined && recordedTerm === term }
}
