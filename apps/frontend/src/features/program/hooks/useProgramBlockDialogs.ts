import { useState } from "react"

import type { ProgramBlock } from "@/features/program/api/program"
import type { ProgramRange } from "@/features/program/hooks/useProgramRange"

type BlockTarget = { block: ProgramBlock; trigger?: HTMLButtonElement }
type Editor = {
  block?: ProgramBlock
  date: string
  trigger?: HTMLButtonElement
  range?: ProgramRange
}

/** Which block the detail, the form and the delete confirmation are open for. */
export function useProgramBlockDialogs() {
  const [viewing, setViewing] = useState<BlockTarget | null>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [deleting, setDeleting] = useState<BlockTarget | null>(null)
  return { viewing, setViewing, editor, setEditor, deleting, setDeleting }
}
