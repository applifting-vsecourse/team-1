import { useState } from "react"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { termTitle } from "@/lib/term-label"

import type { EventTerm } from "@/features/events/api/terms"
import type { BatchTermAction } from "@/features/events/components/BatchTermDialog"

export type TermNotice =
  | { kind: "cancelled"; term: EventTerm; cancelledApplications: number }
  | { kind: "price"; count: number }

export function useTermActionResults() {
  const { t } = useTranslation("events")
  const [changedIds, setChangedIds] = useState<string[]>([])
  const [notice, setNotice] = useState<TermNotice | null>(null)

  function clearHighlight() {
    setChangedIds([])
  }

  function recordTermSaved(
    kind: "added" | "edited",
    term: EventTerm,
    previousTerm: EventTerm | null,
  ) {
    if (previousTerm && previousTerm.priceCzk !== term.priceCzk) {
      clearHighlight()
      setNotice({ kind: "price", count: 1 })
    } else {
      notify.success(t(`terms.notice.${kind}`, { name: termTitle(term) }))
      setChangedIds([term.id])
      setNotice(null)
    }
  }

  function recordBatchSaved(kind: BatchTermAction["kind"], ids: string[], count: number) {
    if (kind === "price") {
      clearHighlight()
      setNotice({ kind, count })
    } else {
      const message =
        kind === "series"
          ? t("terms.batch.seriesCreated", { count })
          : t("terms.batch.duplicateCreated")
      notify.success(message)
      setChangedIds(ids)
      setNotice(null)
    }
  }

  function recordCancellation(term: EventTerm, cancelledApplications: number) {
    clearHighlight()
    setNotice({ kind: "cancelled", term, cancelledApplications })
  }

  return {
    notice,
    changedIds,
    clearHighlight,
    recordTermSaved,
    recordBatchSaved,
    recordCancellation,
  }
}
