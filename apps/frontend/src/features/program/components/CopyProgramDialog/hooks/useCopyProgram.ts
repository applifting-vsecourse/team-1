import { useState } from "react"
import { useMutation } from "@tanstack/react-query"

import {
  copyProgram,
  type ProgramCopyResult,
  type ProgramCopyStrategy,
  type TermProgram,
} from "@/features/program/api/program"
import { previewCopy } from "@/features/program/lib/copy"

/** The chosen source term and strategy of a program copy, the preview of its result and the copy. */
export function useCopyProgram({
  eventId,
  target,
  sourceTerms,
  onClose,
  onCopied,
}: {
  eventId: string
  target: TermProgram
  sourceTerms: TermProgram[]
  onClose: () => void
  onCopied: (result: ProgramCopyResult, strategy: ProgramCopyStrategy) => Promise<void>
}) {
  const [sourceId, setSourceId] = useState("")
  const [strategy, setStrategy] = useState<ProgramCopyStrategy>("ADD")
  const candidates = sourceTerms.filter((item) => item.blocks.length > 0)
  const source = candidates.find((item) => item.termId === sourceId)
  const hasTargetBlocks = target.blocks.length > 0
  const isReplacing = hasTargetBlocks && strategy === "REPLACE"
  const effective: ProgramCopyStrategy = hasTargetBlocks ? strategy : "ADD"
  const plan = source ? previewCopy(source, target, isReplacing ? [] : target.blocks) : null
  const mutation = useMutation({
    mutationFn: () => copyProgram(eventId, target.termId, sourceId, effective),
    onSuccess: async (result) => {
      await onCopied(result, effective)
      onClose()
    },
  })
  const count = plan?.copies.length ?? 0
  const selectSource = (id: string) => {
    setSourceId(id)
    mutation.reset()
  }
  const selectStrategy = (option: ProgramCopyStrategy) => {
    setStrategy(option)
    mutation.reset()
  }
  return {
    candidates,
    source,
    strategy,
    hasTargetBlocks,
    isReplacing,
    plan,
    count,
    mutation,
    selectSource,
    selectStrategy,
  }
}
