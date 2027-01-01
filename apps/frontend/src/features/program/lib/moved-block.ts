import type { ProgramBlock, TermProgram } from "@/features/program/api/program"

/** The term with a block drawn where it was just moved; other terms stay as they are. */
export const withMovedBlock = (term: TermProgram, moved: ProgramBlock | undefined): TermProgram =>
  moved && term.blocks.some(({ id }) => id === moved.id)
    ? { ...term, blocks: term.blocks.map((block) => (block.id === moved.id ? moved : block)) }
    : term
