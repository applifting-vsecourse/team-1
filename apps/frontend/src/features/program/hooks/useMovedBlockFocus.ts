import { useEffect, useState } from "react"

import type { ProgramBlock } from "@/features/program/api/program"

/**
 * Gives the focus back to a block moved from the keyboard. The mutation settles before the moved
 * block is on screen, so this waits for the render that has it. `onHidden` must be stable.
 */
export function useMovedBlockFocus(onHidden: (id: string) => void) {
  const [moved, setMoved] = useState<{ block: ProgramBlock; hasFocus: boolean } | null>(null)

  useEffect(() => {
    if (!moved) return
    const { block, hasFocus } = moved
    // Focus the user has since put elsewhere stays there; the highlight does not depend on it.
    const shouldTakeFocus = hasFocus && document.activeElement === document.body
    const id = CSS.escape(block.id)
    const handle = document.querySelector<HTMLButtonElement>(`[data-program-move="${id}"]`)
    if (handle) {
      if (shouldTakeFocus) handle.focus()
      return
    }
    // A third concurrent block has no tile of its own: its "+N" takes the focus and the highlight.
    const hidden = document.querySelector<HTMLButtonElement>(`[data-program-hidden~="${id}"]`)
    if (!hasFocus && !hidden) return
    if (shouldTakeFocus) hidden?.focus()
    onHidden(block.id)
  }, [moved, onHidden])

  // `hasFocus: false` only highlights a block that ends up in a "+N", without moving the focus.
  return (block: ProgramBlock, hasFocus = true) => setMoved({ block, hasFocus })
}
