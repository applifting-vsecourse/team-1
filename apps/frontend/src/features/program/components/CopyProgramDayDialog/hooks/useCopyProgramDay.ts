import { useState } from "react"
import { useMutation } from "@tanstack/react-query"

import {
  copyProgramDay,
  type ProgramCopyStrategy,
  type TermProgram,
} from "@/features/program/api/program"
import {
  countOverlapsAmong,
  countOverlapsWithExisting,
  targetDays,
  targetTerms,
} from "@/features/program/components/CopyProgramDayDialog/lib/copy-day"

/** The chosen target term, day and strategy of a day copy, its overlaps and the copy itself. */
export function useCopyProgramDay({
  eventId,
  source,
  sourceDate,
  terms,
  onCopied,
}: {
  eventId: string
  source: TermProgram
  sourceDate: string
  terms: TermProgram[]
  onCopied: (termId: string, day: string) => void
}) {
  const sourceDay = { termId: source.termId, date: sourceDate }
  const targets = targetTerms(terms, sourceDay)
  const [targetId, setTargetId] = useState(source.termId)
  const [selectedDay, setSelectedDay] = useState("")
  const [strategy, setStrategy] = useState<ProgramCopyStrategy>("ADD")
  const target = targets.find((term) => term.termId === targetId) ?? targets[0]
  const days = target ? targetDays(target, sourceDay) : []
  const day = days.includes(selectedDay) ? selectedDay : days[0]
  const sourceBlocks = source.blocks.filter((block) => block.date === sourceDate)
  const existing = target?.blocks.filter((block) => block.date === day) ?? []
  const isReplacing = existing.length > 0 && strategy === "REPLACE"
  const overlapsExisting =
    isReplacing || !day ? 0 : countOverlapsWithExisting(sourceBlocks, existing, day)
  const overlapsSource = countOverlapsAmong(sourceBlocks)
  const mutation = useMutation({
    mutationFn: (destination: { termId: string; day: string }) =>
      copyProgramDay(eventId, destination.termId, {
        sourceTermId: source.termId,
        sourceDate,
        targetDate: destination.day,
        strategy: isReplacing ? "REPLACE" : "ADD",
      }),
    onSuccess: (_result, destination) => onCopied(destination.termId, destination.day),
  })
  const selectTarget = (termId: string) => {
    setTargetId(termId)
    setSelectedDay("")
    setStrategy("ADD")
  }
  const selectDay = (date: string) => {
    setSelectedDay(date)
    setStrategy("ADD")
  }
  return {
    targets,
    target,
    days,
    day,
    sourceBlocks,
    existing,
    strategy,
    setStrategy,
    overlapsExisting,
    overlapsSource,
    mutation,
    selectTarget,
    selectDay,
  }
}
