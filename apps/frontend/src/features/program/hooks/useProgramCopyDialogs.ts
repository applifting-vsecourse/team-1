import { useState } from "react"

import type { ProgramBlock } from "@/features/program/api/program"

/** Which of the three copy dialogs (day, block, whole program) is open and for what. */
export function useProgramCopyDialogs() {
  const [sourceDay, setSourceDay] = useState<{ date: string; trigger: HTMLButtonElement } | null>(
    null,
  )
  const [copyingBlock, setCopyingBlock] = useState<{
    block: ProgramBlock
    trigger?: HTMLButtonElement
  } | null>(null)
  const [isCopying, setIsCopying] = useState(false)
  return { sourceDay, setSourceDay, copyingBlock, setCopyingBlock, isCopying, setIsCopying }
}
