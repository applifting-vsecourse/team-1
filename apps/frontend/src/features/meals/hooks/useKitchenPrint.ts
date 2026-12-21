import { useCallback, useEffect, useRef, useState } from "react"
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
  term: Pick<KitchenTerm, "termId" | "allergies" | "specialRequests"> | undefined,
): { print: () => void; isPrintRecorded: boolean } {
  const { t } = useTranslation("meals")
  const isBusy = useRef(false)
  const [isPrintRecorded, setPrintRecorded] = useState(false)

  const print = useCallback(() => {
    if (!term || isBusy.current) return
    isBusy.current = true
    recordKitchenSummaryAction(eventId, term, "PRINT")
      .then(() => {
        // Rendered with the restrictions before the browser takes the page.
        flushSync(() => setPrintRecorded(true))
        window.print()
      })
      .catch(() => notify.error(t("kitchen.printNotRecorded")))
      .finally(() => {
        isBusy.current = false
        setPrintRecorded(false)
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

  return { print, isPrintRecorded }
}
