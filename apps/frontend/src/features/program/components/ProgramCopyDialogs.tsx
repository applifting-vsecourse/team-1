import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  programKeys,
  type ProgramCopyResult,
  type ProgramCopyStrategy,
  type TermProgram,
} from "@/features/program/api/program"
import { CopyProgramBlockDialog } from "@/features/program/components/CopyProgramBlockDialog/CopyProgramBlockDialog"
import { CopyProgramDayDialog } from "@/features/program/components/CopyProgramDayDialog/CopyProgramDayDialog"
import { CopyProgramDialog } from "@/features/program/components/CopyProgramDialog/CopyProgramDialog"
import type { useProgramCopyDialogs } from "@/features/program/hooks/useProgramCopyDialogs"

/** The dialogs that copy a day, a block or a whole program, into this term or another one. */
export function ProgramCopyDialogs({
  eventId,
  term,
  terms,
  dialogs: { sourceDay, setSourceDay, copyingBlock, setCopyingBlock, isCopying, setIsCopying },
  onCloseAutoFocus,
  onDayCopied,
  onBlockCopied,
  onProgramCopied,
}: {
  eventId: string
  term: TermProgram
  terms: TermProgram[]
  dialogs: ReturnType<typeof useProgramCopyDialogs>
  onCloseAutoFocus: (event: Event, trigger?: HTMLButtonElement) => void
  onDayCopied: (termId: string, day: string) => void
  onBlockCopied: (termId: string, day: string, id: string) => void
  onProgramCopied: (result: ProgramCopyResult, strategy: ProgramCopyStrategy) => Promise<void>
}) {
  const { t } = useTranslation("program")
  const queryClient = useQueryClient()
  return (
    <>
      {sourceDay && (
        <CopyProgramDayDialog
          eventId={eventId}
          source={term}
          sourceDate={sourceDay.date}
          terms={terms}
          returnFocus={sourceDay.trigger}
          onClose={() => setSourceDay(null)}
          onCopied={(targetId, day) => {
            setSourceDay(null)
            onDayCopied(targetId, day)
            void queryClient.invalidateQueries({ queryKey: programKeys.event(eventId) })
            notify.success(t("copyDay.done"))
          }}
        />
      )}
      {copyingBlock && (
        <CopyProgramBlockDialog
          eventId={eventId}
          source={term}
          terms={terms}
          block={copyingBlock.block}
          onCloseAutoFocus={(event) => onCloseAutoFocus(event, copyingBlock.trigger)}
          onClose={() => setCopyingBlock(null)}
          onCopied={async (targetId, date, id) => {
            await queryClient.invalidateQueries({ queryKey: programKeys.event(eventId) })
            onBlockCopied(targetId, date, id)
            setCopyingBlock(null)
            notify.success(t("blockCopy.done"))
          }}
        />
      )}
      {isCopying ? (
        <CopyProgramDialog
          eventId={eventId}
          target={term}
          sourceTerms={terms.filter((item) => item.termId !== term.termId)}
          onClose={() => {
            setIsCopying(false)
          }}
          onCopied={onProgramCopied}
        />
      ) : null}
    </>
  )
}
