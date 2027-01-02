import type { ProgramBlock, TermProgram } from "@/features/program/api/program"

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

// Match the server order so equal time slots keep the same blocks behind the "+N" tile.
const compareBlocks = (a: ProgramBlock, b: ProgramBlock) =>
  compare(a.date, b.date) ||
  compare(a.startTime, b.startTime) ||
  compare(a.endTime, b.endTime) ||
  compare(a.id, b.id)

export function withMovedBlock(term: TermProgram, moved: ProgramBlock | undefined): TermProgram {
  if (!moved || !term.blocks.some(({ id }) => id === moved.id)) return term

  const { id, date, startTime, endTime } = moved
  const blocks = term.blocks.map((block) =>
    block.id === id ? { ...block, date, startTime, endTime } : block,
  )
  return { ...term, blocks: blocks.sort(compareBlocks) }
}
