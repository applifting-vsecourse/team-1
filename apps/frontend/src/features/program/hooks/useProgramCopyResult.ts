import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  eventProgramQueryOptions,
  programKeys,
  type ProgramCopyResult,
  type ProgramCopyStrategy,
  type TermProgram,
} from "@/features/program/api/program"
import { createdBlockIds, type CopiedProgram } from "@/features/program/lib/copy-result"

export type CopyHighlight = { date?: string; id: string }

/** What the last copy left behind: the highlighted day or block and the summary of a program copy. */
export function useProgramCopyResult(eventId: string) {
  const { t } = useTranslation("program")
  const queryClient = useQueryClient()
  const [copyHighlight, setCopyHighlight] = useState<CopyHighlight | null>(null)
  const [copied, setCopied] = useState<CopiedProgram | null>(null)

  // The copy result describes the program as it was right after the copy, so the organizer's next
  // action in the program (another term, a block, adding, another copy) dismisses it.
  const dismissCopied = () => {
    setCopyHighlight(null)
    setCopied(null)
  }

  const recordCopy = async (
    term: TermProgram,
    result: ProgramCopyResult,
    strategy: ProgramCopyStrategy,
  ) => {
    await queryClient.invalidateQueries({ queryKey: programKeys.event(eventId) })
    const key = eventProgramQueryOptions(eventId).queryKey
    const hasReloaded = queryClient.getQueryState(key)?.status === "success"
    const after = queryClient.getQueryData(key)?.terms.find((item) => item.termId === term.termId)
    const blockIds =
      hasReloaded && after ? createdBlockIds(term.blocks, after.blocks, strategy) : null
    setCopied({ termId: term.termId, result, blockIds })
    notify.success(t(strategy === "REPLACE" ? "copy.replaced" : "copy.done"))
  }

  return { copyHighlight, setCopyHighlight, copied, dismissCopied, recordCopy }
}
