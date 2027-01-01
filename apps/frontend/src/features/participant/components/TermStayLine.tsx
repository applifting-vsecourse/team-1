import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { termLine } from "@/lib/term-label"

import type { Stay } from "@/features/participant/api/applications"
import { StayDialog } from "@/features/participant/components/StayDialog/StayDialog"
import { TermDetailRow } from "@/features/participant/components/TermDetailRow"
import { formatWall, type StayMode, type StayTerm } from "@/features/participant/lib/stay"

/**
 * „Pozdější příjezd nebo dřívější odjezd“ in an opened term row: the saved times, or the link that
 * opens the dialog to enter them.
 */
// Figma (Design system v2): #633 Moje přihláška · rozbalené řádky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28130-15493 (360 px: 28130-16023)
export function TermStayLine({ applicationId, term }: { applicationId: string; term: StayTerm }) {
  const { t } = useTranslation("participant")
  const [mode, setMode] = useState<StayMode>("view")
  const actionRef = useRef<HTMLButtonElement>(null)
  const saved: Stay = term.stay ?? { lateArrival: null, earlyDeparture: null }
  const hasSaved = saved.lateArrival !== null || saved.earlyDeparture !== null
  return (
    <TermDetailRow
      label={t("termDetail.stay")}
      action={
        <Button
          ref={actionRef}
          type="button"
          variant="outline"
          className="sm:w-55"
          disabled={term.termEditable === false}
          aria-label={t(hasSaved ? "stay.editLabel" : "stay.addLabel", { term: termLine(term) })}
          onClick={() => setMode("edit")}
        >
          {t(hasSaved ? "termDetail.edit" : "termDetail.enter")}
        </Button>
      }
    >
      <div className="flex flex-col gap-1">
        {!hasSaved ? (
          <span className="text-muted-foreground">{t("termDetail.notEntered")}</span>
        ) : null}
        {saved.lateArrival ? (
          <span>{formatWall(t("stay.arrival"), saved.lateArrival, t("stay.at"))}</span>
        ) : null}
        {saved.earlyDeparture ? (
          <span>{formatWall(t("stay.departure"), saved.earlyDeparture, t("stay.at"))}</span>
        ) : null}
      </div>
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
    </TermDetailRow>
  )
}
