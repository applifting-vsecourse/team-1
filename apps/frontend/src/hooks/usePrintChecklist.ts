import { useCallback, useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { useTranslation } from "react-i18next"

import type { Checklist } from "@/components/molecules/PrintChecklist"
import { notify } from "@/lib/notify"

export function usePrintChecklist() {
  const { t } = useTranslation("common")
  const [checklist, setChecklist] = useState<Checklist | null>(null)
  const [isPreparing, setIsPreparing] = useState(false)
  const job = useRef<symbol | null>(null)

  useEffect(() => {
    const clearPrint = () => setChecklist(null)
    window.addEventListener("afterprint", clearPrint)
    return () => {
      job.current = null
      window.removeEventListener("afterprint", clearPrint)
    }
  }, [])

  const cancel = useCallback(() => {
    if (!job.current) return false
    job.current = null
    setIsPreparing(false)
    return true
  }, [])

  const print = async (load: () => Promise<Checklist>) => {
    if (job.current) return
    const id = Symbol()
    job.current = id
    setIsPreparing(true)
    try {
      const prepared = await load()
      if (job.current !== id) return
      flushSync(() => setChecklist(prepared))
      window.print()
    } catch {
      if (job.current === id) {
        setChecklist(null)
        notify.error(t("checklist.failed"))
      }
    } finally {
      if (job.current === id) {
        job.current = null
        setIsPreparing(false)
      }
    }
  }

  return { checklist, isPreparing, print, cancel }
}
