import type { ProgramBlock, TermProgram } from "@/features/program/api/program"
import { overlapping, trackedOverlaps } from "@/features/program/lib/calendar"
import { daysOfTerm } from "@/features/program/lib/days"

type SourceDay = { termId: string; date: string }

/** The terms a day can be copied into: the source term only if it has another day. */
export const targetTerms = (terms: TermProgram[], source: SourceDay) =>
  terms.filter((term) => term.termId !== source.termId || term.startsOn !== term.endsOn)

/** The days of a term, without the day being copied. */
export const targetDays = (term: TermProgram, source: SourceDay) =>
  daysOfTerm(term).filter((day) => term.termId !== source.termId || day !== source.date)

/** How many of the copied blocks would overlap the blocks already on the target day. */
export const countOverlapsWithExisting = (
  copied: ProgramBlock[],
  existing: ProgramBlock[],
  day: string,
) => copied.filter((block) => overlapping(existing, { ...block, date: day }).length > 0).length

export const countOverlapsAmong = (blocks: ProgramBlock[]) =>
  trackedOverlaps(blocks, new Set(blocks.map((block) => block.id))).length
