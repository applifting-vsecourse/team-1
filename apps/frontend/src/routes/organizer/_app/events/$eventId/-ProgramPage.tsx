import { useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"

import { eventProgramQueryOptions } from "@/features/program/api/program"
import { ProgramBlockDialogs } from "@/features/program/components/ProgramBlockDialogs"
import { ProgramCalendar } from "@/features/program/components/ProgramCalendar/ProgramCalendar"
import { ProgramCopyDialogs } from "@/features/program/components/ProgramCopyDialogs"
import { ProgramCopyResultCard } from "@/features/program/components/ProgramCopyResultCard"
import { ProgramNoTerms } from "@/features/program/components/ProgramNoTerms"
import { ProgramToolbar } from "@/features/program/components/ProgramToolbar"
import { useMoveProgramBlock } from "@/features/program/hooks/useMoveProgramBlock"
import { useProgramBlockDialogs } from "@/features/program/hooks/useProgramBlockDialogs"
import { useProgramCopyDialogs } from "@/features/program/hooks/useProgramCopyDialogs"
import { useProgramCopyResult } from "@/features/program/hooks/useProgramCopyResult"
import { copiedOverlaps } from "@/features/program/lib/copy-result"
import { newBlockDate, resolveDay } from "@/features/program/lib/days"
import { withMovedBlock } from "@/features/program/lib/moved-block"

// The program of an event, term by term: pick a term, see its days with blocks by time, add / edit
// in a dialog, delete after a confirmation. Each term has its own program.
// Figma v2: US-66 O35 Program termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23263-91745 (360 px: M14 23266-93029)
// Figma v2: O35a Prázdný program · node-id=23263-92161 (360 px: M14a 23266-93325); O35b Akce bez termínů · node-id=23263-92538 (M14b 23266-93636)
// Figma v2: Program dne zkopírován · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27773-126276 (360 px: 27775-9321)
// Figma v2: Program zkopírován / nahrazen · node-id=24910-18756 / 24910-18343
export function ProgramPage({ eventId }: { eventId: string }) {
  const { t } = useTranslation("program")
  const query = useQuery(eventProgramQueryOptions(eventId))
  const [termId, setTermId] = useState<string | null>(null)
  const [agendaDay, setAgendaDay] = useState<string | null>(null)
  const blockDialogs = useProgramBlockDialogs()
  const copyDialogs = useProgramCopyDialogs()
  const { copyHighlight, setCopyHighlight, copied, dismissCopied, recordCopy } =
    useProgramCopyResult(eventId)
  const termSelector = useRef<HTMLButtonElement>(null)
  const { move, movingBlock } = useMoveProgramBlock({
    eventId,
    terms: query.data?.terms,
    copyHighlight,
    setCopyHighlight,
  })

  const returnFocusToBlockMenu = (event: Event, trigger?: HTMLButtonElement) => {
    if (!trigger) return
    event.preventDefault()
    const target = trigger.isConnected ? trigger : termSelector.current
    target?.focus({ preventScroll: true })
  }

  if (!query.data) {
    return query.isError ? (
      <ErrorState
        title={t("loadFailed")}
        error={query.error}
        onRetry={() => {
          void query.refetch()
        }}
      />
    ) : (
      <LoadingState />
    )
  }
  const terms = movingBlock
    ? query.data.terms.map((item) => withMovedBlock(item, movingBlock))
    : query.data.terms
  const term = terms.find((item) => item.termId === termId) ?? terms[0]
  if (!term) {
    return (
      <div className="flex flex-col gap-6">
        <Seo title={t("title")} />
        <SectionHeader
          isTitleHidden
          title={t("title")}
        />
        <ProgramNoTerms eventId={eventId} />
      </div>
    )
  }

  const showDay = (targetId: string, day: string) => {
    setTermId(targetId)
    setAgendaDay(day)
  }

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("title")} />
      <SectionHeader
        isTitleHidden
        title={t("title")}
      />
      <ProgramToolbar
        terms={terms}
        termId={term.termId}
        selectorRef={termSelector}
        isMovePending={Boolean(movingBlock)}
        onTermChange={(value) => {
          dismissCopied()
          setTermId(value)
          setAgendaDay(null)
        }}
        onCopy={() => {
          dismissCopied()
          copyDialogs.setIsCopying(true)
        }}
        onAdd={() => {
          dismissCopied()
          blockDialogs.setEditor({ date: newBlockDate(term, agendaDay) })
        }}
      />
      {copied?.termId === term.termId ? (
        <ProgramCopyResultCard
          result={copied.result}
          overlaps={copiedOverlaps(copied, term)}
        />
      ) : null}
      {term.blocks.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : null}
      <ProgramCalendar
        key={term.termId}
        hasRangeEditor={Boolean(blockDialogs.editor?.range)}
        onCreate={(range) => {
          dismissCopied()
          blockDialogs.setEditor({ date: range.date, range })
        }}
        shownDay={resolveDay(term, agendaDay)}
        onCopyDay={
          terms.length > 1 || term.startsOn !== term.endsOn
            ? (date, trigger) => {
                dismissCopied()
                copyDialogs.setSourceDay({ date, trigger })
              }
            : undefined
        }
        copyHighlight={copyHighlight}
        onDayChange={(day) => {
          setCopyHighlight(null)
          setAgendaDay(day)
        }}
        onAction={(action, block, trigger) => {
          dismissCopied()
          if (action === "copy") copyDialogs.setCopyingBlock({ block, trigger })
          if (action === "edit") blockDialogs.setEditor({ block, date: block.date, trigger })
          if (action === "delete") blockDialogs.setDeleting({ block, trigger })
        }}
        onMove={move}
        movingBlockId={movingBlock?.id}
        term={term}
        onSelect={(block, trigger) => {
          dismissCopied()
          blockDialogs.setViewing({ block, trigger })
        }}
      />
      <ProgramCopyDialogs
        eventId={eventId}
        term={term}
        terms={terms}
        dialogs={copyDialogs}
        onCloseAutoFocus={returnFocusToBlockMenu}
        onDayCopied={showDay}
        onBlockCopied={(targetId, date, id) => {
          setCopyHighlight({ date, id })
          showDay(targetId, date)
        }}
        onProgramCopied={(result, strategy) => recordCopy(term, result, strategy)}
      />
      <ProgramBlockDialogs
        eventId={eventId}
        term={term}
        dialogs={blockDialogs}
        onCloseAutoFocus={returnFocusToBlockMenu}
      />
    </div>
  )
}
