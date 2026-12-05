import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { DetailLine } from "@/components/molecules/DetailLine"
import { Button } from "@/components/ui/button"
import { formatDate, formatTime } from "@/lib/date"
import { termLine } from "@/lib/term-label"

import type { Stay } from "@/features/participant/api/applications"
import { StayDialog, type StayTerm } from "@/features/participant/components/TermStay"

/**
 * „Pozdější příjezd nebo dřívější odjezd“ in an opened term row: the saved times, or the link that
 * opens the dialog to enter them.
 */
// Figma (Design system v2): #633 Moje přihláška · rozbalené řádky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28130-15493 (360 px: 28130-16023)
export function TermStayLine({ applicationId, term }: { applicationId: string; term: StayTerm }) {
  const { t } = useTranslation("participant")
  const [mode, setMode] = useState<"view" | "edit" | "confirmDelete">("view")
  const actionRef = useRef<HTMLButtonElement>(null)
  const saved: Stay = term.stay ?? { lateArrival: null, earlyDeparture: null }
  const hasSaved = saved.lateArrival !== null || saved.earlyDeparture !== null
  const wall = (label: string, value: string) =>
    `${label} ${formatDate(value)} ${t("stay.at")} ${formatTime(value)}`

  return (
    <DetailLine label={t("termDetail.stay")}>
      <span className="flex flex-wrap items-center gap-x-4">
        {saved.lateArrival ? <span>{wall(t("stay.arrival"), saved.lateArrival)}</span> : null}
        {saved.earlyDeparture ? (
          <span>{wall(t("stay.departure"), saved.earlyDeparture)}</span>
        ) : null}
        <Button
          ref={actionRef}
          type="button"
          variant="link"
          className="h-control px-0 font-medium underline"
          disabled={term.termEditable === false}
          aria-label={t(hasSaved ? "stay.editLabel" : "stay.addLabel", { term: termLine(term) })}
          onClick={() => setMode("edit")}
        >
          {t(hasSaved ? "termDetail.edit" : "termDetail.enter")}
        </Button>
      </span>
      {mode !== "view" ? (
        <StayDialog
          applicationId={applicationId}
          term={term}
          writer="participant"
          saved={saved}
          mode={mode}
          onMode={setMode}
          restoreFocus={() => actionRef.current?.focus()}
        />
      ) : null}
    </DetailLine>
  )
}
