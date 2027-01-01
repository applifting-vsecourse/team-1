import type {
  ProgramBlock,
  ProgramCopyResult,
  ProgramCopyStrategy,
} from "@/features/program/api/program"
import { trackedOverlaps } from "@/features/program/lib/calendar"

/**
 * The copy result is a snapshot; `blockIds` are the blocks the copy created, so the overlaps are
 * recomputed from the current blocks after every change. `null` when the program could not be
 * reloaded after the copy: the overlaps the copy reported stay until then.
 */
export type CopiedProgram = {
  termId: string
  result: ProgramCopyResult
  blockIds: ReadonlySet<string> | null
}

/** An add keeps the old blocks; a replace deletes them all, so everything is new. */
export function createdBlockIds(
  before: ProgramBlock[],
  after: ProgramBlock[],
  strategy: ProgramCopyStrategy,
): Set<string> {
  const old = new Set(before.map((block) => block.id))
  return new Set(
    after.filter((block) => strategy === "REPLACE" || !old.has(block.id)).map((block) => block.id),
  )
}

/** The overlaps to report for a term. Those tracked from the current blocks carry no times; the copy result may. */
export function copiedOverlaps(
  copied: CopiedProgram | null,
  term: { termId: string; blocks: ProgramBlock[] },
): ProgramCopyResult["overlaps"] {
  if (copied?.termId !== term.termId) return []
  return copied.blockIds ? trackedOverlaps(term.blocks, copied.blockIds) : copied.result.overlaps
}
