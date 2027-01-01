import { useRef, useState } from "react"
import { CalendarClock, LogIn, LogOut, Pencil, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { termLine } from "@/lib/term-label"

import type { Stay, WriterRole } from "@/features/participant/api/applications"
import { StayDialog } from "@/features/participant/components/StayDialog/StayDialog"
import { formatWall, type StayMode, type StayTerm } from "@/features/participant/lib/stay"

// Figma (Design system v2): US-143 Přihlašovatel · Termín bez údajů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24969-9124 (mobile 24969-11093)
// Figma (Design system v2): US-143 Přihlašovatel · Příjezd i odjezd uložen · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24969-10098 (mobile 24969-11807)
// Figma (Design system v2): #788 / Příjezd a odjezd, smazání vedle úpravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27488-124950 (360 px: node-id=27488-125121)
export function TermStayCard({
  applicationId,
  term,
  writer,
}: {
  applicationId: string
  term: StayTerm
  writer: WriterRole
}) {
  const { t } = useTranslation("participant")
  const [mode, setMode] = useState<StayMode>("view")
  const saved: Stay = term.stay ?? { lateArrival: null, earlyDeparture: null }
  const hasSaved = saved.lateArrival !== null || saved.earlyDeparture !== null
  const actionRef = useRef<HTMLButtonElement>(null)
  const headingId = `term-stay-${term.termId}`
  const isClosed = term.termEditable === false

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4"
    >
      <Card className="gap-4 p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"
          >
            <CalendarClock className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <h2
              id={headingId}
              className="text-2xl font-semibold tracking-tight"
            >
              {t("stay.title")}
            </h2>
            <p className="text-sm font-medium text-muted-foreground tabular-nums">
              {termLine(term)}
            </p>
          </div>
        </div>
        {hasSaved ? (
          <div className="flex flex-col gap-2 rounded-lg border bg-secondary/40 p-3">
            {saved.lateArrival ? (
              <p className="flex items-center gap-2">
                <LogIn
                  aria-hidden
                  className="size-4 shrink-0 text-primary"
                />
                {formatWall(t("stay.arrival"), saved.lateArrival, t("stay.at"))}
              </p>
            ) : null}
            {saved.earlyDeparture ? (
              <p className="flex items-center gap-2">
                <LogOut
                  aria-hidden
                  className="size-4 shrink-0 text-primary"
                />
                {formatWall(t("stay.departure"), saved.earlyDeparture, t("stay.at"))}
              </p>
            ) : null}
          </div>
        ) : null}
        {isClosed ? <p className="text-sm text-muted-foreground">{t("termClosed")}</p> : null}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full whitespace-nowrap sm:w-auto"
            aria-label={t(hasSaved ? "stay.editLabel" : "stay.addLabel", { term: termLine(term) })}
            ref={actionRef}
            disabled={isClosed}
            onClick={() => setMode("edit")}
          >
            {hasSaved ? <Pencil aria-hidden /> : <Plus aria-hidden />}
            {t(hasSaved ? "stay.edit" : "stay.add")}
          </Button>
          {hasSaved ? (
            <Button
              type="button"
              variant="destructive"
              size="lg"
              className="w-full sm:w-auto"
              disabled={isClosed}
              onClick={() => setMode("confirmDelete")}
            >
              {t("stay.delete")}
            </Button>
          ) : null}
        </div>
      </Card>
      {mode !== "view" ? (
        <StayDialog
          applicationId={applicationId}
          term={term}
          writer={writer}
          saved={saved}
          mode={mode}
          onMode={setMode}
          restoreFocus={() => actionRef.current?.focus()}
        />
      ) : null}
    </section>
  )
}
