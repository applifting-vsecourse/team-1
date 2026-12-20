import { useCallback, useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import { recordKitchenSummaryAction } from "@/features/meals/api/meals"

/**
 * Printing the kitchen summary is recorded by the server. The button records first and prints only when that
 * worked; printing from the browser menu or Ctrl/Cmd+P cannot wait, so the `beforeprint` event records it on the
 * side. A print started by the button is recorded once, not twice.
 */
export function useKitchenPrint(eventId: string, termId: string | undefined): () => void {
  const { t } = useTranslation("meals")
  const isBusy = useRef(false)
  const isRecorded = useRef(false)

  useEffect(() => {
    if (!termId) return
    const onBeforePrint = () => {
      if (isRecorded.current) {
        isRecorded.current = false
        return
      }
      void recordKitchenSummaryAction(eventId, termId, "PRINT").catch(() => {
        notify.error(t("kitchen.printNotRecorded"))
      })
    }
    window.addEventListener("beforeprint", onBeforePrint)
    return () => window.removeEventListener("beforeprint", onBeforePrint)
  }, [eventId, termId, t])

  return useCallback(() => {
    if (!termId || isBusy.current) return
    isBusy.current = true
    recordKitchenSummaryAction(eventId, termId, "PRINT")
      .then(() => {
        isRecorded.current = true
        window.print()
        // `beforeprint` has fired by now; a print the browser refused must not swallow the next one.
        isRecorded.current = false
      })
      .catch(() => notify.error(t("kitchen.printNotRecorded")))
      .finally(() => {
        isBusy.current = false
      })
  }, [eventId, termId, t])
}
